import { idFromRef } from "./product-tree";

/**
 * Price from a quantity on: Flexibee `limMnoz2..5` (quantity limit) with
 * `cena2..5` (price from that quantity). Tier 1 is the base price.
 */
export type PriceTier = { from: number; price: number };

/** Detail fields to read the quantity price tiers of a price list item. */
export const PRICE_TIER_DETAIL =
  "custom:id,limMnoz2,limMnoz3,limMnoz4,limMnoz5,cena2,cena3,cena4,cena5";

/**
 * Tiers of one price list row, lowest quantity first. A tier counts only when
 * its limit and its price are both above 0 (an unused tier has limit 0).
 */
export const toPriceTiers = (row: Record<string, unknown>): PriceTier[] => {
  const tiers: PriceTier[] = [];
  for (const level of [2, 3, 4, 5]) {
    const from = Math.ceil(Number(row[`limMnoz${level}`]));
    const price = Number(row[`cena${level}`]);
    if (
      Number.isFinite(from) &&
      from > 0 &&
      Number.isFinite(price) &&
      price > 0
    ) {
      tiers.push({ from, price });
    }
  }
  return tiers.sort((a, b) => a.from - b.from);
};

/**
 * Items of a set (`sady-a-komplety` of a price list item), e.g. the size
 * variants of a bed linen set. Each row of the relation points to a price list
 * item (`cenik`) and has the minimum order quantity `mnozMj`.
 */
export type SetItem = {
  /** Price list id of the item. */
  id: string;
  name: string;
  unit: string | null;
  /** Whole units on hand. */
  stock: number;
  /** Minimum order quantity from `mnozMj`, a whole number (at least 1). */
  moq: number;
  /** Base price (`cenaZakl`) of the item, without VAT. */
  unitPrice: number;
  /** Cheaper prices from a higher quantity, lowest quantity first; empty without a discount. */
  tiers: PriceTier[];
};

/** What is known about an item from the price list. */
export type SetItemSource = {
  name: string;
  unit: string | null;
  stock: number;
  unitPrice: number;
  tiers: PriceTier[];
};

/**
 * Items for the rows whose price list item is known to `lookup`. Rows the
 * lookup does not return (e.g. items hidden by the admin rules) are dropped,
 * and nothing is taken from the Flexibee reference text for them.
 */
export const toSetItems = (
  rows: unknown,
  lookup: (id: string) => SetItemSource | undefined,
): SetItem[] => {
  if (!Array.isArray(rows)) {
    return [];
  }

  const items: SetItem[] = [];
  for (const row of rows as Record<string, unknown>[]) {
    const id = idFromRef(row["cenik@ref"]);
    const source = id ? lookup(id) : undefined;
    if (!id || !source) {
      continue;
    }
    items.push({
      id,
      name: source.name,
      unit: source.unit,
      stock: Math.max(0, Math.floor(source.stock)),
      moq: Math.max(1, Math.round(Number(row.mnozMj) || 1)),
      unitPrice: source.unitPrice,
      tiers: source.tiers,
    });
  }
  return items;
};
