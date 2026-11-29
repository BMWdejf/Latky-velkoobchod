import { toPriceTiers, toSetItems } from "./product-set";

const rows = [
  {
    mnozMj: "3.0",
    "cenik@ref": "/c/demo/cenik/23187.json",
    "cenik@showAs": "KOD_140X200: Standard 140×200 + 70×90 cm",
  },
  {
    mnozMj: "5.4",
    "cenik@ref": "/c/demo/cenik/23188.json",
    "cenik@showAs": "KOD_140X220: Prodloužená 140×220 + 70×90 cm",
  },
  { mnozMj: "1.0" },
];

describe("toPriceTiers", () => {
  it("reads the used tiers, lowest quantity first", () => {
    expect(
      toPriceTiers({
        limMnoz2: "11.0",
        limMnoz3: "21.0",
        limMnoz4: "51.0",
        limMnoz5: "0.0",
        cena2: "475.0",
        cena3: "450.0",
        cena4: "400.0",
        cena5: "500.0",
      }),
    ).toEqual([
      { from: 11, price: 475 },
      { from: 21, price: 450 },
      { from: 51, price: 400 },
    ]);
  });

  it("returns no tiers for a product without a quantity discount", () => {
    expect(
      toPriceTiers({
        limMnoz2: "0.0",
        cena2: "599.4",
        limMnoz3: "0.0",
        cena3: "599.4",
      }),
    ).toEqual([]);
  });
});

describe("toSetItems", () => {
  it("builds items with whole-number MOQ, stock and the base price", () => {
    const items = toSetItems(rows, (id) =>
      id === "23187"
        ? {
            name: "Standard 140×200",
            unit: "ks",
            stock: 180.7,
            unitPrice: 690,
            tiers: [{ from: 11, price: 650 }],
          }
        : undefined,
    );
    expect(items).toEqual([
      {
        id: "23187",
        name: "Standard 140×200",
        unit: "ks",
        stock: 180,
        moq: 3,
        unitPrice: 690,
        tiers: [{ from: 11, price: 650 }],
      },
    ]);
  });

  it("drops items the lookup does not know, such as hidden products", () => {
    expect(toSetItems(rows, () => undefined)).toEqual([]);
  });

  it("uses at least 1 as MOQ and returns [] for a normal product", () => {
    expect(
      toSetItems(
        [{ mnozMj: "0", "cenik@ref": "/c/demo/cenik/1.json" }],
        () => ({ name: "A", unit: null, stock: 1, unitPrice: 1, tiers: [] }),
      )[0]?.moq,
    ).toBe(1);
    expect(toSetItems(undefined, () => undefined)).toEqual([]);
  });
});
