import { Test, TestingModule } from "@nestjs/testing";
import { FlexibeeClient } from "../flexibee/flexibee.client";
import { SettingsService } from "../settings/settings.service";
import { parseSearchQuery } from "./product-search";
import {
  DEFAULT_PAGE_SIZE,
  MAX_PAGE_SIZE,
  PRICE_LIST_DETAIL,
  PRODUCTS_ENTITY,
  ProductsService,
} from "./products.service";

const catalogue = [
  {
    id: 2,
    kod: "LAT-002",
    nazev: "Látka",
    sumStavMj: 50,
    cenaZakl: 120,
    skupZboz: "code:A",
    exportNaEshop: true,
  },
  {
    id: 1,
    kod: "POV-046",
    nazev: "Povlečení",
    sumStavMj: 340,
    cenaZakl: 690,
    skupZboz: "code:B",
    exportNaEshop: true,
  },
];

describe("ProductsService (no warehouse selected)", () => {
  let service: ProductsService;
  let list: jest.Mock;

  beforeEach(async () => {
    list = jest.fn().mockResolvedValue(catalogue);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProductsService,
        { provide: FlexibeeClient, useValue: { list } },
        {
          provide: SettingsService,
          useValue: {
            get: jest.fn().mockResolvedValue({ warehouseId: null, rules: [] }),
          },
        },
      ],
    }).compile();

    service = module.get(ProductsService);
  });

  it("reads the whole price list and pages it, sorted by id", async () => {
    const page = await service.list();

    expect(list).toHaveBeenCalledWith(PRODUCTS_ENTITY, {
      detail: PRICE_LIST_DETAIL,
      limit: "0",
    });
    expect(page.limit).toBe(DEFAULT_PAGE_SIZE);
    expect(page.items.map((item) => item.id)).toEqual(["1", "2"]);
    expect(page.items[0]?.stock).toBe(340);
  });

  it("answers the list, the search, the detail and the cart from one read of the price list", async () => {
    await Promise.all([service.list(), service.list(), service.groups()]);
    await service.summary();
    await service.cartProducts(["1"]);

    const priceListReads = list.mock.calls.filter(
      ([entity]) => entity === PRODUCTS_ENTITY,
    );
    expect(priceListReads).toHaveLength(1);
  });

  it("clamps the page size and start", async () => {
    const page = await service.list({ limit: 5000, start: -3 });

    expect(page.limit).toBe(MAX_PAGE_SIZE);
    expect(page.start).toBe(0);
  });
});

describe("ProductsService public list", () => {
  it("does not expose the admin-only minimum stock", async () => {
    const list = jest.fn().mockResolvedValue(catalogue);
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProductsService,
        { provide: FlexibeeClient, useValue: { list } },
        {
          provide: SettingsService,
          useValue: {
            get: jest.fn().mockResolvedValue({ warehouseId: null, rules: [] }),
          },
        },
      ],
    }).compile();

    const page = await module.get(ProductsService).list();

    expect(page.items.length).toBeGreaterThan(0);
    for (const item of page.items) {
      expect(item).not.toHaveProperty("minStock");
      expect(item).not.toHaveProperty("labels");
    }
  });
});

describe("ProductsService variants (sets)", () => {
  const sets = [
    {
      "cenikSada@ref": "/c/firma/cenik/1.json",
      "cenik@ref": "/c/firma/cenik/2.json",
    },
  ];

  const build = async (flexibee: (entity: string) => Promise<unknown[]>) => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProductsService,
        { provide: FlexibeeClient, useValue: { list: flexibee } },
        {
          provide: SettingsService,
          useValue: {
            get: jest.fn().mockResolvedValue({ warehouseId: null, rules: [] }),
          },
        },
      ],
    }).compile();
    return module.get(ProductsService);
  };

  // Plain functions: the jest config resets the implementation of jest.fn() mocks.
  const answer =
    (setRows: unknown[], products: unknown[] = catalogue) =>
    async (entity: string) =>
      entity === "sady-a-komplety" ? setRows : products;

  it("flags a product that is a set with a visible component", async () => {
    const service = await build(answer(sets));
    const page = await service.list();
    // The component (2) is a variant of the set and is not listed on its own.
    expect(page.items.map((item) => [item.id, item.hasVariants])).toEqual([
      ["1", true],
    ]);
  });

  it("gives the lowest price of the variants as the price to start from", async () => {
    const products = [
      { ...catalogue[1], id: 1, cenaZakl: 900 },
      { ...catalogue[0], id: 2, cenaZakl: 690 },
      { ...catalogue[0], id: 3, nazev: "Prodloužená", cenaZakl: 450 },
      { ...catalogue[0], id: 4, nazev: "Bez ceny", cenaZakl: 0 },
    ];
    const rows = [2, 3, 4].map((id) => ({
      "cenikSada@ref": "/c/firma/cenik/1.json",
      "cenik@ref": `/c/firma/cenik/${id}.json`,
    }));
    const withStandalone = [
      ...products,
      { ...catalogue[0], id: 5, nazev: "Samostatný produkt", cenaZakl: 80 },
    ];
    const service = await build(answer(rows, withStandalone));
    const page = await service.list({ limit: 10 });
    const set = page.items.find((item) => item.id === "1");
    expect(set).toMatchObject({ hasVariants: true, fromPrice: 450 });
    // The price of the set itself is not the price to start from.
    expect(set?.unitPrice).toBe(900);
    expect(page.items.find((item) => item.id === "5")).toMatchObject({
      hasVariants: false,
      fromPrice: null,
    });
  });

  it("does not flag a set whose components are not exported to the e-shop", async () => {
    const service = await build(
      answer(
        sets,
        [
          catalogue[0],
          { ...(catalogue[1] as object), exportNaEshop: false },
        ].reverse(),
      ),
    );
    const page = await service.list();
    expect(page.items.every((item) => item.hasVariants === false)).toBe(true);
  });

  it("flags nothing when the sets cannot be read", async () => {
    const service = await build(async (entity: string) => {
      if (entity === "sady-a-komplety") {
        throw new Error("Flexibee down");
      }
      return catalogue;
    });
    const page = await service.list();
    expect(page.items.every((item) => item.hasVariants === false)).toBe(true);
  });

  it("reads the sets once for the whole list, not once per product", async () => {
    let setReads = 0;
    const service = await build(async (entity: string) => {
      if (entity === "sady-a-komplety") {
        setReads += 1;
        return sets;
      }
      return catalogue;
    });
    await service.list();
    await service.list();
    expect(setReads).toBe(1);
  });
});

describe("ProductsService search of sets and their variants", () => {
  const row = (id: number, nazev: string, kod: string) => ({
    id,
    kod,
    nazev,
    sumStavMj: 10,
    cenaZakl: 500,
    skupZboz: "code:B",
    exportNaEshop: true,
  });
  const products = [
    row(1, "Bavlněné povlečení", "POV-001"),
    row(2, "Standard 140×200 + 70×90 cm", "POV-S-140"),
    row(3, "Prodloužená 140×220 + 70×90 cm", "POV-P-140"),
    row(4, "Francouzské 200×220 + 70×90 cm", "POV-F-200"),
    row(5, "Povlečení dětské", "POV-005"),
  ];
  const moqs: Record<number, string> = { 2: "5.0", 3: "5.0", 4: "2.0" };
  const sets = [2, 3, 4].map((id) => ({
    "cenikSada@ref": "/c/firma/cenik/1.json",
    "cenik@ref": `/c/firma/cenik/${id}.json`,
    mnozMj: moqs[id],
  }));

  const build = async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProductsService,
        {
          provide: FlexibeeClient,
          useValue: {
            list: async (entity: string) => {
              if (entity.startsWith("strom")) {
                return [];
              }
              return entity === "sady-a-komplety" ? sets : products;
            },
          },
        },
        {
          provide: SettingsService,
          useValue: {
            get: jest.fn().mockResolvedValue({
              warehouseId: null,
              rules: [],
              productTemplates: { defaultTemplate: "bed-linen", byGroup: {} },
              inquiry: {
                turnstileSiteKey: "",
                turnstileSecretKey: "",
                resendApiKey: "",
                emailFrom: "",
                emailTo: "",
              },
            }),
          },
        },
      ],
    }).compile();
    return module.get(ProductsService);
  };
  const query = (params: Record<string, string> = {}) =>
    parseSearchQuery({ limit: "50", ...params });
  const ids = (items: Array<{ id: string }>) => items.map((item) => item.id);

  it("finds only the main products, not the variants of a set", async () => {
    const service = await build();
    const result = await service.search(query({ q: "pov" }));
    expect(ids(result.items)).toEqual(["1", "5"]);
    expect(result.total).toBe(2);
  });

  it("finds only the variants of the chosen size when a size is chosen", async () => {
    const service = await build();
    const result = await service.search(query({ q: "pov", size: "140×200" }));
    expect(ids(result.items)).toEqual(["2"]);
    expect(result.items[0]?.name).toBe("Standard 140×200 + 70×90 cm");
  });

  it("accepts the size typed with an x", async () => {
    const service = await build();
    const result = await service.search(query({ size: "140x200" }));
    expect(ids(result.items)).toEqual(["2"]);
  });

  it("offers the sizes of the variants, smallest first, also while the main products are shown", async () => {
    const service = await build();
    const result = await service.search(query({ q: "pov" }));
    expect(result.facets.size).toEqual([
      { value: "140×200", count: 1 },
      { value: "140×220", count: 1 },
      { value: "200×220", count: 1 },
    ]);
  });

  it("keeps the sizes on offer after one is chosen, so the choice can be changed", async () => {
    const service = await build();
    const result = await service.search(query({ size: "140×200" }));
    expect(result.facets.size.map((facet) => facet.value)).toEqual([
      "140×200",
      "140×220",
      "200×220",
    ]);
  });

  it("does not list the variants of a set on the home page either", async () => {
    const service = await build();
    const page = await service.list({ limit: 50 });
    expect(ids(page.items)).toEqual(["1", "5"]);
  });

  it("still lets a variant be opened by its address", async () => {
    const service = await build();
    const detail = await service.detail("standard-140-200-70-90-cm");
    expect(detail?.id).toBe("2");
  });

  it("ignores a size that is not a size", async () => {
    const service = await build();
    const result = await service.search(query({ size: "velký; DROP" }));
    expect(ids(result.items)).toEqual(["1", "5"]);
  });

  it("gives the detail of a variant its own configurator row with the minimum order of the set", async () => {
    const service = await build();
    const detail = await service.detail("prodlouzena-140-220-70-90-cm");
    expect(detail?.setItems).toEqual([
      {
        id: "3",
        name: "Prodloužená 140×220 + 70×90 cm",
        unit: null,
        stock: 10,
        moq: 5,
        unitPrice: 500,
        tiers: [],
      },
    ]);
  });

  it("takes the minimum order of each variant from its own set row", async () => {
    const service = await build();
    const detail = await service.detail("francouzske-200-220-70-90-cm");
    expect(detail?.setItems[0]?.moq).toBe(2);
  });

  it("gives a product that is neither a set nor a variant no configurator row", async () => {
    const service = await build();
    const detail = await service.detail("povleceni-detske");
    expect(detail?.setItems).toEqual([]);
  });

  it("gives the detail the quantity tiers of the product itself", async () => {
    const service = await build();
    const detail = await service.detail("povleceni-detske");
    expect(Array.isArray(detail?.tiers)).toBe(true);
  });
});

describe("ProductsService categories", () => {
  const products = [
    ...catalogue,
    { ...catalogue[1], id: 3, kod: "POV-3", nazev: "Povlečení 140×200 cm" },
  ];
  const answers: Record<string, unknown[]> = {
    cenik: products,
    "sady-a-komplety": [
      {
        "cenikSada@ref": "/c/firma/cenik/1.json",
        "cenik@ref": "/c/firma/cenik/3.json",
      },
    ],
    strom: [
      { id: 1, kod: "STR_CEN", nazev: "Strom ceníku", hladina: 0 },
      { id: 2, kod: "LATKY", nazev: "Látky", otec: "1", hladina: 1 },
      { id: 3, kod: "LOZNI", nazev: "Ložní prádlo", otec: "1", hladina: 1 },
      { id: 4, kod: "PRAZDNA", nazev: "Prázdná", otec: "1", hladina: 1 },
    ],
    "strom-cenik": [
      { idZaznamu: "2", uzel: "2" },
      { idZaznamu: "1", uzel: "3" },
    ],
  };
  const build = async (broken: string[] = []) => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProductsService,
        {
          provide: FlexibeeClient,
          // A plain function: the jest config resets jest.fn() mocks.
          useValue: {
            list: async (entity: string) => {
              if (broken.includes(entity)) {
                throw new Error("Flexibee is down");
              }
              return answers[entity] ?? [];
            },
          },
        },
        {
          provide: SettingsService,
          useValue: { get: async () => ({ warehouseId: null, rules: [] }) },
        },
      ],
    }).compile();
    return module.get(ProductsService);
  };

  it("lists the categories with a product, without the variants of a set", async () => {
    const categories = await (await build()).categories();

    expect(categories).toEqual([
      { key: "latky", label: "Látky", parentKey: null, count: 1 },
      { key: "lozni-pradlo", label: "Ložní prádlo", parentKey: null, count: 1 },
    ]);
  });

  it("leaves out a category whose products are not exported to the e-shop", async () => {
    answers.cenik = products.map((product) => ({
      ...(product as object),
      exportNaEshop: (product as { id: unknown }).id !== catalogue[0]?.id,
    }));
    const categories = await (await build()).categories();
    answers.cenik = products;

    expect(categories.map((category) => category.key)).toEqual([
      "lozni-pradlo",
    ]);
  });

  it("gives a product named like a main category another address", async () => {
    answers.cenik = [
      ...products,
      { ...catalogue[1], id: 9, kod: "LATKY-9", nazev: "Látky" },
    ];
    const service = await build();
    const [byCategory, byId] = [
      await service.detail("latky"),
      (await service.search(parseSearchQuery({ q: "LATKY-9" }))).items,
    ];
    answers.cenik = products;

    expect(byCategory).toBeNull();
    expect(byId.map((item) => item.slug)).toEqual(["latky-9"]);
  });

  it("finds the variants of a set in the category of the set", async () => {
    const result = await (await build()).search(
      parseSearchQuery({ category: "lozni-pradlo", size: "140×200" }),
    );

    expect(result.items.map((item) => item.id)).toEqual(["3"]);
  });

  it("searches without categories when the tree cannot be read", async () => {
    const service = await build(["strom"]);

    const result = await service.search(parseSearchQuery({}));
    expect(result.total).toBe(2);
    expect(result.categories.map((category) => category.key)).toEqual(["all"]);
    // An error, not "nothing found": the category itself may be fine.
    await expect(
      service.search(parseSearchQuery({ category: "latky" })),
    ).rejects.toThrow();
  });
});
