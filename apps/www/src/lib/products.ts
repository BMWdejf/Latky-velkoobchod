import { unstable_rethrow } from "next/navigation";
import { cache } from "react";
import {
  readSnapshot,
  runAfterResponse,
  saveSnapshotLater,
  snapshotsEnabled,
  writeSnapshot,
} from "./snapshot-store";
import {
  getViewerTier,
  type ViewerTier,
  viewerHeaders,
  viewerSearchHeaders,
} from "./viewer";

export type StockStatus = "in_stock" | "low_stock" | "out_of_stock";

/** Mirrors the `Product` DTO returned by `GET /products` in apps/api. */
export type Product = {
  id: string;
  sku: string;
  name: string;
  /** Base price without VAT; null for an anonymous visitor. */
  unitPrice: number | null;
  currency: "CZK";
  unit: string | null;
  /** Units on hand; null for an anonymous visitor. */
  stock: number | null;
  /** Null for an anonymous visitor. */
  stockStatus: StockStatus | null;
  minOrder: number | null;
  width: string | null;
  weight: string | null;
  composition: string | null;
  /** Photo URL, or null when the product has no photo. */
  imageUrl: string | null;
  /** Stock text from the admin rules (e.g. "Očekáváme naskladnění"), or null. */
  notice: string | null;
  /** URL slug of the detail page (`/<slug>`). */
  slug: string;
  /** The product is a set (e.g. bed linen): the variant is chosen on the detail page. */
  hasVariants: boolean;
  /** Lowest price of the variants of a set (without VAT) for "od … Kč"; null for other products and for visitors who are not signed in. */
  fromPrice: number | null;
};

/** Mirrors `GET /products/:id` in apps/api: the public product plus its template. */
export type ProductDetail = Product & {
  ean: string | null;
  template: ProductTemplate;
  /** Long description as HTML. Sanitize before rendering. */
  description: string | null;
  /** Short description as plain text. */
  shortDescription: string | null;
  /** All photos, main photo first. */
  imageUrls: string[];
  /** Labels (štítky) for tags and photo badges. */
  labels: ProductLabel[];
  /** USP items under the photos (labels `USP_DETAIL_*`). */
  usps: ProductLabel[];
  /** Spec boxes (labels `DETAIL_*`): name is the title, description the value. */
  details: ProductLabel[];
  /** Category names from the Flexibee price list tree, top category first. */
  categoryPath: string[];
  /** Public Cloudflare Turnstile site key for the inquiry form; null = no captcha. */
  turnstileSiteKey: string | null;
  /** Items of a set (size variants) with real stock, MOQ and base price. */
  setItems: SetItem[];
  /** Quantity price tiers of the product itself; empty unless the visitor is approved. */
  tiers: PriceTier[];
  /** What the visitor may do: only `approved` can order; `anonymous` sees no prices. */
  viewer: "anonymous" | "pending" | "approved";
};

/** One item of a set, e.g. a size variant. Mirrors `SetItem` in apps/api. */
export type SetItem = {
  id: string;
  name: string;
  unit: string | null;
  /** Whole units on hand; null for an anonymous visitor. */
  stock: number | null;
  /** Minimum order quantity (whole number). */
  moq: number;
  /** Base price without VAT; null for an anonymous visitor. */
  unitPrice: number | null;
  /** Cheaper prices from a higher quantity, lowest quantity first; empty without a discount. */
  tiers: PriceTier[];
};

/** Price from a quantity on (Flexibee `limMnoz2..5` with `cena2..5`). */
export type PriceTier = { from: number; price: number };

/** A label as the API returns it: text and icon from the Flexibee dictionary. */
export type ProductLabel = {
  code: string;
  name: string;
  description: string | null;
  iconDataUrl: string | null;
  /** True when the label has a dictionary entry in Flexibee. */
  defined: boolean;
};

/** Detail template keys. Keep in sync with apps/api `PRODUCT_TEMPLATES`. */
export type ProductTemplate = "fabric" | "bed-linen";

/**
 * `stale` is set when the API did not answer and the last saved copy is shown:
 * prices and stock may be out of date.
 */
export type ProductDetailResult =
  | { status: "ok"; product: ProductDetail; stale?: boolean }
  | { status: "notFound" }
  | { status: "unavailable" };

export type ProductPage = {
  items: Product[];
  limit: number;
  start: number;
};

export type ProductsResult =
  | { status: "ok"; page: ProductPage; stale?: boolean }
  | { status: "unavailable" };

export type SearchFacetValue<T> = { value: T; count: number };

/** Prefixed label facet: `value` goes into the query, `label` is shown. */
export type SearchLabelFacet = { value: string; label: string; count: number };

/** A category of the price list tree. Mirrors `CategoryCount` in apps/api. */
export type ProductCategory = {
  key: string;
  label: string;
  /** Key of the category above; null for a top category. */
  parentKey: string | null;
  count: number;
};

/** Mirrors `GET /products/search` in apps/api. */
export type SearchResult = {
  items: Product[];
  total: number;
  limit: number;
  start: number;
  categories: ProductCategory[];
  facets: {
    availability: SearchFacetValue<StockStatus>[];
    fabricType: SearchLabelFacet[];
    gsm: SearchFacetValue<number>[];
    widthCm: SearchFacetValue<number>[];
    certification: SearchLabelFacet[];
    /** Sizes of the variants (`140×200`) with the number of products of that size. */
    size: SearchFacetValue<string>[];
    price: { min: number; max: number } | null;
  };
};

export type SearchResultState =
  | { status: "ok"; result: SearchResult; stale?: boolean }
  | { status: "unavailable" };

/** Query-string values as Next passes them to a page. */
export type SearchParamValues = Record<string, string | string[] | undefined>;

const apiBaseUrl = (): string =>
  (process.env.API_URL ?? "http://localhost:3000").replace(/\/+$/, "");

/** How many products the API returns per request at most (`MAX_PAGE_SIZE` in apps/api). */
const CATALOG_PAGE_SIZE = 100;
/** Safety stop: 50 pages of 100 products. */
const CATALOG_MAX_PAGES = 50;
/** The whole catalogue is saved again at most this often per instance and group. */
const CATALOG_REFRESH_MS = 10 * 60 * 1000;
/** Product details are saved again at most this often per instance and group. */
const DETAIL_REFRESH_MS = 60 * 60 * 1000;
const DETAIL_CONCURRENCY = 4;

const catalogSnapshot = (tier: ViewerTier): string => `catalog/${tier}`;
const detailSnapshot = (tier: ViewerTier, slug: string): string =>
  `detail/${tier}/${slug}`;

/** Headers for a call made without a visitor request, e.g. after the response went out. */
const tierHeaders = (tier: ViewerTier): Record<string, string> | null => {
  const token = process.env.ADMIN_TOKEN;
  if (!token) {
    // Without the token the API treats everyone as anonymous.
    return tier === "anonymous" ? { "Content-Type": "application/json" } : null;
  }
  return {
    "Content-Type": "application/json",
    "x-admin-token": token,
    "x-viewer-tier": tier,
  };
};

/** Fills in what an older API may leave out, so the page works in both cases. */
const toProductDetail = (body: Partial<ProductDetail>): ProductDetail =>
  ({
    description: null,
    shortDescription: null,
    imageUrls: body.imageUrl ? [body.imageUrl] : [],
    labels: [],
    usps: [],
    details: [],
    categoryPath: [],
    turnstileSiteKey: null,
    setItems: [],
    viewer: "anonymous",
    ...body,
  }) as ProductDetail;

const loadDetail = async (
  slug: string,
  headers: Record<string, string>,
): Promise<ProductDetail | null> => {
  try {
    const response = await fetch(
      `${apiBaseUrl()}/products/${encodeURIComponent(slug)}`,
      { cache: "no-store", headers },
    );
    return response.ok
      ? toProductDetail((await response.json()) as Partial<ProductDetail>)
      : null;
  } catch {
    return null;
  }
};

/** Reads every page of the catalogue; null when any page fails. */
const loadWholeCatalog = async (
  headers: Record<string, string>,
): Promise<ProductPage | null> => {
  const items: Product[] = [];
  for (let page = 0; page < CATALOG_MAX_PAGES; page += 1) {
    const start = page * CATALOG_PAGE_SIZE;
    try {
      const response = await fetch(
        `${apiBaseUrl()}/products?limit=${CATALOG_PAGE_SIZE}&start=${start}`,
        { cache: "no-store", headers },
      );
      if (!response.ok) {
        return null;
      }
      const body = (await response.json()) as ProductPage;
      items.push(...body.items);
      if (body.items.length < CATALOG_PAGE_SIZE) {
        return { items, limit: items.length, start: 0 };
      }
    } catch {
      return null;
    }
  }
  return { items, limit: items.length, start: 0 };
};

const lastRefresh = new Map<string, number>();

/** True at most once per `everyMs` for a name on this instance. */
const dueFor = (name: string, everyMs: number): boolean => {
  const now = Date.now();
  const previous = lastRefresh.get(name);
  if (previous !== undefined && now - previous < everyMs) {
    return false;
  }
  lastRefresh.set(name, now);
  return true;
};

/**
 * After a successful answer: saves the whole catalogue of this visitor group
 * and, less often, every product detail, so that the saved copy can serve any
 * list or detail page when the API is down. Runs after the response.
 */
const refreshSnapshots = (tier: ViewerTier): void => {
  if (!snapshotsEnabled() || !dueFor(`catalog/${tier}`, CATALOG_REFRESH_MS)) {
    return;
  }
  const headers = tierHeaders(tier);
  if (!headers) {
    return;
  }
  runAfterResponse(async () => {
    const catalog = await loadWholeCatalog(headers);
    if (!catalog) {
      return;
    }
    await writeSnapshot(catalogSnapshot(tier), catalog);

    if (!dueFor(`details/${tier}`, DETAIL_REFRESH_MS)) {
      return;
    }
    const queue = catalog.items.map((item) => item.slug);
    const worker = async (): Promise<void> => {
      for (let slug = queue.shift(); slug; slug = queue.shift()) {
        const detail = await loadDetail(slug, headers);
        if (detail) {
          await writeSnapshot(detailSnapshot(tier, slug), detail);
        }
      }
    };
    await Promise.all(Array.from({ length: DETAIL_CONCURRENCY }, worker));
  });
};

/**
 * Loads the product list from apps/api on the server. Never throws: the page
 * renders an error state instead of failing the whole request. When the API
 * does not answer, the last saved catalogue is used (`stale`).
 */
export const fetchProducts = async (limit: number): Promise<ProductsResult> => {
  const tier = await getViewerTier();
  try {
    const response = await fetch(
      `${apiBaseUrl()}/products?limit=${limit}&start=0`,
      // Never cache: a failed response must not be stored, and the API owns caching.
      { cache: "no-store", headers: await viewerHeaders() },
    );

    if (response.ok) {
      const page = (await response.json()) as ProductPage;
      refreshSnapshots(tier);
      return { status: "ok", page };
    }
  } catch {
    // Falls through to the saved copy below.
  }

  const saved = await readSnapshot<ProductPage>(catalogSnapshot(tier));
  if (!saved) {
    return { status: "unavailable" };
  }
  const items = saved.data.items.slice(0, limit);
  return {
    status: "ok",
    page: { items, limit, start: 0 },
    stale: true,
  };
};

const CATEGORIES_SNAPSHOT = "categories";

/**
 * Categories with products, for the menu and the home page; read once per
 * request. Never throws: while the API is down the last saved ones are used,
 * and without them the list is empty.
 */
export const fetchCategories = cache(async (): Promise<ProductCategory[]> => {
  try {
    const response = await fetch(`${apiBaseUrl()}/products/categories`, {
      cache: "no-store",
    });
    if (response.ok) {
      const categories = (await response.json()) as ProductCategory[];
      saveSnapshotLater(CATEGORIES_SNAPSHOT, categories);
      return categories;
    }
  } catch (error) {
    // Next signals with a throw that the page cannot be built ahead of time.
    unstable_rethrow(error);
  }
  return (
    (await readSnapshot<ProductCategory[]>(CATEGORIES_SNAPSHOT))?.data ?? []
  );
});

/** Builds the API query string; repeated values become comma-separated lists. */
const toQueryString = (params: SearchParamValues): string => {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    const text = Array.isArray(value) ? value.join(",") : value;
    if (text !== undefined && text !== "") {
      search.set(key, text);
    }
  }
  return search.toString();
};

const textOf = (value: string | string[] | undefined): string =>
  (Array.isArray(value) ? value.join(" ") : (value ?? "")).trim();

const wholeNumber = (
  value: string | string[] | undefined,
  fallback: number,
) => {
  const parsed = Number.parseInt(textOf(value), 10);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
};

const withoutAccents = (text: string): string =>
  text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

/**
 * Stand-in for the search while the API is down: the words of the query are
 * looked up in the saved catalogue. Filters and counts are not available then.
 * No copy is kept per query, so nobody can fill the store with searches.
 */
const searchSavedCatalog = (
  catalog: ProductPage,
  params: SearchParamValues,
): SearchResult => {
  const words = withoutAccents(textOf(params.q)).split(/\s+/).filter(Boolean);
  const matching = catalog.items.filter((item) => {
    const haystack = withoutAccents(
      [item.name, item.sku, item.composition].filter(Boolean).join(" "),
    );
    return words.every((word) => haystack.includes(word));
  });
  const limit = Math.min(wholeNumber(params.limit, 24) || 24, 100);
  const start = wholeNumber(params.start, 0);
  return {
    items: matching.slice(start, start + limit),
    total: matching.length,
    limit,
    start,
    categories: [],
    facets: {
      availability: [],
      fabricType: [],
      gsm: [],
      widthCm: [],
      certification: [],
      size: [],
      price: null,
    },
  };
};

/**
 * Loads search results from apps/api on the server. Never throws: the page
 * renders an error state instead of failing the whole request. While the API
 * is down the saved catalogue is searched instead (`stale`).
 */
export const searchProducts = async (
  params: SearchParamValues,
): Promise<SearchResultState> => {
  const tier = await getViewerTier();
  const query = toQueryString(params);
  try {
    const response = await fetch(
      `${apiBaseUrl()}/products/search${query ? `?${query}` : ""}`,
      { cache: "no-store", headers: await viewerSearchHeaders() },
    );

    if (response.ok) {
      return { status: "ok", result: (await response.json()) as SearchResult };
    }
  } catch {
    // Falls through to the saved catalogue below.
  }

  const saved = await readSnapshot<ProductPage>(catalogSnapshot(tier));
  return saved
    ? {
        status: "ok",
        result: searchSavedCatalog(saved.data, params),
        stale: true,
      }
    : { status: "unavailable" };
};

/**
 * Loads one product for the detail page. Hidden or unknown products are
 * `notFound`. Never throws. When the API does not answer, the saved copy of
 * the product is shown (`stale`).
 */
export const fetchProductDetail = async (
  slug: string,
): Promise<ProductDetailResult> => {
  const tier = await getViewerTier();
  try {
    const response = await fetch(
      `${apiBaseUrl()}/products/${encodeURIComponent(slug)}`,
      { cache: "no-store", headers: await viewerHeaders() },
    );

    if (response.status === 404) {
      return { status: "notFound" };
    }
    if (response.ok) {
      const product = toProductDetail(
        (await response.json()) as Partial<ProductDetail>,
      );
      saveSnapshotLater(detailSnapshot(tier, slug), product);
      return { status: "ok", product };
    }
  } catch {
    // Falls through to the saved copy below.
  }

  const saved = await readSnapshot<ProductDetail>(detailSnapshot(tier, slug));
  return saved
    ? { status: "ok", product: saved.data, stale: true }
    : { status: "unavailable" };
};
