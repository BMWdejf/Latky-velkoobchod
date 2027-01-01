import {
  categoryPath,
  idFromRef,
  productCategories,
  toAssignments,
  toTreeNodes,
} from "./product-tree";

const nodes = toTreeNodes([
  { id: "1", kod: "STR_CEN", nazev: "Strom ceníku", hladina: 0 },
  {
    id: "2",
    kod: "LOZNI",
    nazev: "Ložní prádlo & povlečení",
    "otec@ref": "/c/demo/strom/1.json",
    hladina: 1,
  },
  {
    id: "3",
    kod: "HOTEL",
    nazev: "Hotelová a ateliérová kolekce",
    "otec@ref": "/c/demo/strom/2.json",
    hladina: 2,
  },
  {
    id: "8",
    kod: "PRIPOJ",
    nazev: "Připojené položky",
    "otec@ref": "/c/demo/strom/1.json",
    hladina: 1,
  },
  {
    id: "7",
    kod: "LATKY",
    nazev: "Látky",
    "otec@ref": "/c/demo/strom/8.json",
    hladina: 2,
  },
  {
    id: "9",
    kod: "",
    nazev: "Nepřipojené položky",
    "otec@ref": "/c/demo/strom/1.json",
    hladina: 1,
  },
]);

describe("price list tree", () => {
  it("reads ids from references and plain ids", () => {
    expect(idFromRef("/c/demo/strom/4.json")).toBe("4");
    expect(idFromRef("12")).toBe("12");
    expect(idFromRef("code:ABC")).toBeNull();
  });

  it("builds the path from the top category to the product's node", () => {
    const assignments = toAssignments([
      {
        "idZaznamu@ref": "/c/demo/cenik/10.json",
        "uzel@ref": "/c/demo/strom/3.json",
      },
    ]);
    expect(categoryPath("10", nodes, assignments)).toEqual([
      "Ložní prádlo & povlečení",
      "Hotelová a ateliérová kolekce",
    ]);
  });

  it("uses the deepest node with a code and skips system nodes", () => {
    const assignments = toAssignments([
      { idZaznamu: "10", uzel: "9" },
      { idZaznamu: "10", uzel: "2" },
      { idZaznamu: "10", uzel: "3" },
    ]);
    expect(categoryPath("10", nodes, assignments)).toEqual([
      "Ložní prádlo & povlečení",
      "Hotelová a ateliérová kolekce",
    ]);
  });

  it("leaves out the connected items container", () => {
    const assignments = toAssignments([{ idZaznamu: "10", uzel: "7" }]);
    expect(categoryPath("10", nodes, assignments)).toEqual(["Látky"]);
  });

  it("gives the top category and the one below it, across all nodes", () => {
    const assignments = toAssignments([
      { idZaznamu: "10", uzel: "9" },
      { idZaznamu: "10", uzel: "3" },
      { idZaznamu: "10", uzel: "7" },
    ]);
    expect(productCategories("10", nodes, assignments)).toEqual(
      expect.arrayContaining([
        {
          key: "lozni-pradlo-povleceni",
          label: "Ložní prádlo & povlečení",
          parentKey: null,
        },
        {
          key: "lozni-pradlo-povleceni-hotelova-a-atelierova-kolekce",
          label: "Hotelová a ateliérová kolekce",
          parentKey: "lozni-pradlo-povleceni",
        },
        { key: "latky", label: "Látky", parentKey: null },
      ]),
    );
    expect(productCategories("10", nodes, assignments)).toHaveLength(3);
    expect(productCategories("77", nodes, assignments)).toEqual([]);
  });

  it("returns an empty path for a product that is not in the tree", () => {
    expect(categoryPath("77", nodes, new Map())).toEqual([]);
  });
});
