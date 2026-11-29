import { Test, TestingModule } from "@nestjs/testing";
import { FlexibeeClient } from "../flexibee/flexibee.client";
import { SettingsService } from "../settings/settings.service";
import { FLEXIBEE_PRODUCT_DETAIL } from "./product.mapper";
import {
  DEFAULT_PAGE_SIZE,
  MAX_PAGE_SIZE,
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
      detail: FLEXIBEE_PRODUCT_DETAIL,
      limit: "0",
    });
    expect(page.limit).toBe(DEFAULT_PAGE_SIZE);
    expect(page.items.map((item) => item.id)).toEqual(["1", "2"]);
    expect(page.items[0]?.stock).toBe(340);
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
    { "cenikSada@ref": "/c/firma/cenik/1.json", "cenik@ref": "/c/firma/cenik/2.json" },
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
    expect(page.items.map((item) => [item.id, item.hasVariants])).toEqual([
      ["1", true],
      ["2", false],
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
    const service = await build(answer(rows, products));
    const page = await service.list({ limit: 10 });
    const set = page.items.find((item) => item.id === "1");
    expect(set).toMatchObject({ hasVariants: true, fromPrice: 450 });
    // The price of the set itself is not the price to start from.
    expect(set?.unitPrice).toBe(900);
    expect(page.items.find((item) => item.id === "2")).toMatchObject({
      hasVariants: false,
      fromPrice: null,
    });
  });

  it("does not flag a set whose components are not exported to the e-shop", async () => {
    const service = await build(
      answer(sets, [
        catalogue[0],
        { ...(catalogue[1] as object), exportNaEshop: false },
      ].reverse()),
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
