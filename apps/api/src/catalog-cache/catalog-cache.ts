import { Injectable, Logger } from "@nestjs/common";

export type CachePolicy = {
  /** The value is served as it is for this long. */
  ttlMs: number;
  /** After the TTL: serve the old value at once and reload it in the background. */
  staleWhileRevalidateMs: number;
  /** The oldest value that may stand in when the source cannot be read. */
  staleIfErrorMs: number;
};

/** After a failed load the old value is served this long without asking again. */
export const RETRY_AFTER_ERROR_MS = 10_000;

type Entry = {
  value: unknown;
  loadedAt: number;
  /** Set by `invalidate`: reload before serving, keep only for an outage. */
  expired: boolean;
  failedAt: number;
};

/**
 * In-memory read cache of Flexibee data, shared by the whole API. It only ever
 * holds a copy: nothing is written through it, so losing it loses no data.
 *
 * Concurrent reads of one key share a single load.
 */
@Injectable()
export class CatalogCache {
  private readonly logger = new Logger(CatalogCache.name);
  private readonly entries = new Map<string, Entry>();
  private readonly pending = new Map<string, Promise<unknown>>();
  private generation = 0;

  /**
   * `fresh` is for decisions that must not rest on old data (an order): the
   * value is never older than the TTL, and a failed load is an error.
   */
  async get<T>(
    key: string,
    policy: CachePolicy,
    load: () => Promise<T>,
    options: { fresh?: boolean } = {},
  ): Promise<T> {
    const entry = this.entries.get(key);
    if (!entry) {
      return this.load(key, load);
    }

    const now = Date.now();
    const age = now - entry.loadedAt;
    const value = entry.value as T;
    if (!entry.expired && age < policy.ttlMs) {
      return value;
    }
    if (options.fresh) {
      return this.load(key, load);
    }

    const usableOnError = age < policy.staleIfErrorMs;
    if (usableOnError && now - entry.failedAt < RETRY_AFTER_ERROR_MS) {
      return value;
    }
    if (!entry.expired && age < policy.ttlMs + policy.staleWhileRevalidateMs) {
      // The failure is logged and remembered by `load`.
      void this.load(key, load).catch(() => undefined);
      return value;
    }

    try {
      return await this.load(key, load);
    } catch (error) {
      if (usableOnError) {
        return value;
      }
      throw error;
    }
  }

  /** Makes the next read of everything go to the source again. */
  invalidate(): void {
    this.generation += 1;
    this.pending.clear();
    for (const entry of this.entries.values()) {
      entry.expired = true;
      entry.failedAt = 0;
    }
  }

  private load<T>(key: string, load: () => Promise<T>): Promise<T> {
    const running = this.pending.get(key);
    if (running) {
      return running as Promise<T>;
    }

    const generation = this.generation;
    const task: Promise<T> = load()
      .then((value) => {
        // A load started before `invalidate` may carry old data.
        if (generation === this.generation) {
          this.entries.set(key, {
            value,
            loadedAt: Date.now(),
            expired: false,
            failedAt: 0,
          });
        }
        return value;
      })
      .catch((error: unknown) => {
        const entry = this.entries.get(key);
        if (entry) {
          entry.failedAt = Date.now();
        }
        this.logger.warn(`Loading "${key}" failed: ${String(error)}`);
        throw error;
      })
      .finally(() => {
        if (this.pending.get(key) === task) {
          this.pending.delete(key);
        }
      });
    this.pending.set(key, task);
    return task;
  }
}
