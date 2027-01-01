import { BadGatewayException, Injectable, Optional } from "@nestjs/common";
import { type CachePolicy, CatalogCache } from "../catalog-cache/catalog-cache";
import { FlexibeeClient } from "../flexibee/flexibee.client";
import { ImageNamesService } from "../images/image-names.service";
import { effectiveInquiryConfig } from "../inquiries/inquiry-settings";
import { SettingsService } from "../settings/settings.service";
import {
  FLEXIBEE_PRODUCT_DETAIL,
  GSM_LABEL,
  LOW_STOCK_THRESHOLD,
  mapFlexibeeProduct,
  type Product,
  toStockStatus,
  WIDTH_LABEL,
} from "./product.mapper";
import {
  FLEXIBEE_ATTACHMENT,
  FLEXIBEE_ATTACHMENT_DETAIL,
  toImagesByProductId,
} from "./product-images";
import {
  isDetailLabel,
  isUspLabel,
  type LabelDefinition,
  type ProductLabel,
  toLabelDefinitions,
  toProductLabel,
} from "./product-labels";
import { isVisibleOnWeb, noticeFor, type ProductRule } from "./product-rules";
import {
  type CategoriesOf,
  type CategoryCount,
  countCategories,
  type SearchQuery,
  type SearchResult,
  searchProducts,
} from "./product-search";
import {
  PRICE_TIER_DETAIL,
  type PriceTier,
  type SetItem,
  toPriceTiers,
  toSetItems,
} from "./product-set";
import { uniqueSlugs } from "./product-slug";
import { type ProductTemplate, templateForGroup } from "./product-templates";
import {
  categoryPath,
  FLEXIBEE_TREE,
  idFromRef,
  productCategories,
  topCategoryKeys,
  TREE_ASSIGNMENT_DETAIL,
  TREE_NODE_DETAIL,
  type TreeNode,
  toAssignments,
  toTreeNodes,
} from "./product-tree";
import {
  FLEXIBEE_PERIOD,
  PERIOD_DETAIL,
  STOCK_CARD_DETAIL,
  type StockCardRow,
  type StockEntry,
  startedPeriodIds,
  stockCardsPath,
  toStockEntries,
} from "./warehouse-stock";

export const PRODUCTS_ENTITY = "cenik";
/** Label dictionary (číselník štítků) and its attachments. */
const LABEL_ENTITY = "stitek";
const LABEL_DETAIL = "custom:id,kod,nazev,popis,poznam";
export const MAX_PAGE_SIZE = 100;
export const DEFAULT_PAGE_SIZE = 6;
/** The admin table shows ten rows per page. */
export const ADMIN_DEFAULT_PAGE_SIZE = 10;

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;

/** Prices and stock. */
export const CACHE_TTL_MS = MINUTE_MS;
const PRICES_AND_STOCK: CachePolicy = {
  ttlMs: CACHE_TTL_MS,
  staleWhileRevalidateMs: 5 * MINUTE_MS,
  staleIfErrorMs: 6 * HOUR_MS,
};
/** Photos and the composition of sets. */
const PHOTOS_AND_SETS: CachePolicy = {
  ttlMs: 15 * MINUTE_MS,
  staleWhileRevalidateMs: 15 * MINUTE_MS,
  staleIfErrorMs: 24 * HOUR_MS,
};
/** Label dictionary and the price list tree. */
const CODE_LISTS: CachePolicy = {
  ttlMs: HOUR_MS,
  staleWhileRevalidateMs: HOUR_MS,
  staleIfErrorMs: 24 * HOUR_MS,
};

/** One read of the price list carries the products and their quantity tiers. */
export const PRICE_LIST_DETAIL = `custom:${[
  ...new Set(
    [FLEXIBEE_PRODUCT_DETAIL, PRICE_TIER_DETAIL].flatMap((detail) =>
      detail.slice("custom:".length).split(","),
    ),
  ),
].join(",")}`;

export type ListProductsOptions = {
  limit?: number;
  start?: number;
};

/**
 * Product as the public list returns it: admin-only fields and the internal
 * Flexibee labels are left out. Facets are computed on the server, so the
 * client does not need the labels.
 */
export type PublicProduct = Omit<
  Product,
  "minStock" | "labels" | "description" | "imageUrls"
> & {
  /** The product is a set (e.g. bed linen): the customer picks a variant on the detail page. */
  hasVariants: boolean;
  /**
   * Lowest base price (without VAT) among the visible variants of a set, for
   * "od … Kč"; null for a product that is not a set. Price, so it is hidden
   * from visitors who are not signed in like `unitPrice`.
   */
  fromPrice: number | null;
};

/** Product detail: the public fields plus the template chosen for its stock type. */
export type ProductDetail = PublicProduct & {
  template: ProductTemplate;
  description: string | null;
  imageUrls: string[];
  /** Labels (štítky) for tags and photo badges; size and USP labels are left out. */
  labels: ProductLabel[];
  /** The three USP items under the photos (labels `USP_DETAIL_*`). */
  usps: ProductLabel[];
  /** Spec boxes (labels `DETAIL_*`): name is the title, description the value. */
  details: ProductLabel[];
  /** Category names from the Flexibee price list tree, top category first. */
  categoryPath: string[];
  /** Public Cloudflare Turnstile site key for the inquiry form; null = no captcha. */
  turnstileSiteKey: string | null;
  /** Items of a set (size variants) with real stock, MOQ and base price; empty for a normal product. */
  setItems: SetItem[];
  /** Quantity price tiers of the product itself (metered fabric), lowest quantity first; empty without a discount. */
  tiers: PriceTier[];
};

/** A product as the cart prices it. */
export type CartProduct = {
  id: string;
  slug: string;
  sku: string;
  name: string;
  unit: string | null;
  imageUrl: string | null;
  /** Base price without VAT. */
  unitPrice: number;
  /** Cheaper prices from a higher quantity, lowest quantity first. */
  tiers: PriceTier[];
};

/** A goods group code and how many products carry it. */
export type GroupOption = { code: string; count: number };

export type ProductPage = {
  items: PublicProduct[];
  limit: number;
  start: number;
};

export type PublicSearchResult = Omit<SearchResult, "items"> & {
  items: PublicProduct[];
};

/** Strips admin-only fields and labels, and adds the stock text chosen by the admin rules. */
const toPublic = (
  product: Product,
  rules: ProductRule[],
  fromPrice: number | null | undefined,
): PublicProduct => {
  const {
    minStock: _adminOnly,
    labels: _internalLabels,
    ...publicFields
  } = product;
  return {
    ...publicFields,
    notice: noticeFor(product, rules),
    hasVariants: fromPrice !== undefined,
    fromPrice: fromPrice ?? null,
  };
};

type PriceListTree = {
  nodes: Map<string, TreeNode>;
  assignments: Map<string, string[]>;
};

/** The whole price list as last read, without photos. */
type PriceList = {
  products: Product[];
  tiers: Map<string, PriceTier[]>;
};

type Sets = {
  rows: Record<string, unknown>[];
  /** Set product id -> component ids. */
  components: Map<string, string[]>;
  /** Minimum order quantity of each variant (`mnozMj` of its set row). */
  moqs: Map<string, number>;
};

/** `fresh`: nothing older than the TTL, and no stand-in during an outage. */
type ReadOptions = { fresh?: boolean };

export type ProductsSummary = {
  warehouseId: string | null;
  ruleCount: number;
  total: number;
  lowStock: number;
  outOfStock: number;
  criticalItems: Array<{
    id: string;
    sku: string;
    name: string;
    stock: number;
  }>;
  groups: Array<{ name: string; count: number; share: number }>;
};

@Injectable()
export class ProductsService {
  constructor(
    private readonly flexibee: FlexibeeClient,
    private readonly settings: SettingsService,
    /** Absent in unit tests: photos then keep their Google URLs. */
    @Optional() private readonly imageNames?: ImageNamesService,
    /** One instance for the whole API; unit tests get their own. */
    @Optional() private readonly cache: CatalogCache = new CatalogCache(),
  ) {}

  async list(options: ListProductsOptions = {}): Promise<ProductPage> {
    const limit = clamp(options.limit ?? DEFAULT_PAGE_SIZE, 1, MAX_PAGE_SIZE);
    const start = Math.max(0, options.start ?? 0);
    const { warehouseId, rules } = await this.settings.get();

    const allVisible = await this.visibleProducts(warehouseId, rules);
    // The variants of a set are not listed on their own, only the main product.
    const variantIds = await this.variantIds(allVisible);
    const visible = allVisible.filter((product) => !variantIds.has(product.id));
    const variants = await this.productsWithVariants(allVisible);

    return {
      items: visible
        .slice(start, start + limit)
        .map((product) => toPublic(product, rules, variants.get(product.id))),
      limit,
      start,
    };
  }

  /**
   * What the cart needs of the given products: only those that are visible on
   * the web (exported to the e-shop, not hidden by the rules), with their
   * quantity price tiers. Others are missing from the map.
   */
  async cartProducts(
    ids: string[],
    options: ReadOptions = {},
  ): Promise<Map<string, CartProduct>> {
    const wanted = new Set(ids);
    if (wanted.size === 0) {
      return new Map();
    }
    const { warehouseId, rules } = await this.settings.get();
    const found = (
      await this.visibleProducts(warehouseId, rules, options)
    ).filter((product) => wanted.has(product.id));
    const { tiers } = await this.priceList(options);

    return new Map(
      found.map((product) => [
        product.id,
        {
          id: product.id,
          slug: product.slug,
          sku: product.sku,
          name: product.name,
          unit: product.unit,
          imageUrl: product.imageUrl,
          unitPrice: product.unitPrice,
          tiers: tiers.get(product.id) ?? [],
        },
      ]),
    );
  }

  /**
   * Public search over the visible products: filters, facet counts and paging.
   * The variants of a set (e.g. "Standard 140×200 + 70×90 cm") are not results
   * of their own: the search finds the main products. Only when a size is
   * chosen are the results the variants of that size.
   */
  async search(query: SearchQuery): Promise<PublicSearchResult> {
    const { warehouseId, rules } = await this.settings.get();
    const visible = await this.visibleProducts(warehouseId, rules);
    const variantIds = await this.variantIds(visible);
    const variantProducts = visible.filter((product) =>
      variantIds.has(product.id),
    );
    const mainProducts = visible.filter(
      (product) => !variantIds.has(product.id),
    );

    const categoriesOf = await this.categoriesOf(query.category !== null);

    const found = searchProducts(
      query.size.length > 0 ? variantProducts : mainProducts,
      query,
      categoriesOf,
    );
    // The sizes on offer are those of the variants that pass the other filters.
    const sizes = searchProducts(
      variantProducts,
      { ...query, size: [], limit: 1, start: 0 },
      categoriesOf,
    ).facets.size;
    const result = { ...found, facets: { ...found.facets, size: sizes } };
    const variants = await this.productsWithVariants(visible);

    return {
      ...result,
      items: result.items.map((product) =>
        toPublic(product, rules, variants.get(product.id)),
      ),
    };
  }

  /** Categories that have a product on the web, for the menu and the home page. */
  async categories(): Promise<CategoryCount[]> {
    const { warehouseId, rules } = await this.settings.get();
    const visible = await this.visibleProducts(warehouseId, rules);
    const variantIds = await this.variantIds(visible);
    return countCategories(
      visible.filter((product) => !variantIds.has(product.id)),
      await this.categoriesOf(true),
    );
  }

  /**
   * One visible product for the detail page, found by slug, or null when it is
   * missing or hidden by the admin rules.
   */
  async detail(slug: string): Promise<ProductDetail | null> {
    const { warehouseId, rules, productTemplates, inquiry } =
      await this.settings.get();
    const visible = await this.visibleProducts(warehouseId, rules);
    const product = visible.find((item) => item.slug === slug);

    if (!product) {
      return null;
    }
    const variants = await this.productsWithVariants(visible);
    const variantIds = await this.variantIds(visible);
    const definitions = await this.labelDefinitions();
    const { tiers } = await this.priceList();
    const codes = product.labels.filter(isDisplayLabel);
    return {
      ...toPublic(product, rules, variants.get(product.id)),
      description: product.description,
      imageUrls: product.imageUrls,
      labels: codes
        .filter((code) => !isUspLabel(code) && !isDetailLabel(code))
        .map((code) => toProductLabel(code, definitions)),
      usps: codes
        .filter(isUspLabel)
        .map((code) => toProductLabel(code, definitions)),
      details: codes
        .filter(isDetailLabel)
        .map((code) => toProductLabel(code, definitions)),
      categoryPath: await this.categoryPathFor(product.id),
      turnstileSiteKey:
        effectiveInquiryConfig(inquiry).turnstileSiteKey || null,
      setItems: await this.setItemsOf(product, variantIds, visible, tiers),
      tiers: tiers.get(product.id) ?? [],
      template: templateForGroup(product.group, productTemplates),
    };
  }

  /** The whole evidence `sady-a-komplety` in one request. */
  private sets(): Promise<Sets> {
    return this.cache.get("sets", PHOTOS_AND_SETS, async () => {
      const rows = await this.flexibee.list("sady-a-komplety", {
        detail: "custom:id,cenik,cenikSada,mnozMj",
        limit: "0",
      });
      const components = new Map<string, string[]>();
      const moqs = new Map<string, number>();
      for (const row of rows) {
        const parent = idFromRef(row["cenikSada@ref"]);
        const component = idFromRef(row["cenik@ref"]);
        if (parent && component) {
          components.set(parent, [
            ...(components.get(parent) ?? []),
            component,
          ]);
          // A variant in several sets keeps the quantity of the first one.
          if (!moqs.has(component)) {
            moqs.set(
              component,
              Math.max(1, Math.round(Number(row.mnozMj) || 1)),
            );
          }
        }
      }
      return { rows, components, moqs };
    });
  }

  /**
   * A read error gives no sets (no product is then a set, which only affects
   * the label of the card button and the variants on the detail page).
   */
  private async setsOrNone(): Promise<Sets> {
    try {
      return await this.sets();
    } catch {
      return { rows: [], components: new Map(), moqs: new Map() };
    }
  }

  /** The items of a set, or for a variant just the variant itself; empty for any other product. */
  private async setItemsOf(
    product: Product,
    variantIds: Set<string>,
    visible: Product[],
    tiers: Map<string, PriceTier[]>,
  ): Promise<SetItem[]> {
    const own = await this.setItemsFor(product.id, visible, tiers);
    if (own.length > 0 || !variantIds.has(product.id)) {
      return own;
    }
    return this.variantItemFor(product, tiers);
  }

  /**
   * The detail of a variant (e.g. "Prodloužená 140×220 + 70×90 cm") offers the
   * variant itself the way the set offers its items: one row with the minimum
   * order quantity, price, quantity tiers and stock.
   */
  private async variantItemFor(
    product: Product,
    tiers: Map<string, PriceTier[]>,
  ): Promise<SetItem[]> {
    const moq = (await this.setsOrNone()).moqs.get(product.id) ?? 1;
    return toSetItems([{ "cenik@ref": product.id, mnozMj: moq }], (id) =>
      id === product.id
        ? {
            name: product.name,
            unit: product.unit,
            stock: product.stock,
            unitPrice: product.unitPrice,
            tiers: tiers.get(product.id) ?? [],
          }
        : undefined,
    );
  }

  /** Ids of the visible products that are a variant (component) of a set whose product is visible too. */
  private async variantIds(visible: Product[]): Promise<Set<string>> {
    const visibleIds = new Set(visible.map((product) => product.id));
    const ids = new Set<string>();
    for (const [parent, components] of (await this.setsOrNone()).components) {
      if (!visibleIds.has(parent)) {
        continue;
      }
      for (const id of components) {
        if (visibleIds.has(id)) {
          ids.add(id);
        }
      }
    }
    return ids;
  }

  /**
   * The given visible products that are sets with at least one visible
   * component, with the lowest base price of those components (null when none
   * has a price). A product that is not in the map is not a set.
   */
  private async productsWithVariants(
    visible: Product[],
  ): Promise<Map<string, number | null>> {
    const byId = new Map(visible.map((product) => [product.id, product]));
    const result = new Map<string, number | null>();
    for (const [parent, components] of (await this.setsOrNone()).components) {
      if (!byId.has(parent)) {
        continue;
      }
      const prices = components
        .map((id) => byId.get(id))
        .filter((product): product is Product => product !== undefined)
        .map((product) => product.unitPrice)
        .filter((price) => price > 0);
      if (components.some((id) => byId.has(id))) {
        result.set(parent, prices.length > 0 ? Math.min(...prices) : null);
      }
    }
    return result;
  }

  /**
   * Label dictionary (číselník štítků). Name, description and the SVG icon
   * (from the label note) come from the same record. Cached like the other lists.
   */
  private labelDefinitions(): Promise<Map<string, LabelDefinition>> {
    return this.cache.get("labels", CODE_LISTS, async () =>
      toLabelDefinitions(
        await this.flexibee.list(LABEL_ENTITY, {
          detail: LABEL_DETAIL,
          limit: "0",
        }),
      ),
    );
  }

  /**
   * Items of a set (`sady-a-komplety`). Only items that the admin rules show
   * are returned, so a hidden product never leaks through a set. Name, unit,
   * price and stock come from the same visible list as the product list (the
   * selected warehouse, otherwise total stock). A read error gives [].
   */
  private async setItemsFor(
    productId: string,
    visible: Product[],
    tiers: Map<string, PriceTier[]>,
  ): Promise<SetItem[]> {
    const rows = (await this.setsOrNone()).rows.filter(
      (row) => idFromRef(row["cenikSada@ref"]) === productId,
    );
    const byId = new Map(visible.map((product) => [product.id, product]));
    return toSetItems(rows, (id) => {
      const product = byId.get(id);
      return product
        ? {
            name: product.name,
            unit: product.unit,
            stock: product.stock,
            unitPrice: product.unitPrice,
            tiers: tiers.get(id) ?? [],
          }
        : undefined;
    });
  }

  /**
   * Breadcrumb categories for a product from the Flexibee price list tree. A
   * tree that cannot be read must not break the detail page, so errors give [].
   */
  private async categoryPathFor(productId: string): Promise<string[]> {
    try {
      const tree = await this.priceListTree();
      return categoryPath(productId, tree.nodes, tree.assignments);
    } catch {
      return [];
    }
  }

  /**
   * Categories of a product from the same tree; the variant of a set also has
   * those of the set. When the tree cannot be read, products have no category,
   * unless the caller needs it (`required`): then the error is passed on.
   */
  private async categoriesOf(required: boolean): Promise<CategoriesOf> {
    let tree: PriceListTree;
    try {
      tree = await this.priceListTree();
    } catch (error) {
      if (required) {
        throw error;
      }
      return () => [];
    }
    const setsOfVariant = new Map<string, string[]>();
    for (const [parent, components] of (await this.setsOrNone()).components) {
      for (const id of components) {
        setsOfVariant.set(id, [...(setsOfVariant.get(id) ?? []), parent]);
      }
    }
    return (product) => {
      const categories = [product.id, ...(setsOfVariant.get(product.id) ?? [])]
        .flatMap((id) => productCategories(id, tree.nodes, tree.assignments))
        .map((category) => [category.key, category] as const);
      return [...new Map(categories).values()];
    };
  }

  /** Addresses taken by the main categories; none when the tree cannot be read. */
  private async mainCategoryKeys(): Promise<Set<string>> {
    try {
      return topCategoryKeys((await this.priceListTree()).nodes);
    } catch {
      return new Set();
    }
  }

  private priceListTree(): Promise<PriceListTree> {
    return this.cache.get("tree", CODE_LISTS, async () => {
      const [nodeRows, assignmentRows] = await Promise.all([
        this.flexibee.list(FLEXIBEE_TREE.nodes, {
          detail: TREE_NODE_DETAIL,
          limit: "0",
        }),
        this.flexibee.list(FLEXIBEE_TREE.assignments, {
          detail: TREE_ASSIGNMENT_DETAIL,
          limit: "0",
        }),
      ]);
      return {
        nodes: toTreeNodes(nodeRows),
        assignments: toAssignments(assignmentRows),
      };
    });
  }

  /** Goods groups of the whole price list, most products first (admin template settings). */
  async groups(): Promise<GroupOption[]> {
    const counts = new Map<string, number>();
    for (const product of await this.allProducts(null)) {
      if (product.group !== null) {
        counts.set(product.group, (counts.get(product.group) ?? 0) + 1);
      }
    }

    return [...counts.entries()]
      .map(([code, count]) => ({ code, count }))
      .sort((a, b) => b.count - a.count || a.code.localeCompare(b.code));
  }

  /** Counts and examples for the admin overview, from the same visible set. */
  async summary(): Promise<ProductsSummary> {
    const { warehouseId, rules } = await this.settings.get();
    const visible = await this.visibleProducts(warehouseId, rules);

    const lowStock = visible
      .filter(
        (product) => product.stock > 0 && product.stock <= LOW_STOCK_THRESHOLD,
      )
      .sort((a, b) => a.stock - b.stock);
    const outOfStock = visible.filter((product) => product.stock <= 0).length;

    const byGroup = new Map<string, number>();
    for (const product of visible) {
      const group = product.group ?? "Bez skupiny";
      byGroup.set(group, (byGroup.get(group) ?? 0) + 1);
    }
    const groups = [...byGroup.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([name, count]) => ({
        name,
        count,
        share: visible.length === 0 ? 0 : count / visible.length,
      }));

    return {
      warehouseId,
      ruleCount: rules.length,
      total: visible.length,
      lowStock: lowStock.length,
      outOfStock,
      criticalItems: lowStock.slice(0, 5).map((product) => ({
        id: product.id,
        sku: product.sku,
        name: product.name,
        stock: product.stock,
      })),
      groups,
    };
  }

  /**
   * Admin product list: every product of the selected source (warehouse or
   * global), not only the visible ones. Each row says whether the web shows it.
   * Counts and KPIs always cover the whole source; filters only narrow `items`.
   */
  async adminList(
    options: ListAdminProductsOptions = {},
  ): Promise<AdminProductPage> {
    const limit = clamp(
      options.limit ?? ADMIN_DEFAULT_PAGE_SIZE,
      1,
      MAX_PAGE_SIZE,
    );
    const start = Math.max(0, options.start ?? 0);
    const filter = options.filter ?? "all";
    const { warehouseId, rules } = await this.settings.get();

    const products = await this.allProducts(warehouseId);
    const annotated: AdminProduct[] = products
      .map((product) => ({
        ...product,
        visibleForWeb: isVisibleOnWeb(product, rules),
      }))
      .sort((a, b) => Number(a.id) - Number(b.id));

    const counts: Record<AdminProductFilter, number> = {
      all: annotated.length,
      low: annotated.filter(isLowStock).length,
      out: annotated.filter((product) => product.stockStatus === "out_of_stock")
        .length,
      hidden: annotated.filter((product) => !product.visibleForWeb).length,
    };

    const query = options.q?.trim().toLocaleLowerCase("cs-CZ") ?? "";
    const matching = annotated.filter(
      (product) =>
        matchesFilter(product, filter) &&
        (options.group === undefined || product.group === options.group) &&
        (query === "" ||
          product.name.toLocaleLowerCase("cs-CZ").includes(query) ||
          product.sku.toLocaleLowerCase("cs-CZ").includes(query)),
    );

    return {
      items: matching.slice(start, start + limit),
      total: matching.length,
      limit,
      start,
      counts,
      kpis: {
        totalSku: annotated.length,
        hiddenForWeb: counts.hidden,
        lowStock: counts.low,
        outOfStock: counts.out,
        stockValue: annotated.reduce(
          (sum, product) => sum + product.stock * product.unitPrice,
          0,
        ),
      },
    };
  }

  /** The whole price list in one request, the source of every product view. */
  private priceList(options: ReadOptions = {}): Promise<PriceList> {
    return this.cache.get(
      "price-list",
      PRICES_AND_STOCK,
      async () => {
        const rows = await this.flexibee.list(PRODUCTS_ENTITY, {
          detail: PRICE_LIST_DETAIL,
          limit: "0",
        });
        return {
          products: rows.map(mapFlexibeeProduct),
          tiers: new Map(
            rows.map((row) => [String(row.id ?? ""), toPriceTiers(row)]),
          ),
        };
      },
      options,
    );
  }

  /**
   * Every product of the warehouse (only those with a stock card, with its
   * stock) or of the price list (with the total quantity on hand).
   */
  private async allProducts(
    warehouseId: string | null,
    options: ReadOptions = {},
  ): Promise<Product[]> {
    const { products } = await this.priceList(options);
    if (!warehouseId) {
      return this.withImages(products);
    }

    const stockByProduct = await this.warehouseStock(warehouseId, options);
    return this.withImages(
      products.flatMap((product) => {
        const entry = stockByProduct.get(product.id);
        return entry
          ? [
              {
                ...product,
                stock: entry.quantity,
                stockStatus: toStockStatus(entry.quantity),
                minStock: entry.minQuantity,
              },
            ]
          : [];
      }),
    );
  }

  /**
   * Products that pass the admin rules, sorted by id. The URL slug is unique
   * over the whole price list, so a product keeps the same slug whichever
   * warehouse or filter is selected.
   */
  private async visibleProducts(
    warehouseId: string | null,
    rules: ProductRule[],
    options: ReadOptions = {},
  ): Promise<Product[]> {
    const products = await this.allProducts(warehouseId, options);
    const slugs = uniqueSlugs(
      (await this.priceList(options)).products,
      await this.mainCategoryKeys(),
    );

    return products
      .filter((product) => isVisibleOnWeb(product, rules))
      .sort((a, b) => Number(a.id) - Number(b.id))
      .map((product) => ({
        ...product,
        slug: slugs.get(product.id) ?? product.slug,
      }));
  }

  /** Adds the photo URL from the product attachments. */
  private async withImages(products: Product[]): Promise<Product[]> {
    const images = await this.productImages();
    return products.map((product) => {
      const imageUrls = images.get(product.id) ?? [];
      return { ...product, imageUrl: imageUrls[0] ?? null, imageUrls };
    });
  }

  /**
   * Product id -> photo URLs, from all attachments. Our own file names are
   * looked up more often than the attachments are read, because a new name
   * may take a moment to be known.
   */
  private productImages(): Promise<Map<string, string[]>> {
    return this.cache.get("image-urls", PRICES_AND_STOCK, async () => {
      const attached = await this.cache.get(
        "attachments",
        PHOTOS_AND_SETS,
        async () =>
          toImagesByProductId(
            await this.flexibee.list(FLEXIBEE_ATTACHMENT.entity, {
              detail: FLEXIBEE_ATTACHMENT_DETAIL,
              limit: "0",
            }),
          ),
      );
      return this.withLocalUrls(attached);
    });
  }

  /** Google Drive photos under our own domain: `/images/<file name>`. */
  private async withLocalUrls(
    images: Map<string, string[]>,
  ): Promise<Map<string, string[]>> {
    if (!this.imageNames) {
      return images;
    }
    const local = await this.imageNames.localUrls([...images.values()].flat());
    return new Map(
      [...images].map(([id, urls]) => [
        id,
        urls.map((url) => local.get(url) ?? url),
      ]),
    );
  }

  /** Product id -> quantity on hand in one warehouse. */
  private warehouseStock(
    warehouseId: string,
    options: ReadOptions,
  ): Promise<Map<string, StockEntry>> {
    return this.cache.get(
      `stock:${warehouseId}`,
      PRICES_AND_STOCK,
      async () => toStockEntries(await this.stockCards(warehouseId)),
      options,
    );
  }

  /**
   * Stock cards of the current accounting period. A new year has no cards
   * until Flexibee carries the stock over, so until then the previous period
   * is still the stock on hand.
   */
  private async stockCards(warehouseId: string): Promise<StockCardRow[]> {
    const periods = startedPeriodIds(
      await this.flexibee.list(FLEXIBEE_PERIOD.entity, {
        detail: PERIOD_DETAIL,
        limit: "0",
      }),
      todayInPrague(),
    );
    if (periods.length === 0) {
      throw new BadGatewayException("Flexibee has no accounting period");
    }

    for (const periodId of periods.slice(0, 2)) {
      const cards = await this.flexibee.list(
        stockCardsPath(warehouseId, periodId),
        { detail: STOCK_CARD_DETAIL, limit: "0" },
      );
      if (cards.length > 0) {
        return cards;
      }
    }
    return [];
  }
}

/** Size and gramáž labels are shown in the specs, so they are not repeated as tags. */
const isDisplayLabel = (label: string): boolean =>
  !GSM_LABEL.test(label) && !WIDTH_LABEL.test(label);

/** Today as `YYYY-MM-DD`; the server may run in UTC. */
const todayInPrague = (): string =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Prague" }).format(
    new Date(),
  );

const clamp = (value: number, min: number, max: number): number =>
  Math.min(Math.max(value, min), max);

export type AdminProductFilter = "all" | "low" | "out" | "hidden";

export const ADMIN_PRODUCT_FILTERS: readonly AdminProductFilter[] = [
  "all",
  "low",
  "out",
  "hidden",
];

export type AdminProduct = Product & {
  /** Whether this product shows on the web: exported to the e-shop in Flexibee and not hidden by the admin rules. */
  visibleForWeb: boolean;
};

export type ListAdminProductsOptions = {
  q?: string;
  filter?: AdminProductFilter;
  group?: string;
  limit?: number;
  start?: number;
};

export type AdminProductPage = {
  items: AdminProduct[];
  /** Products matching the filters, before paging. */
  total: number;
  limit: number;
  start: number;
  counts: Record<AdminProductFilter, number>;
  kpis: {
    totalSku: number;
    hiddenForWeb: number;
    lowStock: number;
    outOfStock: number;
    /** Quantity times base price, summed over the source. Assumes `cenaZakl` is without VAT. */
    stockValue: number;
  };
};

const isLowStock = (product: Product): boolean =>
  product.stockStatus === "low_stock";

const matchesFilter = (
  product: AdminProduct,
  filter: AdminProductFilter,
): boolean => {
  switch (filter) {
    case "low":
      return isLowStock(product);
    case "out":
      return product.stockStatus === "out_of_stock";
    case "hidden":
      return !product.visibleForWeb;
    default:
      return true;
  }
};
