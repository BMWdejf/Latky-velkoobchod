import {
  Inject,
  Injectable,
  Logger,
  type OnModuleDestroy,
  type OnModuleInit,
  ServiceUnavailableException,
} from "@nestjs/common";
import type { Pool } from "pg";
import { DATABASE_POOL } from "../database/database.module";
import { CONSENT_RETENTION_DAYS, type ConsentRequest } from "./consent";
import { ContentService } from "./content.service";

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Evidence of cookie consents (`cookie_consents`): who (a random id, no name or
 * IP address), when, what was accepted and what the bar said at that time.
 */
@Injectable()
export class ConsentService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(ConsentService.name);
  private schemaReady: Promise<void> | null = null;
  private timer: NodeJS.Timeout | null = null;

  constructor(
    @Inject(DATABASE_POOL) private readonly pool: Pool,
    private readonly content: ContentService,
  ) {}

  /** Old records are deleted after the start and then once a day. */
  onModuleInit(): void {
    if (!process.env.DATABASE_URL) {
      return;
    }
    const purge = () => {
      void this.purge().catch((error: unknown) => {
        this.logger.warn(`Deleting old consents failed: ${String(error)}`);
      });
    };
    purge();
    this.timer = setInterval(purge, DAY_MS);
    this.timer.unref();
  }

  onModuleDestroy(): void {
    if (this.timer) {
      clearInterval(this.timer);
    }
  }

  /** Every choice is a new row, so the history of a visitor stays complete. */
  async record({ consentId, categories }: ConsentRequest): Promise<void> {
    await this.ensureSchema();
    const { bannerTitle, bannerText } = (await this.content.get()).tracking;
    await this.pool.query(
      `INSERT INTO cookie_consents (consent_id, categories, banner_title, banner_text)
       VALUES ($1, $2, $3, $4)`,
      [consentId, categories, bannerTitle, bannerText],
    );
  }

  async purge(): Promise<void> {
    await this.ensureSchema();
    await this.pool.query(
      "DELETE FROM cookie_consents WHERE created_at < now() - make_interval(days => $1)",
      [CONSENT_RETENTION_DAYS],
    );
  }

  private ensureSchema(): Promise<void> {
    if (!process.env.DATABASE_URL) {
      throw new ServiceUnavailableException("Database is not configured");
    }

    this.schemaReady ??= this.pool
      .query(
        `CREATE TABLE IF NOT EXISTS cookie_consents (
           id bigserial PRIMARY KEY,
           created_at timestamptz NOT NULL DEFAULT now(),
           consent_id uuid NOT NULL,
           categories text[] NOT NULL,
           banner_title text NOT NULL,
           banner_text text NOT NULL
         );
         CREATE INDEX IF NOT EXISTS cookie_consents_consent_id_idx
           ON cookie_consents (consent_id);
         CREATE INDEX IF NOT EXISTS cookie_consents_created_at_idx
           ON cookie_consents (created_at)`,
      )
      .then(() => undefined)
      .catch((error: unknown) => {
        this.schemaReady = null;
        throw error;
      });

    return this.schemaReady;
  }
}
