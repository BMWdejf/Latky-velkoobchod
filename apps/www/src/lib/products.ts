import { viewerHeaders, viewerSearchHeaders } from "./viewer";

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

export type ProductDetailResult =
  | { status: "ok"; product: ProductDetail }
  | { status: "notFound" }
  | { status: "unavailable" };

export type ProductPage = {
  items: Product[];
  limit: number;
  start: number;
};

export type ProductsResult =
  | { status: "ok"; page: ProductPage }
  | { status: "unavailable" };

export type SearchFacetValue<T> = { value: T; count: number };

/** Prefixed label facet: `value` goes into the query, `label` is shown. */
export type SearchLabelFacet = { value: string; label: string; count: number };

/** Mirrors `GET /products/search` in apps/api. */
export type SearchResult = {
  items: Product[];
  total: number;
  limit: number;
  start: number;
  categories: Array<{ key: string; label: string; count: number }>;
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
  | { status: "ok"; result: SearchResult }
  | { status: "unavailable" };

/** Query-string values as Next passes them to a page. */
export type SearchParamValues = Record<string, string | string[] | undefined>;

const apiBaseUrl = (): string =>
  (process.env.API_URL ?? "http://localhost:3000").replace(/\/+$/, "");

/**
 * Loads the product list from apps/api on the server. Never throws: the page
 * renders an error state instead of failing the whole request.
 */
export const fetchProducts = async (limit: number): Promise<ProductsResult> => {
  try {
    const response = await fetch(
      `${apiBaseUrl()}/products?limit=${limit}&start=0`,
      // Never cache: a failed response must not be stored, and the API owns caching.
      { cache: "no-store", headers: await viewerHeaders() },
    );

    if (!response.ok) {
      return { status: "unavailable" };
    }

    const page = (await response.json()) as ProductPage;
    return { status: "ok", page };
  } catch {
    return { status: "unavailable" };
  }
};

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

/**
 * Loads search results from apps/api on the server. Never throws: the page
 * renders an error state instead of failing the whole request.
 */
export const searchProducts = async (
  params: SearchParamValues,
): Promise<SearchResultState> => {
  try {
    const query = toQueryString(params);
    const response = await fetch(
      `${apiBaseUrl()}/products/search${query ? `?${query}` : ""}`,
      { cache: "no-store", headers: await viewerSearchHeaders() },
    );

    if (!response.ok) {
      return { status: "unavailable" };
    }

    const result = (await response.json()) as SearchResult;
    return { status: "ok", result };
  } catch {
    return { status: "unavailable" };
  }
};

/**
 * Loads one product for the detail page. Hidden or unknown products are
 * `notFound`. Never throws.
 */
export const fetchProductDetail = async (
  slug: string,
): Promise<ProductDetailResult> => {
  try {
    const response = await fetch(
      `${apiBaseUrl()}/products/${encodeURIComponent(slug)}`,
      { cache: "no-store", headers: await viewerHeaders() },
    );

    if (response.status === 404) {
      return { status: "notFound" };
    }
    if (!response.ok) {
      return { status: "unavailable" };
    }

    const body = (await response.json()) as Partial<ProductDetail>;
    // Defaults keep the page working while an older API is still running.
    const product: ProductDetail = {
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
    } as ProductDetail;
    return { status: "ok", product };
  } catch {
    return { status: "unavailable" };
  }
};
