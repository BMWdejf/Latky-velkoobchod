import type { Request } from "express";
import { parseSearchQuery } from "./product-search";
import type { SetItem } from "./product-set";
import { ProductsController } from "./products.controller";
import type { ProductsService } from "./products.service";
import type { SearchLogEntry, SearchLogService } from "./search-log.service";
import {
  facetsForViewer,
  productForViewer,
  queryForViewer,
  setItemForViewer,
  tiersForViewer,
  viewerCustomerId,
  viewerTier,
} from "./viewer";

const request = (headers: Record<string, string>): Request =>
  ({ headers }) as unknown as Request;

const product = {
  id: "1",
  name: "Povlečení",
  unitPrice: 690,
  stock: 35,
  stockStatus: "in_stock" as const,
  notice: "Očekáváme naskladnění",
};

const item: SetItem = {
  id: "2",
  name: "Standard",
  unit: "ks",
  stock: 35,
  moq: 10,
  unitPrice: 500,
  tiers: [{ from: 11, price: 475 }],
};

describe("viewerTier", () => {
  it("trusts the tier only from our own web server", () => {
    const good = { "x-admin-token": "secret", "x-viewer-tier": "approved" };
    expect(viewerTier(request(good), "secret")).toBe("approved");
    expect(
      viewerTier(request({ ...good, "x-admin-token": "wrong" }), "secret"),
    ).toBe("anonymous");
    expect(viewerTier(request({ "x-viewer-tier": "approved" }), "secret")).toBe(
      "anonymous",
    );
  });

  it("is anonymous for an unknown tier or when no token is configured", () => {
    expect(
      viewerTier(
        request({ "x-admin-token": "secret", "x-viewer-tier": "root" }),
        "secret",
      ),
    ).toBe("anonymous");
    expect(
      viewerTier(
        request({ "x-admin-token": "x", "x-viewer-tier": "approved" }),
        undefined,
      ),
    ).toBe("anonymous");
  });
});

describe("what each viewer may see", () => {
  it("hides price, stock and stock text from anonymous visitors", () => {
    expect(productForViewer(product, "anonymous")).toMatchObject({
      name: "Povlečení",
      unitPrice: null,
      stock: null,
      stockStatus: null,
      notice: null,
    });
    expect(productForViewer(product, "pending")).toEqual({
      ...product,
      fromPrice: null,
    });
  });

  it("hides the lowest variant price ('od …') from anonymous visitors like any other price", () => {
    const set = { ...product, fromPrice: 500 };
    expect(productForViewer(set, "anonymous").fromPrice).toBeNull();
    expect(productForViewer(set, "pending").fromPrice).toBe(500);
    expect(productForViewer(set, "approved").fromPrice).toBe(500);
  });

  it("hides set prices, stock and tiers from anonymous, tiers from pending", () => {
    expect(setItemForViewer(item, "anonymous")).toMatchObject({
      name: "Standard",
      moq: 10,
      unitPrice: null,
      stock: null,
      tiers: [],
    });
    expect(setItemForViewer(item, "pending")).toMatchObject({
      unitPrice: 500,
      stock: 35,
      tiers: [],
    });
    expect(setItemForViewer(item, "approved")).toEqual(item);
  });

  it("ignores price and stock filters and sorts of anonymous visitors", () => {
    const query = parseSearchQuery({
      availability: "in_stock",
      priceMin: "100",
      priceMax: "900",
      sort: "price_asc",
    });
    expect(queryForViewer(query, "anonymous")).toMatchObject({
      availability: [],
      priceMin: null,
      priceMax: null,
      sort: "relevance",
    });
    expect(queryForViewer(query, "pending")).toEqual(query);
    expect(
      queryForViewer({ ...query, sort: "name_asc" }, "anonymous").sort,
    ).toBe("name_asc");
  });

  it("drops the availability and price facets for anonymous visitors", () => {
    const facets = {
      availability: [{ value: "in_stock" as const, count: 3 }],
      fabricType: [],
      gsm: [],
      widthCm: [],
      certification: [],
      size: [],
      price: { min: 1, max: 2 },
    };
    expect(facetsForViewer(facets, "anonymous")).toMatchObject({
      availability: [],
      price: null,
    });
    expect(facetsForViewer(facets, "approved")).toEqual(facets);
  });
});

describe("tiersForViewer", () => {
  const tiers = [{ from: 10, price: 185 }];

  it("shows quantity tiers only to an approved customer", () => {
    expect(tiersForViewer(tiers, "approved")).toEqual(tiers);
    expect(tiersForViewer(tiers, "pending")).toEqual([]);
    expect(tiersForViewer(tiers, "anonymous")).toEqual([]);
  });
});

describe("ProductsController", () => {
  const detail = { ...product, slug: "povleceni", setItems: [item] };
  // Plain functions: the jest config resets the implementation of jest.fn() mocks.
  const searched: Array<{ sort: string; priceMax: number | null }> = [];
  const service = {
    list: async () => ({ items: [product], limit: 6, start: 0 }),
    detail: async () => detail,
    search: async (query: { sort: string; priceMax: number | null }) => {
      searched.push(query);
      return {
        items: [product],
        total: 1,
        limit: 6,
        start: 0,
        categories: [],
        facets: {
          availability: [{ value: "in_stock", count: 1 }],
          fabricType: [],
          gsm: [],
          widthCm: [],
          certification: [],
          price: { min: 690, max: 690 },
        },
      };
    },
  };
  const logged: SearchLogEntry[] = [];
  const searchLog = { record: (entry: SearchLogEntry) => logged.push(entry) };
  const controller = new ProductsController(
    service as unknown as ProductsService,
    searchLog as unknown as SearchLogService,
  );
  const anonymous = request({});
  const approved = request({
    "x-admin-token": "secret",
    "x-viewer-tier": "approved",
  });

  beforeAll(() => {
    process.env.ADMIN_TOKEN = "secret";
  });

  it("serves a list without prices to a request with no proof of who it is", async () => {
    const page = await controller.list(6, 0, anonymous);
    expect(page.items[0]).toMatchObject({ unitPrice: null, stock: null });
  });

  it("serves the detail with prices and the viewer tier to an approved customer", async () => {
    const result = await controller.detail("povleceni", approved);
    expect(result).toMatchObject({ unitPrice: 690, viewer: "approved" });
    expect(result.setItems[0]?.tiers).toHaveLength(1);
  });

  it("never sends prices of the detail or its set to anonymous", async () => {
    const result = await controller.detail("povleceni", anonymous);
    expect(result).toMatchObject({
      unitPrice: null,
      stock: null,
      viewer: "anonymous",
    });
    expect(result.setItems[0]).toMatchObject({
      unitPrice: null,
      stock: null,
      tiers: [],
    });
  });

  it("does not let an anonymous search sort or filter by price", async () => {
    await controller.search({ sort: "price_desc", priceMax: "800" }, anonymous);
    const query = searched.at(-1);
    expect(query?.sort).toBe("relevance");
    expect(query?.priceMax).toBeNull();
    const result = await controller.search({}, anonymous);
    expect(result.facets.price).toBeNull();
  });

  it("logs a text search with the customer of a signed-in viewer", async () => {
    logged.length = 0;
    const signedIn = request({
      "x-admin-token": "secret",
      "x-viewer-tier": "approved",
      "x-viewer-customer": "user-1",
    });
    await controller.search({ q: " flanel " }, signedIn);
    expect(logged).toEqual([
      { query: "flanel", total: 1, tier: "approved", authUserId: "user-1" },
    ]);
  });

  it("logs an anonymous search without a customer, even with a forged header", async () => {
    logged.length = 0;
    await controller.search(
      { q: "úplet" },
      request({ "x-viewer-customer": "user-1" }),
    );
    expect(logged).toEqual([
      { query: "úplet", total: 1, tier: "anonymous", authUserId: null },
    ]);
  });

  it("does not log empty queries or further pages", async () => {
    logged.length = 0;
    await controller.search({}, anonymous);
    await controller.search({ q: "flanel", start: "6" }, anonymous);
    expect(logged).toEqual([]);
  });
});

describe("viewerCustomerId", () => {
  it("trusts the customer only together with the admin token", () => {
    const headers = { "x-admin-token": "secret", "x-viewer-customer": "u1" };
    expect(viewerCustomerId(request(headers), "secret")).toBe("u1");
    expect(
      viewerCustomerId(request({ "x-viewer-customer": "u1" }), "secret"),
    ).toBeNull();
    expect(viewerCustomerId(request(headers), "")).toBeNull();
  });
});
