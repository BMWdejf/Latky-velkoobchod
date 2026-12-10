import {
  BadRequestException,
  Inject,
  Injectable,
  ServiceUnavailableException,
} from "@nestjs/common";
import type { Pool } from "pg";
import {
  type CheckoutSettings,
  DEFAULT_CHECKOUT_SETTINGS,
  storedCheckoutSettings,
} from "../checkout/checkout-settings";
import { DATABASE_POOL } from "../database/database.module";
import {
  DEFAULT_FOOTER_SETTINGS,
  type FooterSettings,
  storedFooterSettings,
} from "../footer/footer-settings";
import {
  DEFAULT_INQUIRY_SETTINGS,
  type InquirySettings,
  storedInquirySettings,
} from "../inquiries/inquiry-settings";
import { type ProductRule, parseRules } from "../products/product-rules";
import {
  DEFAULT_PRODUCT_TEMPLATE_SETTINGS,
  type ProductTemplateSettings,
  storedProductTemplates,
} from "../products/product-templates";
import {
  decryptSecret,
  encryptSecret,
  isEncrypted,
  loadEncryptionKey,
} from "./secret-box";

export type AppSettings = {
  /** Flexibee `sklad` id whose stock is shown. `null` = use the global stock. */
  warehouseId: string | null;
  /** Conditions every shown product must meet. Empty = show all. */
  rules: ProductRule[];
  /** Which detail template each stock type uses. */
  productTemplates: ProductTemplateSettings;
  /** Inquiry form: captcha and e-mail. Contains secrets, never send it to the admin as is. */
  inquiry: InquirySettings;
  /** Deliveries and payments the cart offers, and the free delivery limit. */
  checkout: CheckoutSettings;
  /** Texts of the four footer columns. */
  footer: FooterSettings;
};

export const DEFAULT_SETTINGS: AppSettings = {
  warehouseId: null,
  rules: [],
  productTemplates: DEFAULT_PRODUCT_TEMPLATE_SETTINGS,
  inquiry: DEFAULT_INQUIRY_SETTINGS,
  checkout: DEFAULT_CHECKOUT_SETTINGS,
  footer: DEFAULT_FOOTER_SETTINGS,
};

const SETTINGS_KEY = "app";

/**
 * Admin-editable settings stored in Postgres (`app_settings`, one row per key).
 * The table is created on first use.
 */
@Injectable()
export class SettingsService {
  private schemaReady: Promise<void> | null = null;

  constructor(@Inject(DATABASE_POOL) private readonly pool: Pool) {}

  /** Settings with the inquiry secrets decrypted (in memory only). */
  async get(): Promise<AppSettings> {
    return normalize(await this.readStored(), loadEncryptionKey());
  }

  async update(patch: Partial<AppSettings>): Promise<AppSettings> {
    const key = loadEncryptionKey();
    const stored = await this.readStored();
    const current = normalize(stored, key);
    const next = normalize({ ...current, ...patch }, null);

    const persisted = {
      ...next,
      inquiry: persistedInquiry(
        current.inquiry,
        next.inquiry,
        storedInquirySettings(
          (stored as { inquiry?: unknown } | undefined)?.inquiry,
        ),
        key,
      ),
    };

    await this.pool.query(
      `INSERT INTO app_settings (key, value, updated_at)
       VALUES ($1, $2::jsonb, now())
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`,
      [SETTINGS_KEY, JSON.stringify(persisted)],
    );

    return { ...next, inquiry: next.inquiry };
  }

  private async readStored(): Promise<unknown> {
    await this.ensureSchema();
    const result = await this.pool.query<{ value: unknown }>(
      "SELECT value FROM app_settings WHERE key = $1",
      [SETTINGS_KEY],
    );
    return result.rows[0]?.value;
  }

  private ensureSchema(): Promise<void> {
    if (!process.env.DATABASE_URL) {
      throw new ServiceUnavailableException("Database is not configured");
    }

    this.schemaReady ??= this.pool
      .query(
        `CREATE TABLE IF NOT EXISTS app_settings (
           key text PRIMARY KEY,
           value jsonb NOT NULL,
           updated_at timestamptz NOT NULL DEFAULT now()
         )`,
      )
      .then(() => undefined)
      .catch((error: unknown) => {
        // Allow a retry on the next request if the database was unreachable.
        this.schemaReady = null;
        throw error;
      });

    return this.schemaReady;
  }
}

const SECRET_FIELDS = ["turnstileSecretKey", "resendApiKey"] as const;

/**
 * Decrypts the stored secrets. Without the key, or when a value cannot be
 * decrypted, the secret is empty (not set). A value that is not encrypted
 * (saved before encryption existed) is used as it is.
 */
const decryptInquiry = (
  inquiry: InquirySettings,
  key: Buffer | null,
): InquirySettings => {
  const result = { ...inquiry };
  for (const field of SECRET_FIELDS) {
    const value = inquiry[field];
    if (isEncrypted(value)) {
      result[field] = key ? (decryptSecret(value, key) ?? "") : "";
    }
  }
  return result;
};

/**
 * What goes into the database. A secret that did not change keeps its stored
 * text (and is encrypted if it was saved in plain text and a key exists). A
 * new secret is encrypted; without a key it is refused, so a secret is never
 * stored in plain text by the admin.
 */
const persistedInquiry = (
  current: InquirySettings,
  next: InquirySettings,
  raw: InquirySettings,
  key: Buffer | null,
): InquirySettings => {
  const result = { ...next };
  for (const field of SECRET_FIELDS) {
    if (next[field] === current[field]) {
      // Unchanged. An empty value may be a secret that cannot be read without
      // the key, so the stored text stays untouched.
      result[field] =
        next[field] !== "" && key && !isEncrypted(raw[field])
          ? encryptSecret(next[field], key)
          : raw[field];
    } else if (next[field] === "") {
      result[field] = "";
    } else if (key) {
      result[field] = encryptSecret(next[field], key);
    } else {
      throw new BadRequestException(
        "SETTINGS_ENCRYPTION_KEY is not set, so secret keys cannot be saved",
      );
    }
  }
  return result;
};

const normalize = (value: unknown, key: Buffer | null): AppSettings => {
  const source = (value ?? {}) as Partial<Record<keyof AppSettings, unknown>>;
  const warehouseId =
    typeof source.warehouseId === "string" && source.warehouseId.trim() !== ""
      ? source.warehouseId.trim()
      : null;

  return {
    warehouseId,
    rules: storedRules(source.rules),
    productTemplates: storedProductTemplates(source.productTemplates),
    inquiry: decryptInquiry(storedInquirySettings(source.inquiry), key),
    checkout: storedCheckoutSettings(source.checkout),
    footer: storedFooterSettings(source.footer),
  };
};

/** Stored rules were validated on save; if they are unreadable, show all products. */
const storedRules = (value: unknown): ProductRule[] => {
  try {
    return parseRules(value);
  } catch {
    return [];
  }
};
