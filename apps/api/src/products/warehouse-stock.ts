/**
 * Flexibee stock cards (`skladova-karta`): one row per product per warehouse
 * and accounting period, so both must be in the filter. Without the period,
 * cards of past years are returned too and their quantities add up.
 * Verified against a live instance: the warehouse filter goes in the path,
 * `cenik@ref` links to the price-list item, and `stavMJ` is the quantity on hand.
 * Change these names here only.
 */
export const FLEXIBEE_STOCK_CARD = {
  entity: "skladova-karta",
  warehouseField: "sklad",
  periodField: "ucetObdobi",
  productRef: "cenik@ref",
  quantityField: "stavMJ",
  /** Minimum stock of the product in this warehouse. */
  minQuantityField: "minMJ",
} as const;

/** Only the fields read below: whole stock cards are several times larger. */
export const STOCK_CARD_DETAIL = `custom:${[
  "id",
  // Answered as `cenik@ref`.
  "cenik",
  FLEXIBEE_STOCK_CARD.quantityField,
  FLEXIBEE_STOCK_CARD.minQuantityField,
].join(",")}`;

export type StockCardRow = Record<string, unknown>;

/** Accounting periods (`ucetni-obdobi`), usually one per calendar year. */
export const FLEXIBEE_PERIOD = {
  entity: "ucetni-obdobi",
  fromField: "platiOdData",
  toField: "platiDoData",
} as const;

export const PERIOD_DETAIL = `custom:${[
  "id",
  FLEXIBEE_PERIOD.fromField,
  FLEXIBEE_PERIOD.toField,
].join(",")}`;

/** `2026-01-01+01:00` -> `2026-01-01`. */
const dayOf = (value: unknown): string => String(value ?? "").slice(0, 10);

/**
 * Ids of the periods that have already begun on `today` (`YYYY-MM-DD`), the
 * newest first: the first one is the current period.
 */
export const startedPeriodIds = (
  rows: Record<string, unknown>[],
  today: string,
): string[] =>
  rows
    .map((row) => ({
      id: String(row.id ?? ""),
      from: dayOf(row[FLEXIBEE_PERIOD.fromField]),
    }))
    .filter(({ id, from }) => id !== "" && from !== "" && from <= today)
    .sort((a, b) => b.from.localeCompare(a.from))
    .map(({ id }) => id);

/**
 * Path for the stock cards of one warehouse in one accounting period,
 * e.g. `skladova-karta/(sklad=38 and ucetObdobi=6)`.
 */
export const stockCardsPath = (
  warehouseId: string,
  periodId: string,
): string => {
  if (!/^\d+$/.test(warehouseId)) {
    throw new Error(`Invalid warehouse id: ${warehouseId}`);
  }
  if (!/^\d+$/.test(periodId)) {
    throw new Error(`Invalid accounting period id: ${periodId}`);
  }

  return `${FLEXIBEE_STOCK_CARD.entity}/(${FLEXIBEE_STOCK_CARD.warehouseField}=${warehouseId} and ${FLEXIBEE_STOCK_CARD.periodField}=${periodId})`;
};

/** Extracts the price-list id from a reference such as `/c/firma/cenik/10.json`. */
export const productIdFromRef = (ref: unknown): string | null => {
  const match = /\/cenik\/(\d+)\.json$/.exec(String(ref ?? ""));
  return match?.[1] ?? null;
};

/** Sums quantity on hand per product id across the stock cards of a warehouse. */
export const toStockByProductId = (rows: StockCardRow[]): Map<string, number> =>
  new Map([...toStockEntries(rows)].map(([id, entry]) => [id, entry.quantity]));

/** Quantity on hand and minimum stock of one product in one warehouse. */
export type StockEntry = { quantity: number; minQuantity: number };

/** Sums quantity and minimum per product id across the stock cards of a warehouse. */
export const toStockEntries = (
  rows: StockCardRow[],
): Map<string, StockEntry> => {
  const entries = new Map<string, StockEntry>();

  for (const row of rows) {
    const productId = productIdFromRef(row[FLEXIBEE_STOCK_CARD.productRef]);
    const quantity = Number(row[FLEXIBEE_STOCK_CARD.quantityField]);

    if (!productId || !Number.isFinite(quantity)) {
      continue;
    }

    const minimum = Number(row[FLEXIBEE_STOCK_CARD.minQuantityField]);
    const previous = entries.get(productId) ?? { quantity: 0, minQuantity: 0 };
    entries.set(productId, {
      quantity: previous.quantity + quantity,
      minQuantity:
        previous.minQuantity + (Number.isFinite(minimum) ? minimum : 0),
    });
  }

  return entries;
};
