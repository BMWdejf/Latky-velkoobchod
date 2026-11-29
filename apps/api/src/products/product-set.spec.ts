import { toSetItems } from "./product-set";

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

describe("toSetItems", () => {
  it("builds items with whole-number MOQ, stock and the base price", () => {
    const items = toSetItems(rows, (id) =>
      id === "23187"
        ? { name: "Standard 140×200", unit: "ks", stock: 180.7, unitPrice: 690 }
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
        () => ({ name: "A", unit: null, stock: 1, unitPrice: 1 }),
      )[0]?.moq,
    ).toBe(1);
    expect(toSetItems(undefined, () => undefined)).toEqual([]);
  });
});
