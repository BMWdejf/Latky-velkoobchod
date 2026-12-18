import "server-only";

import { createHash } from "node:crypto";

/**
 * Last known answers of the API, kept in a private Vercel Blob store. When the
 * API is down (Render free plan asleep, a deploy, an outage) the pages fall
 * back to these copies instead of showing an empty catalogue.
 *
 * Without `BLB_READ_WRITE_TOKEN` (local development, tests) nothing is stored
 * and nothing is read, so the pages behave exactly as before.
 */

/** One stored answer: when it was saved and the data itself. */
export type Snapshot<T> = { savedAt: string; data: T };

const PREFIX = "snapshots/";
const READ_TIMEOUT_MS = 4000;
const WRITE_TIMEOUT_MS = 20000;
/** Same data again is not written before this much time has passed. */
const REWRITE_AFTER_MS = 10 * 60 * 1000;

const token = (): string | undefined => process.env.BLB_READ_WRITE_TOKEN;

export const snapshotsEnabled = (): boolean => Boolean(token());

/** Keeps pathnames to plain characters whatever the caller passes in. */
const pathnameOf = (name: string): string =>
  `${PREFIX}${name.replace(/[^a-zA-Z0-9/_-]/g, "_")}.json`;

/** Short stable key for free text such as a search query string. */
export const snapshotKey = (text: string): string =>
  createHash("sha1").update(text).digest("hex").slice(0, 16);

/** Last write per name on this instance: hash of the data and when it went out. */
const lastWrite = new Map<string, { hash: string; at: number }>();
/** The map only avoids repeated writes; when it grows too big it starts over. */
const LAST_WRITE_LIMIT = 2000;

export const readSnapshot = async <T>(
  name: string,
): Promise<Snapshot<T> | null> => {
  const accessToken = token();
  if (!accessToken) {
    return null;
  }
  try {
    // Loaded here so that pages and tests without a token never pull it in.
    const { get } = await import("@vercel/blob");
    const result = await get(pathnameOf(name), {
      access: "private",
      token: accessToken,
      useCache: false,
      abortSignal: AbortSignal.timeout(READ_TIMEOUT_MS),
    });
    if (!result || result.statusCode !== 200) {
      return null;
    }
    return (await new Response(result.stream).json()) as Snapshot<T>;
  } catch {
    return null;
  }
};

export const writeSnapshot = async (
  name: string,
  data: unknown,
): Promise<void> => {
  const accessToken = token();
  if (!accessToken) {
    return;
  }
  const body = JSON.stringify({
    savedAt: new Date().toISOString(),
    data,
  } satisfies Snapshot<unknown>);
  // The timestamp is left out of the hash: only a change of the data counts.
  const hash = createHash("sha1").update(JSON.stringify(data)).digest("hex");
  const previous = lastWrite.get(name);
  const now = Date.now();
  if (
    previous &&
    previous.hash === hash &&
    now - previous.at < REWRITE_AFTER_MS
  ) {
    return;
  }
  try {
    const { put } = await import("@vercel/blob");
    await put(pathnameOf(name), body, {
      access: "private",
      token: accessToken,
      contentType: "application/json",
      allowOverwrite: true,
      addRandomSuffix: false,
      abortSignal: AbortSignal.timeout(WRITE_TIMEOUT_MS),
    });
    if (lastWrite.size >= LAST_WRITE_LIMIT) {
      lastWrite.clear();
    }
    lastWrite.set(name, { hash, at: now });
  } catch (error) {
    console.error(`snapshot write failed for ${name}`, error);
  }
};

/**
 * Runs `task` once the response has gone out (so a visitor never waits for the
 * store); outside a request it just runs in the background.
 */
export const runAfterResponse = (task: () => Promise<void>): void => {
  const inBackground = (): void => {
    void task().catch(() => undefined);
  };
  // Loaded here: `next/server` needs web APIs that the jsdom tests do not have.
  void import("next/server").then(({ after }) => {
    try {
      after(task);
    } catch {
      inBackground();
    }
  }, inBackground);
};

/** Saves `data` after the response; never throws and never blocks. */
export const saveSnapshotLater = (name: string, data: unknown): void => {
  if (!snapshotsEnabled()) {
    return;
  }
  runAfterResponse(() => writeSnapshot(name, data));
};
