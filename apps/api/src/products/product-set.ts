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

/** `CODE: Název` -> `Název`. */
const nameFromShowAs = (value: unknown): string =>
  String(value ?? "")
    .replace(/^[^:]*:\s*/, "")
    .trim();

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
    if (!id) {
      continue;
    }
    const source = lookup(id);
    items.push({
      id,
      name: source?.name || nameFromShowAs(row["cenik@showAs"]) || id,
      unit: source?.unit ?? null,
      stock: Math.max(0, Math.floor(source?.stock ?? 0)),
      moq: Math.max(1, Math.round(Number(row.mnozMj) || 1)),
      unitPrice: source?.unitPrice ?? 0,
    });
  }
  return items;
};
