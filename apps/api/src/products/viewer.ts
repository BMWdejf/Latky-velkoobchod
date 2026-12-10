import type { Request } from "express";
import { ADMIN_TOKEN_HEADER, safeEqual } from "../admin/admin.guard";
import type { StockStatus } from "./product.mapper";
import type { SearchQuery, SearchResult } from "./product-search";
import type { PriceTier, SetItem } from "./product-set";

/**
 * Who is looking at the catalogue:
 * - `anonymous`: sees photos and descriptions (sets included), no prices, no stock;
 * - `pending`: signed in, registration not approved yet: sees the base price
 *   and the stock, but no quantity tiers and cannot order;
 * - `approved`: sees everything and can order.
 */
export type ViewerTier = "anonymous" | "pending" | "approved";

export const VIEWER_TIER_HEADER = "x-viewer-tier";
export const VIEWER_CUSTOMER_HEADER = "x-viewer-customer";

const TIERS: readonly ViewerTier[] = ["anonymous", "pending", "approved"];

/**
 * The tier of a request. Only our own web server knows who is signed in, and
 * it proves who it is with the admin token, so the header is trusted only
 * then. Everybody else, including anyone calling this API directly, is
 * anonymous: prices never leave the API without a signed-in customer.
 */
export const viewerTier = (
  request: Request,
  adminToken: string | undefined = process.env.ADMIN_TOKEN,
): ViewerTier => {
  const token = request.headers[ADMIN_TOKEN_HEADER];
  const tier = request.headers[VIEWER_TIER_HEADER];

  if (
    adminToken &&
    typeof token === "string" &&
    safeEqual(token, adminToken) &&
    typeof tier === "string" &&
    (TIERS as readonly string[]).includes(tier)
  ) {
    return tier as ViewerTier;
  }
  return "anonymous";
};

/**
 * The signed-in customer (Neon Auth user id) of a request, trusted under the
 * same condition as the tier: only our own web server, proven by the admin token.
 */
export const viewerCustomerId = (
  request: Request,
  adminToken: string | undefined = process.env.ADMIN_TOKEN,
): string | null => {
  const token = request.headers[ADMIN_TOKEN_HEADER];
  const id = request.headers[VIEWER_CUSTOMER_HEADER];

  if (
    adminToken &&
    typeof token === "string" &&
    safeEqual(token, adminToken) &&
    typeof id === "string" &&
    id.trim() !== "" &&
    id.length <= 100
  ) {
    return id.trim();
  }
  return null;
};

/** Fields the viewer may not see are `null`. */
export type ForViewer<T> = Omit<
  T,
  "unitPrice" | "stock" | "stockStatus" | "notice" | "fromPrice"
> & {
  unitPrice: number | null;
  stock: number | null;
  stockStatus: StockStatus | null;
  notice: string | null;
  /** Lowest price of the variants of a set ("od …"); a price, so hidden like `unitPrice`. */
  fromPrice: number | null;
};

type Priced = {
  unitPrice: number;
  stock: number;
  stockStatus: StockStatus;
  notice: string | null;
};

/** A product as the viewer may see it: prices and stock only from `pending` on. */
export const productForViewer = <T extends Priced>(
  product: T,
  tier: ViewerTier,
): ForViewer<T> =>
  tier === "anonymous"
    ? {
        ...product,
        unitPrice: null,
        stock: null,
        stockStatus: null,
        notice: null,
        fromPrice: null,
      }
    : {
        ...product,
        fromPrice: (product as { fromPrice?: number | null }).fromPrice ?? null,
      };

export type SetItemForViewer = Omit<
  SetItem,
  "unitPrice" | "stock" | "tiers"
> & {
  unitPrice: number | null;
  stock: number | null;
  tiers: PriceTier[];
};

/** Set items: no price and stock for anonymous, no quantity tiers before approval. */
export const setItemForViewer = (
  item: SetItem,
  tier: ViewerTier,
): SetItemForViewer => {
  if (tier === "anonymous") {
    return { ...item, unitPrice: null, stock: null, tiers: [] };
  }
  return tier === "pending" ? { ...item, tiers: [] } : item;
};

/** Quantity tiers of the product itself: only an approved customer sees them. */
export const tiersForViewer = (
  tiers: PriceTier[],
  tier: ViewerTier,
): PriceTier[] => (tier === "approved" ? tiers : []);

/**
 * Filters and sorts that work on price or stock would reveal them by the
 * result order, so an anonymous search ignores them.
 */
export const queryForViewer = (
  query: SearchQuery,
  tier: ViewerTier,
): SearchQuery =>
  tier === "anonymous"
    ? {
        ...query,
        availability: [],
        priceMin: null,
        priceMax: null,
        sort:
          query.sort === "price_asc" ||
          query.sort === "price_desc" ||
          query.sort === "stock_desc"
            ? "relevance"
            : query.sort,
      }
    : query;

/** Availability and price facets are counted from stock and price, so they are dropped too. */
export const facetsForViewer = (
  facets: SearchResult["facets"],
  tier: ViewerTier,
): SearchResult["facets"] =>
  tier === "anonymous" ? { ...facets, availability: [], price: null } : facets;
