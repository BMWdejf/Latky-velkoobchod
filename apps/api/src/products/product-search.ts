import {
  GSM_LABEL,
  labelNumbers,
  type Product,
  type StockStatus,
  WIDTH_LABEL,
} from "./product.mapper";
import type { ProductCategory } from "./product-tree";

/**
 * Pure search over already-visible products: no Nest or Flexibee dependencies.
 * Unknown parameter values are ignored, never an error.
 */

export const SEARCH_SORTS = [
  "relevance",
  "name_asc",
  "price_asc",
  "price_desc",
  "stock_desc",
] as const;
export type SearchSort = (typeof SEARCH_SORTS)[number];

export const SEARCH_DEFAULT_LIMIT = 6;
export const SEARCH_MAX_LIMIT = 100;

/**
 * Fabric type and certification are Flexibee labels (štítky) with a prefix:
 * `TYP_POCESANA` is a fabric type, `CERT_OEKOTEX` a certification. Every label
 * with the prefix becomes a filter value (matched without case or diacritics);
 * the rest of the label is the name shown. Other labels are ignored.
 */
export const FABRIC_TYPE_PREFIX = "typ_";
export const CERTIFICATION_PREFIX = "cert_";

const ALL_CATEGORY_KEY = "all";
const ALL_CATEGORY_LABEL = "Všechny výsledky";

export const AVAILABILITY_VALUES: readonly StockStatus[] = [
  "in_stock",
  "low_stock",
  "out_of_stock",
];

/**
 * Size of a variant from its name, e.g. `Standard 140×200 + 70×90 cm` ->
 * `140×200` (the first size in the name; `x` counts as `×`). Null when the
 * name has none.
 */
export const sizeOfName = (name: string): string | null => {
  const match = /(\d{2,3})\s*[×xX]\s*(\d{2,3})/.exec(name);
  return match ? `${match[1]}×${match[2]}` : null;
};

const SIZE_PATTERN = /^\d{2,3}×\d{2,3}$/;

export type SearchQuery = {
  q: string;
  /** Variant sizes (`140×200`). With a size chosen the results are the variants of that size. */
  size: string[];
  availability: StockStatus[];
  fabricType: string[];
  gsm: number[];
  widthCm: number[];
  certification: string[];
  priceMin: number | null;
  priceMax: number | null;
  /** Key of a category of the price list tree, e.g. `latky-teplakoviny`. */
  category: string | null;
  sort: SearchSort;
  limit: number;
  start: number;
};

export type SearchParams = Record<string, string | string[] | undefined>;

const firstText = (raw: string | string[] | undefined): string => {
  const value = Array.isArray(raw) ? raw.join(",") : (raw ?? "");
  return value.trim();
};

/** `a,b` or repeated params -> list of trimmed, non-empty values. */
const listParam = (raw: string | string[] | undefined): string[] =>
  (Array.isArray(raw) ? raw : [raw ?? ""])
    .flatMap((value) => value.split(","))
    .map((value) => value.trim())
    .filter((value) => value !== "");

const numberList = (raw: string | string[] | undefined): number[] =>
  listParam(raw)
    .map(Number)
    .filter((value) => Number.isFinite(value));

const numberParam = (raw: string | string[] | undefined): number | null => {
  const text = firstText(raw);
  if (text === "") {
    return null;
  }
  const value = Number(text.replace(",", "."));
  return Number.isFinite(value) ? value : null;
};

const intParam = (
  raw: string | string[] | undefined,
  fallback: number,
  min: number,
  max: number,
): number => {
  const value = numberParam(raw);
  if (value === null) {
    return fallback;
  }
  return Math.min(Math.max(Math.trunc(value), min), max);
};

const oneOf = <T extends string>(
  values: readonly T[],
  raw: string | string[] | undefined,
): T[] =>
  listParam(raw).filter((value): value is T =>
    (values as readonly string[]).includes(value),
  );

/** Reads query-string parameters into a typed query. Invalid values are dropped. */
export const parseSearchQuery = (params: SearchParams): SearchQuery => {
  const category = firstText(params.category);
  const sort = firstText(params.sort);

  return {
    q: firstText(params.q),
    size: listParam(params.size)
      .map((value) => value.replace(/\s+/g, "").replace(/[xX]/, "×"))
      .filter((value) => SIZE_PATTERN.test(value)),
    availability: oneOf(AVAILABILITY_VALUES, params.availability),
    fabricType: prefixedList(FABRIC_TYPE_PREFIX, params.fabricType),
    gsm: numberList(params.gsm),
    widthCm: numberList(params.widthCm),
    certification: prefixedList(CERTIFICATION_PREFIX, params.certification),
    priceMin: numberParam(params.priceMin),
    priceMax: numberParam(params.priceMax),
    category: category === "" ? null : category,
    sort: (SEARCH_SORTS as readonly string[]).includes(sort)
      ? (sort as SearchSort)
      : "relevance",
    limit: intParam(params.limit, SEARCH_DEFAULT_LIMIT, 1, SEARCH_MAX_LIMIT),
    start: intParam(params.start, 0, 0, Number.MAX_SAFE_INTEGER),
  };
};

/** Lower case, no diacritics: `Teplákovina` -> `teplakovina`. */
export const normalizeText = (value: string): string =>
  value.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase("cs-CZ");

/** Normalized keys of labels with the prefix, e.g. `typ_pocesana`; other values are dropped. */
const prefixedList = (
  prefix: string,
  raw: string | string[] | undefined,
): string[] =>
  listParam(raw)
    .map(normalizeText)
    .filter((key) => key.startsWith(prefix) && key.length > prefix.length);

/** Whether the product has a label whose normalized text equals `key`. */
const hasLabel = (product: Product, key: string): boolean =>
  product.labels.some((label) => normalizeText(label) === key);

export const gsmValues = (product: Product): number[] =>
  labelNumbers(product.labels, GSM_LABEL);

export const widthValues = (product: Product): number[] =>
  labelNumbers(product.labels, WIDTH_LABEL);

const textFields = (product: Product): string[] => [
  product.name,
  product.sku,
  product.ean ?? "",
];

const matchesText = (product: Product, q: string): boolean => {
  const needle = normalizeText(q);
  return (
    needle === "" ||
    textFields(product).some((field) => normalizeText(field).includes(needle))
  );
};

type FacetKey =
  | "text"
  | "availability"
  | "fabricType"
  | "gsm"
  | "widthCm"
  | "certification"
  | "price"
  | "category"
  | "size";

/** Categories of a product; they come from the price list tree, not the product. */
export type CategoriesOf = (product: Product) => ProductCategory[];

/** Whether the product passes every filter except the ones in `skip`. */
const matches = (
  product: Product,
  query: SearchQuery,
  categoriesOf: CategoriesOf,
  skip: ReadonlySet<FacetKey> = new Set(),
): boolean => {
  const on = (key: FacetKey) => !skip.has(key);

  if (on("text") && !matchesText(product, query.q)) {
    return false;
  }
  if (
    on("availability") &&
    query.availability.length > 0 &&
    !query.availability.includes(product.stockStatus)
  ) {
    return false;
  }
  if (
    on("fabricType") &&
    query.fabricType.length > 0 &&
    !query.fabricType.some((key) => hasLabel(product, key))
  ) {
    return false;
  }
  if (
    on("certification") &&
    query.certification.length > 0 &&
    !query.certification.some((key) => hasLabel(product, key))
  ) {
    return false;
  }
  if (
    on("gsm") &&
    query.gsm.length > 0 &&
    !gsmValues(product).some((value) => query.gsm.includes(value))
  ) {
    return false;
  }
  if (
    on("widthCm") &&
    query.widthCm.length > 0 &&
    !widthValues(product).some((value) => query.widthCm.includes(value))
  ) {
    return false;
  }
  if (
    on("size") &&
    query.size.length > 0 &&
    !query.size.includes(sizeOfName(product.name) ?? "")
  ) {
    return false;
  }
  if (
    on("price") &&
    ((query.priceMin !== null && product.unitPrice < query.priceMin) ||
      (query.priceMax !== null && product.unitPrice > query.priceMax))
  ) {
    return false;
  }
  if (
    on("category") &&
    query.category !== null &&
    !categoriesOf(product).some((item) => item.key === query.category)
  ) {
    return false;
  }
  return true;
};

export type CategoryCount = ProductCategory & { count: number };

/**
 * Categories of the products with how many products each has: a top category is
 * followed by the ones below it, the fullest first.
 */
export const countCategories = (
  products: Product[],
  categoriesOf: CategoriesOf,
): CategoryCount[] => {
  const counts = new Map<string, CategoryCount>();
  for (const category of products.flatMap(categoriesOf)) {
    const entry = counts.get(category.key) ?? { ...category, count: 0 };
    entry.count += 1;
    counts.set(category.key, entry);
  }
  const under = (parentKey: string | null): CategoryCount[] =>
    [...counts.values()]
      .filter((category) => category.parentKey === parentKey)
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, "cs"))
      .flatMap((category) => [category, ...under(category.key)]);
  return under(null);
};

export type FacetValue<T> = { value: T; count: number };

/** A prefixed label: `value` is the normalized key used in the query, `label` the name shown. */
export type LabelFacet = { value: string; label: string; count: number };

export type SearchResult = {
  items: Product[];
  total: number;
  limit: number;
  start: number;
  categories: CategoryCount[];
  facets: {
    availability: FacetValue<StockStatus>[];
    fabricType: LabelFacet[];
    gsm: FacetValue<number>[];
    widthCm: FacetValue<number>[];
    certification: LabelFacet[];
    price: { min: number; max: number } | null;
    /** Sizes of the variants (`140×200`) with the number of products of that size. */
    size: FacetValue<string>[];
  };
};

const countBy = <T>(
  products: Product[],
  values: readonly T[],
  hasValue: (product: Product, value: T) => boolean,
): FacetValue<T>[] =>
  values.map((value) => ({
    value,
    count: products.filter((product) => hasValue(product, value)).length,
  }));

/** `TYP_POCESANA` with prefix `typ_` -> `Pocesana`; underscores become spaces. */
const labelName = (text: string, prefix: string): string => {
  const rest = text
    .slice(prefix.length)
    .replace(/_/g, " ")
    .trim()
    .toLocaleLowerCase("cs-CZ");
  return rest.charAt(0).toLocaleUpperCase("cs-CZ") + rest.slice(1);
};

/** Prefixed labels found in the candidates, sorted by name, with product counts. */
const labelFacets = (products: Product[], prefix: string): LabelFacet[] => {
  const found = new Map<string, { label: string; count: number }>();
  for (const product of products) {
    const seen = new Set<string>();
    for (const text of product.labels) {
      const key = normalizeText(text);
      if (!key.startsWith(prefix) || key.length <= prefix.length) {
        continue;
      }
      if (seen.has(key)) {
        continue;
      }
      seen.add(key);
      const entry = found.get(key) ?? {
        label: labelName(text, prefix),
        count: 0,
      };
      entry.count += 1;
      found.set(key, entry);
    }
  }
  return [...found.entries()]
    .map(([value, { label, count }]) => ({ value, label, count }))
    .sort((a, b) => a.label.localeCompare(b.label, "cs"));
};

/** Distinct numeric label values in the candidates, ascending, with product counts. */
const numericValues = (
  products: Product[],
  read: (product: Product) => number[],
): FacetValue<number>[] => {
  const counts = new Map<number, number>();
  for (const product of products) {
    for (const value of new Set(read(product))) {
      counts.set(value, (counts.get(value) ?? 0) + 1);
    }
  }
  return [...counts.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([value, count]) => ({ value, count }));
};

const byRelevance = (q: string) => (a: Product, b: Product) => {
  if (q.trim() !== "") {
    const rank = (product: Product) =>
      normalizeText(product.name).includes(normalizeText(q)) ? 0 : 1;
    const diff = rank(a) - rank(b);
    if (diff !== 0) {
      return diff;
    }
  }
  return Number(a.id) - Number(b.id);
};

const sortProducts = (products: Product[], query: SearchQuery): Product[] => {
  const sorted = [...products];
  switch (query.sort) {
    case "name_asc":
      return sorted.sort((a, b) => a.name.localeCompare(b.name, "cs"));
    case "price_asc":
      return sorted.sort((a, b) => a.unitPrice - b.unitPrice);
    case "price_desc":
      return sorted.sort((a, b) => b.unitPrice - a.unitPrice);
    case "stock_desc":
      return sorted.sort((a, b) => b.stock - a.stock);
    default:
      return sorted.sort(byRelevance(query.q));
  }
};

/** Sizes found in the names of the products, smallest first, with their counts. */
const sizeFacet = (products: Product[]): FacetValue<string>[] => {
  const counts = new Map<string, number>();
  for (const product of products) {
    const size = sizeOfName(product.name);
    if (size) {
      counts.set(size, (counts.get(size) ?? 0) + 1);
    }
  }
  return [...counts.entries()]
    .map(([value, count]) => ({ value, count }))
    .sort((a, b) => {
      const [aw = 0, ah = 0] = a.value.split("×").map(Number);
      const [bw = 0, bh = 0] = b.value.split("×").map(Number);
      return aw - bw || ah - bh;
    });
};

/**
 * Filters, counts facets and sorts. Each facet is counted with its own filter
 * left out, so the user can still see what the other choices would give.
 */
export const searchProducts = (
  products: Product[],
  query: SearchQuery,
  categoriesOf: CategoriesOf = () => [],
): SearchResult => {
  const matching = sortProducts(
    products.filter((product) => matches(product, query, categoriesOf)),
    query,
  );

  const candidates = (...skip: FacetKey[]) =>
    products.filter((product) =>
      matches(product, query, categoriesOf, new Set(skip)),
    );

  const categoryCandidates = candidates("category");
  const counts = new Map(
    countCategories(categoryCandidates, categoriesOf).map((category) => [
      category.key,
      category.count,
    ]),
  );
  const categories = [
    {
      key: ALL_CATEGORY_KEY,
      label: ALL_CATEGORY_LABEL,
      parentKey: null,
      count: categoryCandidates.length,
    },
    // In the order of the whole catalogue, so they do not move while filtering.
    ...countCategories(products, categoriesOf)
      .map((category) => ({
        ...category,
        count: counts.get(category.key) ?? 0,
      }))
      .filter(
        (category) => category.count > 0 || category.key === query.category,
      ),
  ];

  const priceCandidates = candidates("price");
  const prices = priceCandidates.map((product) => product.unitPrice);

  return {
    items: matching.slice(query.start, query.start + query.limit),
    total: matching.length,
    limit: query.limit,
    start: query.start,
    categories,
    facets: {
      availability: countBy(
        candidates("availability"),
        AVAILABILITY_VALUES,
        (product, value) => product.stockStatus === value,
      ),
      fabricType: labelFacets(candidates("fabricType"), FABRIC_TYPE_PREFIX),
      gsm: numericValues(candidates("gsm"), gsmValues),
      widthCm: numericValues(candidates("widthCm"), widthValues),
      certification: labelFacets(
        candidates("certification"),
        CERTIFICATION_PREFIX,
      ),
      size: sizeFacet(candidates("size")),
      price:
        prices.length === 0
          ? null
          : { min: Math.min(...prices), max: Math.max(...prices) },
    },
  };
};
