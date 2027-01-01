/** @jest-environment node */
const documents = new Map<string, Record<string, unknown>>();
const collections: string[] = [];
const updateOne = jest.fn();
const findOne = jest.fn();

jest.mock("server-only", () => ({}), { virtual: true });
jest.mock("@vercel/functions", () => ({ attachDatabasePool: jest.fn() }));
jest.mock("mongodb", () => ({
  MongoClient: class {
    db() {
      return {
        collection: (name: string) => {
          collections.push(name);
          return { findOne, updateOne };
        },
      };
    }
  },
}));

import {
  readSnapshot,
  snapshotsEnabled,
  writeSnapshot,
} from "@/lib/snapshot-store";

describe("snapshot store", () => {
  beforeEach(() => {
    process.env.MONGODB_URI = "mongodb://test";
    documents.clear();
    collections.length = 0;
    // Set here: the shared Jest config resets mocks before every test.
    jest.spyOn(console, "warn").mockImplementation(() => {});
    updateOne.mockImplementation(
      async (
        filter: { _id: string },
        update: { $set: Record<string, unknown> },
      ) => {
        documents.set(filter._id, { _id: filter._id, ...update.$set });
      },
    );
    findOne.mockImplementation(
      async (filter: { _id: string }) => documents.get(filter._id) ?? null,
    );
  });
  afterEach(() => {
    delete process.env.MONGODB_URI;
    delete process.env.VERCEL_ENV;
    jest.restoreAllMocks();
  });

  it("returns what was saved, with the time of saving", async () => {
    const data = { items: [{ $key: "a.b", price: null }] };
    await writeSnapshot("catalog/anonymous", data);
    const saved = await readSnapshot("catalog/anonymous");
    expect(saved?.data).toEqual(data);
    expect(Date.parse(saved?.savedAt ?? "")).not.toBeNaN();
  });

  it("logs a loaded copy with its age, without the customer's ID", async () => {
    await writeSnapshot("catalog/approved", {});
    await writeSnapshot("customer-status/user-123", { status: "approved" });
    await readSnapshot("catalog/approved");
    await readSnapshot("customer-status/user-123");
    await readSnapshot("content");
    expect(console.warn).toHaveBeenNthCalledWith(
      1,
      expect.stringMatching(
        /^snapshot loaded for catalog\/approved, saved \d{4}-/,
      ),
    );
    expect(console.warn).toHaveBeenNthCalledWith(
      2,
      expect.stringMatching(/^snapshot loaded for customer-status, saved/),
    );
    expect(console.warn).toHaveBeenNthCalledWith(
      3,
      "snapshot missing for content",
    );
  });

  it("does not write the same data again right away", async () => {
    await writeSnapshot("same", { a: 1 });
    await writeSnapshot("same", { a: 1 });
    expect(updateOne).toHaveBeenCalledTimes(1);
    await writeSnapshot("same", { a: 2 });
    expect(updateOne).toHaveBeenCalledTimes(2);
  });

  it("keeps production and preview apart", async () => {
    process.env.VERCEL_ENV = "production";
    await readSnapshot("content");
    process.env.VERCEL_ENV = "preview";
    await readSnapshot("content");
    expect(collections).toEqual(["snapshots_production", "snapshots_preview"]);
  });

  it("does not throw when the database fails", async () => {
    const log = jest.spyOn(console, "error").mockImplementation(() => {});
    findOne.mockRejectedValueOnce(new Error("down"));
    updateOne.mockRejectedValueOnce(new Error("down"));
    expect(await readSnapshot("content")).toBeNull();
    await expect(writeSnapshot("fails", {})).resolves.toBeUndefined();
    expect(log).toHaveBeenCalledTimes(2);
  });

  it("does nothing without a database", async () => {
    delete process.env.MONGODB_URI;
    expect(snapshotsEnabled()).toBe(false);
    await writeSnapshot("content", {});
    expect(await readSnapshot("content")).toBeNull();
    expect(updateOne).not.toHaveBeenCalled();
    expect(findOne).not.toHaveBeenCalled();
  });
});
