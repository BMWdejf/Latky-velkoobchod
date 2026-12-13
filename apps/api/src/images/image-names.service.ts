import { Inject, Injectable, Logger } from "@nestjs/common";
import type { Pool } from "pg";
import { DATABASE_POOL } from "../database/database.module";
import {
  fileNameFromDisposition,
  IMAGE_PATH,
  toImageFileName,
} from "./image-file-name";

const DRIVE_IMAGE = /^https:\/\/lh3\.googleusercontent\.com\/d\/([\w-]+)=w\d+$/;

/** A known name is checked again after this long, so a rename in Drive shows up. */
export const NAME_TTL_MS = 60 * 60_000;
/** A file whose name could not be read is retried after this long. */
const RETRY_MS = 5 * 60_000;
/** How long a page waits for new names; the rest is resolved in the background. */
const WAIT_MS = 8_000;
const REQUEST_TIMEOUT_MS = 5_000;
const CONCURRENCY = 8;
const MAX_ATTEMPTS = 100;
const UNIQUE_VIOLATION = "23505";

type Entry = { fileName: string; checkedAt: number };

/**
 * Google Drive file id <-> public file name. The names are kept in Postgres
 * (`product_image_files`) so the URLs survive a restart; without a database
 * they live in memory only.
 */
@Injectable()
export class ImageNamesService {
  private readonly logger = new Logger(ImageNamesService.name);
  private readonly byId = new Map<string, Entry>();
  private readonly byName = new Map<string, string>();
  private readonly failedAt = new Map<string, number>();
  private readonly pending = new Map<string, Promise<void>>();
  private loaded: Promise<void> | null = null;
  private active = 0;
  private readonly queue: Array<() => void> = [];

  constructor(@Inject(DATABASE_POOL) private readonly pool: Pool) {}

  /**
   * Replaces Google Drive image URLs with `/images/<name>`. A URL whose name is
   * not known (yet) stays as it is, so the photo is still shown.
   */
  async localUrls(urls: string[]): Promise<Map<string, string>> {
    await this.load();

    const ids = new Map<string, string>();
    for (const url of urls) {
      const id = DRIVE_IMAGE.exec(url)?.[1];
      if (id) {
        ids.set(url, id);
      }
    }

    const unknown: Promise<void>[] = [];
    for (const id of new Set(ids.values())) {
      const entry = this.byId.get(id);
      if (entry && Date.now() - entry.checkedAt < NAME_TTL_MS) {
        continue;
      }
      if (Date.now() - (this.failedAt.get(id) ?? 0) < RETRY_MS) {
        continue;
      }
      const task = this.resolve(id);
      // A stale name is still good enough: refresh it without waiting.
      if (!entry) {
        unknown.push(task);
      }
    }
    await waitAtMost(Promise.all(unknown), WAIT_MS);

    const result = new Map<string, string>();
    for (const url of urls) {
      const id = ids.get(url);
      const entry = id ? this.byId.get(id) : undefined;
      result.set(url, entry ? `${IMAGE_PATH}${entry.fileName}` : url);
    }
    return result;
  }

  /** Drive file id behind a public file name, or null when there is none. */
  async fileIdFor(fileName: string): Promise<string | null> {
    await this.load();
    const known = this.byName.get(fileName);
    if (known || !process.env.DATABASE_URL) {
      return known ?? null;
    }

    // Another API instance may have registered the name.
    try {
      const found = await this.pool.query<{ file_id: string }>(
        "SELECT file_id FROM product_image_files WHERE file_name = $1",
        [fileName],
      );
      return found.rows[0]?.file_id ?? null;
    } catch (error) {
      this.logger.warn(`Image name lookup failed: ${String(error)}`);
      return null;
    }
  }

  private resolve(id: string): Promise<void> {
    let task = this.pending.get(id);
    if (!task) {
      task = this.limited(() => this.fetchAndStore(id))
        .catch((error: unknown) => {
          this.failedAt.set(id, Date.now());
          this.logger.warn(`Name of Drive file ${id} failed: ${String(error)}`);
        })
        .finally(() => this.pending.delete(id));
      this.pending.set(id, task);
    }
    return task;
  }

  private async fetchAndStore(id: string): Promise<void> {
    const response = await fetch(
      `https://drive.google.com/uc?export=download&id=${id}`,
      { method: "HEAD", signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) },
    );
    const driveName = response.ok
      ? fileNameFromDisposition(response.headers.get("content-disposition"))
      : null;
    if (!driveName) {
      throw new Error(`no file name (HTTP ${response.status})`);
    }

    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
      const fileName = toImageFileName(driveName, attempt);
      const owner = this.byName.get(fileName);
      if (owner && owner !== id) {
        continue;
      }
      // Claimed before the database call so a parallel file cannot take it.
      this.byName.set(fileName, id);
      if (await this.store(id, fileName)) {
        this.remember(id, fileName, Date.now());
        this.failedAt.delete(id);
        return;
      }
      this.byName.delete(fileName);
    }
    throw new Error(`no free file name for ${driveName}`);
  }

  /** False when another file already owns the name. */
  private async store(id: string, fileName: string): Promise<boolean> {
    if (!process.env.DATABASE_URL) {
      return true;
    }
    try {
      await this.pool.query(
        `INSERT INTO product_image_files (file_id, file_name)
         VALUES ($1, $2)
         ON CONFLICT (file_id)
         DO UPDATE SET file_name = excluded.file_name, checked_at = now()`,
        [id, fileName],
      );
    } catch (error) {
      if ((error as { code?: string }).code === UNIQUE_VIOLATION) {
        return false;
      }
      this.logger.warn(`Image name was not saved: ${String(error)}`);
    }
    return true;
  }

  private remember(id: string, fileName: string, checkedAt: number): void {
    const previous = this.byId.get(id)?.fileName;
    if (previous && previous !== fileName) {
      this.byName.delete(previous);
    }
    this.byId.set(id, { fileName, checkedAt });
    this.byName.set(fileName, id);
  }

  /** Reads the stored names once; a failure is retried on the next call. */
  private load(): Promise<void> {
    if (!process.env.DATABASE_URL) {
      return Promise.resolve();
    }
    this.loaded ??= this.readStored().catch((error: unknown) => {
      this.loaded = null;
      this.logger.warn(`Image names were not loaded: ${String(error)}`);
    });
    return this.loaded;
  }

  private async readStored(): Promise<void> {
    await this.pool.query(
      `CREATE TABLE IF NOT EXISTS product_image_files (
         file_id text PRIMARY KEY,
         file_name text NOT NULL UNIQUE,
         checked_at timestamptz NOT NULL DEFAULT now()
       )`,
    );
    const stored = await this.pool.query<{
      file_id: string;
      file_name: string;
      checked_at: Date;
    }>("SELECT file_id, file_name, checked_at FROM product_image_files");
    for (const row of stored.rows) {
      this.remember(row.file_id, row.file_name, row.checked_at.getTime());
    }
  }

  private async limited(work: () => Promise<void>): Promise<void> {
    if (this.active >= CONCURRENCY) {
      // The finishing task hands its slot over, so `active` stays unchanged.
      await new Promise<void>((next) => this.queue.push(next));
    } else {
      this.active += 1;
    }
    try {
      await work();
    } finally {
      const next = this.queue.shift();
      if (next) {
        next();
      } else {
        this.active -= 1;
      }
    }
  }
}

const waitAtMost = async (work: Promise<unknown>, ms: number) => {
  let timer: NodeJS.Timeout | undefined;
  await Promise.race([
    work,
    new Promise<void>((done) => {
      timer = setTimeout(done, ms);
    }),
  ]);
  clearTimeout(timer);
};
