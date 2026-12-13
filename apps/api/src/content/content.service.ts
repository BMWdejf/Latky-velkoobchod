import {
  Inject,
  Injectable,
  ServiceUnavailableException,
} from "@nestjs/common";
import type { Pool } from "pg";
import { DATABASE_POOL } from "../database/database.module";
import { DEFAULT_SITE_CONTENT } from "./default-content";
import { legacyFooterColumns } from "./legacy-footer";
import {
  type LegalPage,
  parseFooter,
  parsePage,
  parseTracking,
  type SiteContent,
} from "./site-content";

/** Row of `app_settings` with the editable texts, apart from the shop settings. */
const CONTENT_KEY = "content";

/** Footer and legal pages edited in the admin. */
@Injectable()
export class ContentService {
  private schemaReady: Promise<void> | null = null;

  constructor(@Inject(DATABASE_POOL) private readonly pool: Pool) {}

  /** Saved texts; a part that was never saved comes from the defaults. */
  async get(): Promise<SiteContent> {
    if (!process.env.DATABASE_URL) {
      return DEFAULT_SITE_CONTENT;
    }
    await this.ensureSchema();
    const result = await this.pool.query<{ value: unknown }>(
      "SELECT value FROM app_settings WHERE key = $1",
      [CONTENT_KEY],
    );
    const stored = result.rows[0]?.value;
    const content = normalize(stored);
    if ((stored as { footer?: unknown } | undefined)?.footer !== undefined) {
      return content;
    }
    const columns = await this.legacyColumns();
    return columns
      ? { ...content, footer: { ...content.footer, columns } }
      : content;
  }

  /** Columns saved before the whole footer became editable. */
  private async legacyColumns() {
    const result = await this.pool.query<{ value: { footer?: unknown } }>(
      "SELECT value FROM app_settings WHERE key = $1",
      ["app"],
    );
    return legacyFooterColumns(result.rows[0]?.value?.footer);
  }

  /** Replaces the given parts in one statement, so two editors do not undo each other's other parts. */
  async update(patch: Partial<SiteContent>): Promise<SiteContent> {
    await this.ensureSchema();
    const result = await this.pool.query<{ value: unknown }>(
      `INSERT INTO app_settings (key, value, updated_at)
       VALUES ($1, $2::jsonb, now())
       ON CONFLICT (key) DO UPDATE
       SET value = app_settings.value || EXCLUDED.value, updated_at = now()
       RETURNING value`,
      [CONTENT_KEY, JSON.stringify(patch)],
    );
    return normalize(result.rows[0]?.value);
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
        this.schemaReady = null;
        throw error;
      });

    return this.schemaReady;
  }
}

const normalize = (value: unknown): SiteContent => {
  const stored = (value ?? {}) as Partial<Record<keyof SiteContent, unknown>>;
  return {
    tracking: orDefault(
      () => parseTracking(stored.tracking),
      DEFAULT_SITE_CONTENT.tracking,
    ),
    footer: orDefault(
      () => parseFooter(stored.footer),
      DEFAULT_SITE_CONTENT.footer,
    ),
    privacy: storedPage(stored.privacy, DEFAULT_SITE_CONTENT.privacy),
    terms: storedPage(stored.terms, DEFAULT_SITE_CONTENT.terms),
  };
};

const storedPage = (value: unknown, fallback: LegalPage): LegalPage =>
  orDefault(() => parsePage(value), fallback);

/** Stored texts were validated on save; if they are unreadable, show the default. */
const orDefault = <T>(parse: () => T, fallback: T): T => {
  try {
    return parse();
  } catch {
    return fallback;
  }
};
