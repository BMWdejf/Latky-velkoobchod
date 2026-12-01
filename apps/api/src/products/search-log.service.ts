import {
  Inject,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from "@nestjs/common";
import type { Pool } from "pg";
import { DATABASE_POOL } from "../database/database.module";
import type { ViewerTier } from "./viewer";

export type SearchLogEntry = {
  query: string;
  total: number;
  tier: ViewerTier;
  /** Neon Auth user id of the signed-in customer; null for anonymous visitors. */
  authUserId: string | null;
};

export type StoredSearch = {
  id: string;
  createdAt: string;
  query: string;
  total: number;
  tier: ViewerTier;
  /** Company and contact of the customer when the user is linked to one. */
  companyName: string | null;
  contactName: string | null;
  email: string | null;
};

export type SearchTopQuery = {
  query: string;
  count: number;
  /** Searches without any result: what customers want and do not find. */
  emptyCount: number;
};

export type SearchOverview = {
  days: number;
  topQueries: SearchTopQuery[];
  recent: StoredSearch[];
};

const MAX_QUERY_LENGTH = 200;

/** Text searched on the web (`search_queries`), kept for the admin overview. */
@Injectable()
export class SearchLogService {
  private readonly logger = new Logger(SearchLogService.name);
  private schemaReady: Promise<void> | null = null;

  constructor(@Inject(DATABASE_POOL) private readonly pool: Pool) {}

  /** Never throws and never waits: logging must not slow down or break the search. */
  record(entry: SearchLogEntry): void {
    const query = entry.query.trim().slice(0, MAX_QUERY_LENGTH);
    if (query === "" || !process.env.DATABASE_URL) {
      return;
    }
    void this.insert({ ...entry, query }).catch((error: unknown) => {
      this.logger.warn(`Search log failed: ${String(error)}`);
    });
  }

  private async insert(entry: SearchLogEntry): Promise<void> {
    await this.ensureSchema();
    await this.pool.query(
      `INSERT INTO search_queries (query, total, tier, auth_user_id)
       VALUES ($1, $2, $3, $4)`,
      [entry.query, entry.total, entry.tier, entry.authUserId],
    );
  }

  async overview(days = 30, recentLimit = 200): Promise<SearchOverview> {
    await this.ensureSchema();
    const period = Math.min(Math.max(Math.trunc(days) || 30, 1), 365);
    const limit = Math.min(Math.max(Math.trunc(recentLimit) || 200, 1), 500);

    const top = await this.pool.query<{
      query: string;
      count: string;
      empty_count: string;
    }>(
      `SELECT lower(query) AS query, count(*)::text AS count,
              count(*) FILTER (WHERE total = 0)::text AS empty_count
         FROM search_queries
        WHERE created_at > now() - make_interval(days => $1)
        GROUP BY lower(query)
        ORDER BY count(*) DESC, lower(query)
        LIMIT 50`,
      [period],
    );
    const recent = await this.pool.query<{
      id: string;
      created_at: Date;
      query: string;
      total: number;
      tier: ViewerTier;
      company_name: string | null;
      contact_name: string | null;
      email: string | null;
    }>(
      `SELECT s.id::text, s.created_at, s.query, s.total, s.tier,
              c.company_name, c.contact_name, c.email
         FROM search_queries s
         LEFT JOIN customers c ON c.auth_user_id = s.auth_user_id
        WHERE s.created_at > now() - make_interval(days => $1)
        ORDER BY s.created_at DESC
        LIMIT $2`,
      [period, limit],
    );

    return {
      days: period,
      topQueries: top.rows.map((row) => ({
        query: row.query,
        count: Number(row.count),
        emptyCount: Number(row.empty_count),
      })),
      recent: recent.rows.map((row) => ({
        id: row.id,
        createdAt: row.created_at.toISOString(),
        query: row.query,
        total: row.total,
        tier: row.tier,
        companyName: row.company_name,
        contactName: row.contact_name,
        email: row.email,
      })),
    };
  }

  private ensureSchema(): Promise<void> {
    if (!process.env.DATABASE_URL) {
      throw new ServiceUnavailableException("Database is not configured");
    }

    this.schemaReady ??= this.pool
      .query(
        `CREATE TABLE IF NOT EXISTS search_queries (
           id bigserial PRIMARY KEY,
           created_at timestamptz NOT NULL DEFAULT now(),
           query text NOT NULL,
           total integer NOT NULL,
           tier text NOT NULL,
           auth_user_id text
         );
         CREATE INDEX IF NOT EXISTS search_queries_created_at_idx
           ON search_queries (created_at DESC)`,
      )
      .then(() => undefined)
      .catch((error: unknown) => {
        this.schemaReady = null;
        throw error;
      });

    return this.schemaReady;
  }
}
