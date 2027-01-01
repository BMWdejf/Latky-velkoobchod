/** @jest-environment node */
let tier = "anonymous";
const saved = new Map<string, unknown>();
const written: string[] = [];

jest.mock("@/lib/viewer", () => ({
  getViewerTier: async () => tier,
  viewerHeaders: async () => ({ "x-viewer-tier": tier }),
  viewerSearchHeaders: async () => ({ "x-viewer-tier": tier }),
}));
jest.mock("@/lib/snapshot-store", () => ({
  snapshotsEnabled: () => false,
  snapshotKey: (text: string) => `k-${text}`,
  readSnapshot: async (name: string) =>
    saved.has(name)
      ? { savedAt: "2026-12-18T10:00:00Z", data: saved.get(name) }
      : null,
  saveSnapshotLater: (name: string, data: unknown) => {
    written.push(name);
    saved.set(name, data);
  },
  writeSnapshot: async (name: string, data: unknown) => {
    written.push(name);
    saved.set(name, data);
  },
  runAfterResponse: () => undefined,
}));

import {
  fetchCategories,
  fetchProductDetail,
  fetchProducts,
  searchProducts,
} from "@/lib/products";

const item = (n: number) => ({
  id: `p${n}`,
  slug: `latka-${n}`,
  name: `Látka ${n}`,
});
const catalog = { items: [item(1), item(2), item(3)], limit: 3, start: 0 };

const apiDown = () =>
  jest.spyOn(global, "fetch").mockRejectedValue(new Error("ECONNREFUSED"));
const api502 = () =>
  jest
    .spyOn(global, "fetch")
    .mockResolvedValue(new Response("", { status: 502 }));

describe("saved copies while the API is down", () => {
  beforeEach(() => {
    tier = "anonymous";
    saved.clear();
    written.length = 0;
  });
  afterEach(() => jest.restoreAllMocks());

  it("keeps the menu categories while the API is down", async () => {
    const categories = [
      { key: "latky", label: "Látky", parentKey: null, count: 2 },
    ];
    apiDown();
    expect(await fetchCategories()).toEqual([]);

    saved.set("categories", categories);
    expect(await fetchCategories()).toEqual(categories);
  });

  it("serves the saved catalogue for the visitor's group, cut to the limit", async () => {
    saved.set("catalog/approved", catalog);
    tier = "approved";
    apiDown();
    const result = await fetchProducts(2);
    expect(result).toMatchObject({ status: "ok", stale: true });
    expect(result.status === "ok" && result.page.items).toHaveLength(2);
  });

  it("never serves another group's copy", async () => {
    saved.set("catalog/approved", catalog);
    tier = "anonymous";
    api502();
    expect(await fetchProducts(6)).toEqual({ status: "unavailable" });
  });

  it("is unavailable when nothing was saved yet", async () => {
    apiDown();
    expect(await fetchProducts(6)).toEqual({ status: "unavailable" });
  });

  it("is not stale while the API answers", async () => {
    jest
      .spyOn(global, "fetch")
      .mockResolvedValue(
        Response.json({ items: [item(1)], limit: 6, start: 0 }),
      );
    const result = await fetchProducts(6);
    expect(result).toMatchObject({ status: "ok" });
    expect(result).not.toHaveProperty("stale");
  });

  it("saves a viewed detail and serves it later", async () => {
    jest
      .spyOn(global, "fetch")
      .mockResolvedValueOnce(
        Response.json({ ...item(1), description: "Bavlna" }),
      );
    const fresh = await fetchProductDetail("latka-1");
    expect(fresh).toMatchObject({ status: "ok" });
    expect(written).toContain("detail/anonymous/latka-1");

    apiDown();
    const stale = await fetchProductDetail("latka-1");
    expect(stale).toMatchObject({ status: "ok", stale: true });
    expect(stale.status === "ok" && stale.product.description).toBe("Bavlna");
  });

  it("still reports a missing product as not found", async () => {
    saved.set("detail/anonymous/gone", { id: "x" });
    jest
      .spyOn(global, "fetch")
      .mockResolvedValue(new Response("", { status: 404 }));
    expect(await fetchProductDetail("gone")).toEqual({ status: "notFound" });
  });

  it("searches the saved catalogue while the API is down", async () => {
    saved.set("catalog/anonymous", {
      items: [
        { ...item(1), name: "Úplet bavlněný", sku: "U1" },
        { ...item(2), name: "Len přírodní", sku: "L2" },
      ],
      limit: 2,
      start: 0,
    });
    apiDown();
    const result = await searchProducts({ q: "uplet" });
    expect(result).toMatchObject({ status: "ok", stale: true });
    expect(result.status === "ok" && result.result.total).toBe(1);
    expect(written).toHaveLength(0);
  });

  it("is unavailable without a saved catalogue", async () => {
    apiDown();
    expect(await searchProducts({ q: "len" })).toEqual({
      status: "unavailable",
    });
  });
});
