import {
  Inject,
  Injectable,
  ServiceUnavailableException,
} from "@nestjs/common";
import type { Pool } from "pg";
import { DATABASE_POOL } from "../database/database.module";
import { FlexibeeClient } from "../flexibee/flexibee.client";
import { EMAIL_PATTERN, type RegistrationInput } from "./customer";
import { type FlexibeeMatch, matchFlexibee } from "./flexibee-match";

/** `verified` = confirmed in ARES/VIES, `pending` = the company details were typed in and a person checks them. */
export type Verification = "verified" | "pending";

export type NewCustomer = {
  registration: RegistrationInput;
  companyName: string;
  companyAddress: string;
  ico: string | null;
  vatId: string | null;
  verification: Verification;
  flexibee: FlexibeeMatch;
  ip: string | null;
};

/** Any part can be missing; the known ones are compared. */
export type Identity = {
  ico: string | null;
  vatId: string | null;
  email: string | null;
};

/** Registered customers (`customers`); status `pending` until the shop approves them. */
@Injectable()
export class CustomersService {
  private schemaReady: Promise<void> | null = null;

  constructor(
    @Inject(DATABASE_POOL) private readonly pool: Pool,
    private readonly flexibee: FlexibeeClient,
  ) {}

  /** True when a registration with this IČO, VAT number or e-mail is already stored. */
  async registered(identity: Identity): Promise<boolean> {
    await this.ensureSchema();
    const result = await this.pool.query(
      `SELECT 1 FROM customers
        WHERE ($1::text IS NOT NULL AND lower(email) = lower($1))
           OR ($2::text IS NOT NULL AND ico = $2)
           OR ($3::text IS NOT NULL AND vat_id = $3)
        LIMIT 1`,
      [identity.email, identity.ico, identity.vatId],
    );
    return (result.rowCount ?? 0) > 0;
  }

  /**
   * Looks the company (IČO, DIČ) and the e-mail up in the Flexibee address
   * book and contacts. A known company does not block the registration: it
   * is stored with the Flexibee id so a person can link the account to it.
   */
  async matchInFlexibee(identity: Identity): Promise<FlexibeeMatch> {
    // Only plain values go into the filter: a value with any other character
    // (quote, space, slash, ...) is not looked up instead of being escaped.
    const safe = (value: string | null, pattern: RegExp): string | null =>
      value !== null && pattern.test(value) ? value : null;
    const ico = safe(identity.ico, /^[A-Za-z0-9]{1,20}$/);
    const vatId = safe(identity.vatId, /^[A-Za-z0-9]{2,30}$/);
    const email = safe(identity.email, EMAIL_PATTERN);

    const company = [
      ico ? `ic = '${ico}'` : null,
      vatId ? `dic = '${vatId}'` : null,
    ].filter((part): part is string => part !== null);

    const none: Promise<Array<Record<string, unknown>>> = Promise.resolve([]);
    const [companies, contacts, byEmail] = await Promise.all([
      company.length > 0
        ? this.flexibee.list(`adresar/(${company.join(" or ")})`, {
            detail: "custom:id,email",
            limit: "1",
          })
        : none,
      email
        ? this.flexibee.list(`kontakt/(email = '${email}')`, {
            detail: "custom:id,firma",
            limit: "5",
          })
        : none,
      email
        ? this.flexibee.list(`adresar/(email = '${email}')`, {
            detail: "custom:id",
            limit: "1",
          })
        : none,
    ]);
    return matchFlexibee({ companies, contacts, byEmail, email });
  }

  async create(customer: NewCustomer): Promise<string> {
    await this.ensureSchema();
    const { registration: r } = customer;
    const result = await this.pool.query<{ id: string }>(
      `INSERT INTO customers
         (status, verification, mode, company_name, company_address, ico, vat_id,
          country_code, delivery_address, contact_name, position, email, phone,
          activity, annual_volume, wants_samples, marketing_consent, ip,
          flexibee_id, flexibee_match)
       VALUES ('pending', $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12,
               $13, $14, $15, $16, $17, $18, $19)
       RETURNING id::text`,
      [
        customer.verification,
        r.mode,
        customer.companyName,
        customer.companyAddress,
        customer.ico,
        customer.vatId,
        r.countryCode,
        r.deliveryAddress,
        r.contactName,
        r.position,
        r.email,
        r.phone,
        r.activity,
        r.annualVolume,
        r.wantsSamples,
        r.marketingConsent,
        customer.ip,
        customer.flexibee.flexibeeId,
        customer.flexibee.match,
      ],
    );
    return result.rows[0]?.id ?? "";
  }

  /** The registration of a signed-in account, or null when it has none. */
  async findByAuthUser(
    authUserId: string,
  ): Promise<{ status: string; companyName: string } | null> {
    await this.ensureSchema();
    const result = await this.pool.query<{
      status: string;
      company_name: string;
    }>("SELECT status, company_name FROM customers WHERE auth_user_id = $1", [
      authUserId,
    ]);
    const row = result.rows[0];
    return row ? { status: row.status, companyName: row.company_name } : null;
  }

  /** Connects the stored customer with the account in Neon Auth. */
  async linkAuthUser(id: string, authUserId: string): Promise<boolean> {
    await this.ensureSchema();
    const result = await this.pool.query(
      `UPDATE customers SET auth_user_id = $2
        WHERE id = $1::bigint AND auth_user_id IS NULL`,
      [id, authUserId],
    );
    return (result.rowCount ?? 0) > 0;
  }

  /** Drops a registration whose account could not be created. Only unlinked ones. */
  async removeUnlinked(id: string): Promise<boolean> {
    await this.ensureSchema();
    const result = await this.pool.query(
      "DELETE FROM customers WHERE id = $1::bigint AND auth_user_id IS NULL",
      [id],
    );
    return (result.rowCount ?? 0) > 0;
  }

  private ensureSchema(): Promise<void> {
    if (!process.env.DATABASE_URL) {
      throw new ServiceUnavailableException("Database is not configured");
    }

    this.schemaReady ??= this.pool
      .query(
        `CREATE TABLE IF NOT EXISTS customers (
           id bigserial PRIMARY KEY,
           created_at timestamptz NOT NULL DEFAULT now(),
           status text NOT NULL DEFAULT 'pending',
           verification text NOT NULL,
           auth_user_id text UNIQUE,
           mode text NOT NULL,
           company_name text NOT NULL,
           company_address text NOT NULL,
           ico text,
           vat_id text,
           country_code text NOT NULL,
           delivery_address text NOT NULL DEFAULT '',
           contact_name text NOT NULL,
           position text NOT NULL DEFAULT '',
           email text NOT NULL,
           phone text NOT NULL,
           activity text NOT NULL,
           annual_volume text NOT NULL,
           wants_samples boolean NOT NULL DEFAULT false,
           marketing_consent boolean NOT NULL DEFAULT false,
           flexibee_id text,
           flexibee_match text NOT NULL DEFAULT 'none',
           ip text
         );
         ALTER TABLE customers ADD COLUMN IF NOT EXISTS flexibee_match text NOT NULL DEFAULT 'none';
         CREATE UNIQUE INDEX IF NOT EXISTS customers_email_key ON customers (lower(email));
         CREATE INDEX IF NOT EXISTS customers_ico_idx ON customers (ico);
         CREATE INDEX IF NOT EXISTS customers_vat_idx ON customers (vat_id)`,
      )
      .then(() => undefined)
      .catch((error: unknown) => {
        this.schemaReady = null;
        throw error;
      });

    return this.schemaReady;
  }
}
