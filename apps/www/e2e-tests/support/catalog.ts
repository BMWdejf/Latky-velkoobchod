import type { PriceTier, Product, ProductCategory } from "@/lib/products";

/** A product of the fake catalogue: what the API returns plus its quantity tiers. */
export type CatalogProduct = Product & {
  unitPrice: number;
  stock: number;
  gsm: number;
  tiers: PriceTier[];
  categories: Omit<ProductCategory, "count">[];
};

const FABRICS = { key: "latky", label: "Látky", parentKey: null };
export const SWEATSHIRT_FABRICS = {
  key: "latky-teplakoviny",
  label: "Teplákoviny",
  parentKey: "latky",
};
const KNITS = { key: "latky-uplety", label: "Úplety", parentKey: "latky" };

const fabric = (
  id: string,
  name: string,
  values: Pick<CatalogProduct, "unitPrice" | "gsm"> & Partial<CatalogProduct>,
): CatalogProduct => ({
  id,
  name,
  sku: `E2E-${id}`,
  slug: `e2e-${id}`,
  currency: "CZK",
  unit: "m",
  stock: 500,
  stockStatus: "in_stock",
  minOrder: null,
  width: "160 cm",
  weight: `${values.gsm} g/m²`,
  composition: "100% bavlna",
  imageUrl: null,
  notice: null,
  hasVariants: false,
  fromPrice: null,
  tiers: [],
  categories: [FABRICS, SWEATSHIRT_FABRICS],
  ...values,
});

/** Sold by 10 m; cheaper from 50 m. */
export const ROLL_FABRIC = fabric("101", "Teplákovina Antracit", {
  unitPrice: 200,
  gsm: 320,
  minOrder: 10,
  tiers: [{ from: 50, price: 150 }],
});

/** The cheapest sweatshirt fabric, sold by one metre. */
export const CHEAPEST_FABRIC = fabric("102", "Teplákovina Béžová", {
  unitPrice: 100,
  gsm: 240,
});

/** The only product that is not a sweatshirt fabric. */
export const KNIT_FABRIC = fabric("108", "Úplet Žebrovaný", {
  unitPrice: 250,
  gsm: 220,
  categories: [FABRICS, KNITS],
});

/** Seven sweatshirt fabrics, so the search for them takes two pages of six. */
export const CATALOG: readonly CatalogProduct[] = [
  ROLL_FABRIC,
  CHEAPEST_FABRIC,
  fabric("103", "Teplákovina Černá", { unitPrice: 180, gsm: 320 }),
  fabric("104", "Teplákovina Modrá", { unitPrice: 170, gsm: 240 }),
  fabric("105", "Teplákovina Olivová", { unitPrice: 160, gsm: 240 }),
  fabric("106", "Teplákovina Šedá", { unitPrice: 190, gsm: 240 }),
  fabric("107", "Teplákovina Zelená", { unitPrice: 210, gsm: 240 }),
  KNIT_FABRIC,
];
