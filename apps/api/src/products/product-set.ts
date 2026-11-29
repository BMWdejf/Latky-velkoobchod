import { idFromRef } from "./product-tree";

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
};

/** What is known about an item from the price list. */
export type SetItemSource = {
  name: string;
  unit: string | null;
  stock: number;
  unitPrice: number;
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
    });
  }
  return items;
};
