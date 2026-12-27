import "server-only";

import { createHash } from "node:crypto";
import type { Collection, MongoClient } from "mongodb";

/**
 * Last known answers of the API, kept in MongoDB. When the API is down (Render
 * free plan asleep, a deploy, an outage) the pages fall back to these copies
 * instead of showing an empty catalogue.
 *
 * Without `MONGODB_URI` (local development, tests) nothing is stored and
 * nothing is read, so the pages behave exactly as before.
 */

/** One stored answer: when it was saved and the data itself. */
export type Snapshot<T> = { savedAt: string; data: T };

/**
 * The data is kept as JSON text: it comes back exactly as the API sent it and
 * its keys can never clash with MongoDB operators.
 */
type SnapshotDocument = { _id: string; savedAt: Date; json: string };

const DATABASE = "latky_www";
const CONNECT_TIMEOUT_MS = 4000;
const READ_TIMEOUT_MS = 4000;
const WRITE_TIMEOUT_MS = 20000;
/** Same data again is not written before this much time has passed. */
const REWRITE_AFTER_MS = 10 * 60 * 1000;

const databaseUri = (): string | undefined => process.env.MONGODB_URI;

export const snapshotsEnabled = (): boolean => Boolean(databaseUri());

/**
 * Production and preview share one database but talk to different APIs, so each
 * environment has its own collection and test data never reach customers.
 */
const collectionName = (): string =>
  `snapshots_${process.env.VERCEL_ENV ?? "development"}`;

/** One client per instance, shared by all requests. */
let clientPromise: Promise<MongoClient> | undefined;

const createClient = async (uri: string): Promise<MongoClient> => {
  // Loaded here so that pages and tests without a database never pull it in.
  const [{ MongoClient }, { attachDatabasePool }] = await Promise.all([
    import("mongodb"),
    import("@vercel/functions"),
  ]);
  const client = new MongoClient(uri, {
    // Small pool: many instances share the connection limit of the cluster.
    maxPoolSize: 5,
    maxIdleTimeMS: 10_000,
    serverSelectionTimeoutMS: CONNECT_TIMEOUT_MS,
    connectTimeoutMS: CONNECT_TIMEOUT_MS,
  });
  // Lets Vercel close idle connections before it suspends the instance.
  attachDatabasePool(client);
  return client;
};

/** The driver connects with the first operation and reconnects by itself. */
const snapshots = async (
  uri: string,
): Promise<Collection<SnapshotDocument>> => {
  clientPromise ??= createClient(uri).catch((error: unknown) => {
    clientPromise = undefined;
    throw error;
  });
  const client = await clientPromise;
  return client.db(DATABASE).collection<SnapshotDocument>(collectionName());
};

/** Short stable key for free text such as a search query string. */
export const snapshotKey = (text: string): string =>
  createHash("sha1").update(text).digest("hex").slice(0, 16);

/** Last write per name on this instance: hash of the data and when it went out. */
const lastWrite = new Map<string, { hash: string; at: number }>();
/** The map only avoids repeated writes; when it grows too big it starts over. */
const LAST_WRITE_LIMIT = 2000;

/** Name for the log; the account ID of a customer stays out of it. */
const logName = (name: string): string =>
  name.startsWith("customer-status/") ? "customer-status" : name;

export const readSnapshot = async <T>(
  name: string,
): Promise<Snapshot<T> | null> => {
  const uri = databaseUri();
  if (!uri) {
    return null;
  }
  try {
    const collection = await snapshots(uri);
    const found = await collection.findOne(
      { _id: name },
      { timeoutMS: READ_TIMEOUT_MS },
    );
    if (!found) {
      console.warn(`snapshot missing for ${logName(name)}`);
      return null;
    }
    const savedAt = found.savedAt.toISOString();
    const data = JSON.parse(found.json) as T;
    // Copies are only read when the API fails, so this marks an outage in the log.
    console.warn(`snapshot loaded for ${logName(name)}, saved ${savedAt}`);
    return { savedAt, data };
  } catch (error) {
    console.error(`snapshot read failed for ${logName(name)}`, error);
    return null;
  }
};

export const writeSnapshot = async (
  name: string,
  data: unknown,
): Promise<void> => {
  const uri = databaseUri();
  if (!uri) {
    return;
  }
  const json = JSON.stringify(data);
  const hash = createHash("sha1").update(json).digest("hex");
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
    const collection = await snapshots(uri);
    await collection.updateOne(
      { _id: name },
      { $set: { savedAt: new Date(now), json } },
      { upsert: true, timeoutMS: WRITE_TIMEOUT_MS },
    );
    if (lastWrite.size >= LAST_WRITE_LIMIT) {
      lastWrite.clear();
    }
    lastWrite.set(name, { hash, at: now });
  } catch (error) {
    console.error(`snapshot write failed for ${logName(name)}`, error);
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
