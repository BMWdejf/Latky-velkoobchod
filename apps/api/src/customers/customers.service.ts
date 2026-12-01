import {
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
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

export type CustomerStatus = "pending" | "approved" | "rejected";

/** What a signed-in customer sees about their own company (profile page). */
export type CustomerProfile = {
  id: string;
  status: string;
  companyName: string;
  companyAddress: string;
  ico: string | null;
  vatId: string | null;
  contactName: string;
  position: string;
  email: string;
  phone: string;
};

/** An approved customer with what an order needs. */
export type CustomerForOrder = {
  id: string;
  countryCode: string;
  vatId: string | null;
  companyName: string;
  /** The delivery address when the customer gave one, else the seat of the company. */
  deliveryAddress: string;
  contactName: string;
  email: string;
  phone: string;
  /** Address book record in Flexibee; orders are written for it. */
  flexibeeId: string | null;
};

/** A registration as the admin sees it. */
export type StoredCustomer = {
  id: string;
  createdAt: string;
  status: CustomerStatus;
  verification: Verification;
  companyName: string;
  companyAddress: string;
  ico: string | null;
  vatId: string | null;
  countryCode: string;
  deliveryAddress: string;
  contactName: string;
  position: string;
  email: string;
  phone: string;
  activity: string;
  annualVolume: string;
  wantsSamples: boolean;
  /** Address book record in Flexibee the account is (or will be) linked to. */
  flexibeeId: string | null;
  flexibeeMatch: FlexibeeMatch["match"];
  /** The account in Neon Auth exists. */
  hasAccount: boolean;
  /** The account as Neon Auth keeps it; null when there is none or it cannot be read. */
  account: { email: string; emailVerified: boolean } | null;
  /**
   * True when approving may link to `flexibeeId` without a decision of the
   * admin: the company matched and the e-mail of the account is verified and
   * the one typed at registration. Everything else needs an explicit choice.
   */
  autoLinkSafe: boolean;
  approvedAt: string | null;
};

type CustomerRow = {
  id: string;
  created_at: Date;
  approved_at: Date | null;
  status: CustomerStatus;
  verification: Verification;
  company_name: string;
  company_address: string;
  ico: string | null;
  vat_id: string | null;
  country_code: string;
  delivery_address: string;
  contact_name: string;
  position: string;
  email: string;
  phone: string;
  activity: string;
  annual_volume: string;
  wants_samples: boolean;
  flexibee_id: string | null;
  flexibee_match: FlexibeeMatch["match"];
  has_account: boolean;
};

const COLUMNS = `id::text, created_at, approved_at, status, verification, company_name,
  company_address, ico, vat_id, country_code, delivery_address, contact_name,
  position, email, phone, activity, annual_volume, wants_samples, flexibee_id,
  flexibee_match, auth_user_id IS NOT NULL AS has_account`;

const toStored = (
  row: CustomerRow,
  account: StoredCustomer["account"] = null,
): StoredCustomer => ({
  id: row.id,
  createdAt: row.created_at.toISOString(),
  status: row.status,
  verification: row.verification,
  companyName: row.company_name,
  companyAddress: row.company_address,
  ico: row.ico,
  vatId: row.vat_id,
  countryCode: row.country_code,
  deliveryAddress: row.delivery_address,
  contactName: row.contact_name,
  position: row.position,
  email: row.email,
  phone: row.phone,
  activity: row.activity,
  annualVolume: row.annual_volume,
  wantsSamples: row.wants_samples,
  flexibeeId: row.flexibee_id,
  flexibeeMatch: row.flexibee_match,
  hasAccount: row.has_account,
  account,
  autoLinkSafe:
    row.flexibee_match === "email_claimed" &&
    account !== null &&
    account.emailVerified &&
    account.email.toLowerCase() === row.email.toLowerCase(),
  approvedAt: row.approved_at?.toISOString() ?? null,
});

/** What the admin decided when the automatic link is not safe. */
export type ApprovalChoice = {
  /** Confirms linking to exactly this Flexibee id. */
  flexibeeId?: string;
  /** Creates a new record instead of linking to the one found. */
  createNew?: boolean;
};

/** The Flexibee address book record created for a company that is not there yet. */
export const addressBookRecord = (
  customer: StoredCustomer,
): Record<string, unknown> => ({
  kod: customer.ico ?? `B2B${customer.id}`,
  nazev: customer.companyName,
  ...(customer.ico ? { ic: customer.ico } : {}),
  ...(customer.vatId ? { dic: customer.vatId } : {}),
  email: customer.email,
  tel: customer.phone,
  poznam: `Registrace z B2B portálu. Sídlo: ${customer.companyAddress}. Kontakt: ${customer.contactName}${customer.position ? ` (${customer.position})` : ""}.`,
});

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

  /** Newest first, waiting registrations before the decided ones. */
  async list(limit = 200): Promise<StoredCustomer[]> {
    await this.ensureSchema();
    const result = await this.pool.query<CustomerRow>(
      `SELECT ${COLUMNS} FROM customers
        ORDER BY (status = 'pending') DESC, created_at DESC LIMIT $1`,
      [Math.min(Math.max(limit, 1), 500)],
    );
    const accounts = await this.accounts(result.rows);
    return result.rows.map((row) =>
      toStored(row, accounts.get(row.id) ?? null),
    );
  }

  /**
   * Accounts of the given customers from the Neon Auth schema. Best effort:
   * when the schema cannot be read, the admin still works without them.
   */
  private async accounts(
    rows: CustomerRow[],
  ): Promise<Map<string, NonNullable<StoredCustomer["account"]>>> {
    const found = new Map<string, NonNullable<StoredCustomer["account"]>>();
    const ids = rows.filter((row) => row.has_account).map((row) => row.id);
    if (ids.length === 0) {
      return found;
    }
    try {
      const result = await this.pool.query<{
        customer_id: string;
        email: string;
        verified: boolean;
      }>(
        `SELECT c.id::text AS customer_id, u.email, u."emailVerified" AS verified
           FROM customers c
           JOIN neon_auth."user" u ON u.id::text = c.auth_user_id
          WHERE c.id = ANY($1::bigint[])`,
        [ids],
      );
      for (const row of result.rows ?? []) {
        found.set(row.customer_id, {
          email: row.email,
          emailVerified: row.verified,
        });
      }
    } catch {
      // Neon Auth schema missing or not readable: no account details.
    }
    return found;
  }

  private async load(id: string): Promise<StoredCustomer> {
    await this.ensureSchema();
    const result = await this.pool.query<CustomerRow>(
      `SELECT ${COLUMNS} FROM customers WHERE id = $1::bigint`,
      [id],
    );
    const row = result.rows[0];
    if (!row) {
      throw new NotFoundException();
    }
    const accounts = await this.accounts([row]);
    return toStored(row, accounts.get(row.id) ?? null);
  }

  /**
   * Approves a waiting registration and links it to Flexibee. It links on its
   * own only when that is safe (`autoLinkSafe`) or when the company is new
   * (a record is created). A company found by e-mail only, or with an e-mail
   * nobody verified, needs the admin to confirm that very Flexibee id or to
   * ask for a new record. If Flexibee refuses, nothing changes and the
   * customer stays pending.
   */
  async approve(
    id: string,
    choice: ApprovalChoice = {},
  ): Promise<StoredCustomer> {
    const customer = await this.load(id);
    if (customer.status !== "pending") {
      throw new ConflictException("The registration was already decided");
    }
    if (!customer.hasAccount) {
      throw new ConflictException("The customer has no account yet");
    }

    let flexibeeId: string;
    if (customer.flexibeeId && !choice.createNew) {
      if (!customer.autoLinkSafe && choice.flexibeeId !== customer.flexibeeId) {
        throw new ConflictException(
          "The link to the Flexibee company must be confirmed",
        );
      }
      flexibeeId = customer.flexibeeId;
    } else {
      flexibeeId = await this.flexibee.create(
        "adresar",
        addressBookRecord(customer),
      );
    }

    const updated = await this.pool.query(
      `UPDATE customers SET status = 'approved', flexibee_id = $2, approved_at = now()
        WHERE id = $1::bigint AND status = 'pending'`,
      [id, flexibeeId],
    );
    if ((updated.rowCount ?? 0) === 0) {
      throw new ConflictException("The registration was already decided");
    }
    return this.load(id);
  }

  async reject(id: string): Promise<StoredCustomer> {
    const customer = await this.load(id);
    if (customer.status !== "pending") {
      throw new ConflictException("The registration was already decided");
    }
    await this.pool.query(
      "UPDATE customers SET status = 'rejected' WHERE id = $1::bigint AND status = 'pending'",
      [id],
    );
    return this.load(id);
  }

  /** The registration of a signed-in account, or null when it has none. */
  async findByAuthUser(authUserId: string): Promise<CustomerProfile | null> {
    await this.ensureSchema();
    const result = await this.pool.query<{
      id: string;
      status: string;
      company_name: string;
      company_address: string;
      ico: string | null;
      vat_id: string | null;
      contact_name: string;
      position: string;
      email: string;
      phone: string;
    }>(
      `SELECT id::text, status, company_name, company_address, ico, vat_id,
              contact_name, position, email, phone
         FROM customers WHERE auth_user_id = $1`,
      [authUserId],
    );
    const row = result.rows[0];
    return row
      ? {
          id: row.id,
          status: row.status,
          companyName: row.company_name,
          companyAddress: row.company_address,
          ico: row.ico,
          vatId: row.vat_id,
          contactName: row.contact_name,
          position: row.position,
          email: row.email,
          phone: row.phone,
        }
      : null;
  }

  /** An approved customer (only they may use the cart), or null. */
  async findApproved(
    id: string,
  ): Promise<{ id: string; countryCode: string; vatId: string | null } | null> {
    await this.ensureSchema();
    const result = await this.pool.query<{
      id: string;
      country_code: string;
      vat_id: string | null;
    }>(
      `SELECT id::text, country_code, vat_id FROM customers
        WHERE id = $1::bigint AND status = 'approved' AND auth_user_id IS NOT NULL`,
      [id],
    );
    const row = result.rows[0];
    return row
      ? { id: row.id, countryCode: row.country_code, vatId: row.vat_id }
      : null;
  }

  /** What an order is written with: the company, the contact and the Flexibee record of the company. */
  async findForOrder(id: string): Promise<CustomerForOrder | null> {
    await this.ensureSchema();
    const result = await this.pool.query<{
      id: string;
      country_code: string;
      vat_id: string | null;
      company_name: string;
      company_address: string;
      delivery_address: string;
      contact_name: string;
      email: string;
      phone: string;
      flexibee_id: string | null;
    }>(
      `SELECT id::text, country_code, vat_id, company_name, company_address,
              delivery_address, contact_name, email, phone, flexibee_id
         FROM customers
        WHERE id = $1::bigint AND status = 'approved' AND auth_user_id IS NOT NULL`,
      [id],
    );
    const row = result.rows[0];
    return row
      ? {
          id: row.id,
          countryCode: row.country_code,
          vatId: row.vat_id,
          companyName: row.company_name,
          deliveryAddress: row.delivery_address || row.company_address,
          contactName: row.contact_name,
          email: row.email,
          phone: row.phone,
          flexibeeId: row.flexibee_id,
        }
      : null;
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
         ALTER TABLE customers ADD COLUMN IF NOT EXISTS approved_at timestamptz;
         UPDATE customers SET flexibee_match = 'email_claimed' WHERE flexibee_match = 'email_match';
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
