import {
  Inject,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from "@nestjs/common";
import type { Pool } from "pg";
import { DATABASE_POOL } from "../database/database.module";

export type LogDirection = "in" | "out";

export type LogEntry = {
  direction: LogDirection;
  method: string;
  /** Path with query for incoming requests, full URL (no credentials) for outgoing ones. */
  url: string;
  status: number | null;
  durationMs: number;
  requestBody: string | null;
  responseBody: string | null;
  ip: string | null;
  error: string | null;
};

export type StoredLog = LogEntry & { id: string; createdAt: string };

export type LogQuery = {
  direction?: LogDirection;
  /** `error` = status >= 400 or a failed call, `ok` = the rest. */
  outcome?: "ok" | "error";
  q?: string;
  limit?: number;
  /** Id of the last row of the previous page. */
  before?: string;
};

export type LogPage = { items: StoredLog[]; nextBefore: string | null };

export type LogStats = {
  /** Window the numbers cover, in hours. */
  hours: number;
  total: number;
  incoming: number;
  outgoing: number;
  errors: number;
  avgMs: number;
  p95Ms: number;
};

const STATS_HOURS = 24;
const RETENTION_DAYS = 30;
const PRUNE_EVERY_MS = 60 * 60 * 1000;

/** Traffic log (`api_logs`): requests the API received and calls it made to Flexibee. */
@Injectable()
export class RequestLogService {
  private readonly logger = new Logger(RequestLogService.name);
  private schemaReady: Promise<void> | null = null;
  private lastPrune = 0;

  constructor(@Inject(DATABASE_POOL) private readonly pool: Pool) {}

  /** Never throws: a broken log must not break the request it describes. */
  async record(entry: LogEntry): Promise<void> {
    if (!process.env.DATABASE_URL) {
      return;
    }
    try {
      await this.ensureSchema();
      await this.pool.query(
        `INSERT INTO api_logs
           (direction, method, url, status, duration_ms, request_body, response_body, ip, error)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [
          entry.direction,
          entry.method,
          entry.url,
          entry.status,
          Math.round(entry.durationMs),
          entry.requestBody,
          entry.responseBody,
          entry.ip,
          entry.error,
        ],
      );
      void this.pruneIfDue();
    } catch (error) {
      this.logger.warn(`Could not write the traffic log: ${String(error)}`);
    }
  }

  async list(query: LogQuery): Promise<LogPage> {
    await this.ensureSchema();
    const limit = Math.min(Math.max(query.limit ?? 50, 1), 200);
    const where: string[] = [];
    const params: unknown[] = [];
    const add = (sql: string, value: unknown) => {
      params.push(value);
      where.push(sql.replace("?", `$${params.length}`));
    };

    if (query.direction) {
      add("direction = ?", query.direction);
    }
    if (query.outcome === "error") {
      where.push("(status >= 400 OR status IS NULL OR error IS NOT NULL)");
    }
    if (query.outcome === "ok") {
      where.push("(status < 400 AND error IS NULL)");
    }
    if (query.q) {
      add(
        "(url ILIKE ? OR request_body ILIKE ? OR response_body ILIKE ?)",
        `%${query.q.replace(/[\\%_]/g, "\\$&")}%`,
      );
    }
    if (query.before && /^\d+$/.test(query.before)) {
      add("id < ?::bigint", query.before);
    }
    params.push(limit + 1);

    const result = await this.pool.query<{
      id: string;
      created_at: Date;
      direction: LogDirection;
      method: string;
      url: string;
      status: number | null;
      duration_ms: number;
      request_body: string | null;
      response_body: string | null;
      ip: string | null;
      error: string | null;
    }>(
      `SELECT id::text, created_at, direction, method, url, status, duration_ms,
              request_body, response_body, ip, error
         FROM api_logs
        ${where.length > 0 ? `WHERE ${where.join(" AND ")}` : ""}
        ORDER BY id DESC LIMIT $${params.length}`,
      params,
    );

    const rows = result.rows.slice(0, limit);
    return {
      items: rows.map((row) => ({
        id: row.id,
        createdAt: row.created_at.toISOString(),
        direction: row.direction,
        method: row.method,
        url: row.url,
        status: row.status,
        durationMs: row.duration_ms,
        requestBody: row.request_body,
        responseBody: row.response_body,
        ip: row.ip,
        error: row.error,
      })),
      nextBefore:
        result.rows.length > limit ? (rows[rows.length - 1]?.id ?? null) : null,
    };
  }

  /** Totals over the last 24 hours. */
  async stats(): Promise<LogStats> {
    await this.ensureSchema();
    const result = await this.pool.query<{
      total: string;
      incoming: string;
      outgoing: string;
      errors: string;
      avg_ms: string | null;
      p95_ms: string | null;
    }>(
      `SELECT count(*)::text AS total,
              count(*) FILTER (WHERE direction = 'in')::text AS incoming,
              count(*) FILTER (WHERE direction = 'out')::text AS outgoing,
              count(*) FILTER (WHERE status >= 400 OR status IS NULL OR error IS NOT NULL)::text AS errors,
              avg(duration_ms)::text AS avg_ms,
              percentile_cont(0.95) WITHIN GROUP (ORDER BY duration_ms)::text AS p95_ms
         FROM api_logs
        WHERE created_at >= now() - ($1 || ' hours')::interval`,
      [String(STATS_HOURS)],
    );
    const row = result.rows[0];
    return {
      hours: STATS_HOURS,
      total: Number(row?.total ?? 0),
      incoming: Number(row?.incoming ?? 0),
      outgoing: Number(row?.outgoing ?? 0),
      errors: Number(row?.errors ?? 0),
      avgMs: Math.round(Number(row?.avg_ms ?? 0)),
      p95Ms: Math.round(Number(row?.p95_ms ?? 0)),
    };
  }

  private async pruneIfDue(): Promise<void> {
    const now = Date.now();
    if (now - this.lastPrune < PRUNE_EVERY_MS) {
      return;
    }
    this.lastPrune = now;
    await this.pool
      .query(
        `DELETE FROM api_logs WHERE created_at < now() - ($1 || ' days')::interval`,
        [String(RETENTION_DAYS)],
      )
      .catch(() => undefined);
  }

  private ensureSchema(): Promise<void> {
    if (!process.env.DATABASE_URL) {
      throw new ServiceUnavailableException("Database is not configured");
    }

    this.schemaReady ??= this.pool
      .query(
        `CREATE TABLE IF NOT EXISTS api_logs (
           id bigserial PRIMARY KEY,
           created_at timestamptz NOT NULL DEFAULT now(),
           direction text NOT NULL,
           method text NOT NULL,
           url text NOT NULL,
           status integer,
           duration_ms integer NOT NULL,
           request_body text,
           response_body text,
           ip text,
           error text
         );
         CREATE INDEX IF NOT EXISTS api_logs_created_at_idx ON api_logs (created_at)`,
      )
      .then(() => undefined)
      .catch((error: unknown) => {
        this.schemaReady = null;
        throw error;
      });

    return this.schemaReady;
  }
}
