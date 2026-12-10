import { Injectable, Optional } from "@nestjs/common";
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
  TREE_ASSIGNMENT_DETAIL,
  TREE_NODE_DETAIL,
  type TreeNode,
  toAssignments,
  toTreeNodes,
} from "./product-tree";
import {
  type StockEntry,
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

/** Stock cards and the visible product list are cached this long. */
export const CACHE_TTL_MS = 60_000;

/** Product ids per Flexibee filter request, to keep URLs short. */
const ID_CHUNK_SIZE = 50;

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

type Cached<T> = { expiresAt: number; value: T };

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
  private readonly stockCache = new Map<
    string,
    Cached<Map<string, StockEntry>>
  >();
  private readonly imageCache = new Map<
    string,
    Cached<Map<string, string[]>>
  >();
  private readonly listCache = new Map<string, Cached<Product[]>>();
  private readonly treeCache = new Map<string, Cached<PriceListTree>>();
  private readonly setCache = new Map<string, Cached<Map<string, string[]>>>();
  /** Minimum order quantity of each variant (`mnozMj` of its set row), cached with the sets. */
  private readonly moqCache = new Map<string, Cached<Map<string, number>>>();
  private readonly labelCache = new Map<
    string,
    Cached<Map<string, LabelDefinition>>
  >();

  constructor(
    private readonly flexibee: FlexibeeClient,
    private readonly settings: SettingsService,
    /** Absent in unit tests: photos then keep their Google URLs. */
    @Optional() private readonly imageNames?: ImageNamesService,
  ) {}

  async list(options: ListProductsOptions = {}): Promise<ProductPage> {
    const limit = clamp(options.limit ?? DEFAULT_PAGE_SIZE, 1, MAX_PAGE_SIZE);
    const start = Math.max(0, options.start ?? 0);
    const { warehouseId, rules } = await this.settings.get();

    const allVisible = await this.withSlugs(
      await this.visibleProducts(warehouseId, rules),
    );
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
  async cartProducts(ids: string[]): Promise<Map<string, CartProduct>> {
    const wanted = new Set(ids);
    if (wanted.size === 0) {
      return new Map();
    }
    const { warehouseId, rules } = await this.settings.get();
    const found = (
      await this.withSlugs(await this.visibleProducts(warehouseId, rules))
    ).filter((product) => wanted.has(product.id));
    const tiers = await this.priceTiers(found.map((product) => product.id));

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
    const visible = await this.withSlugs(
      await this.visibleProducts(warehouseId, rules),
    );
    const variantIds = await this.variantIds(visible);
    const variantProducts = visible.filter((product) =>
      variantIds.has(product.id),
    );
    const mainProducts = visible.filter(
      (product) => !variantIds.has(product.id),
    );

    const found = searchProducts(
      query.size.length > 0 ? variantProducts : mainProducts,
      query,
    );
    // The sizes on offer are those of the variants that pass the other filters.
    const sizes = searchProducts(variantProducts, {
      ...query,
      size: [],
      limit: 1,
      start: 0,
    }).facets.size;
    const result = { ...found, facets: { ...found.facets, size: sizes } };
    const variants = await this.productsWithVariants(visible);

    return {
      ...result,
      items: result.items.map((product) =>
        toPublic(product, rules, variants.get(product.id)),
      ),
    };
  }

  /**
   * One visible product for the detail page, found by slug, or null when it is
   * missing or hidden by the admin rules.
   */
  async detail(slug: string): Promise<ProductDetail | null> {
    const { warehouseId, rules, productTemplates, inquiry } =
      await this.settings.get();
    const visible = await this.withSlugs(
      await this.visibleProducts(warehouseId, rules),
    );
    const product = visible.find((item) => item.slug === slug);

    if (!product) {
      return null;
    }
    const variants = await this.productsWithVariants(visible);
    const variantIds = await this.variantIds(visible);
    const definitions = await this.labelDefinitions();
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
      setItems: await this.setItemsOf(product, variantIds, warehouseId, rules),
      tiers: await this.tiersOf(product.id),
      template: templateForGroup(product.group, productTemplates),
    };
  }

  /**
   * Which sets exist and what they consist of, from the whole evidence
   * `sady-a-komplety` in one request: set product id -> component ids. Cached
   * like the other lists. A read error gives an empty map (no product is
   * then a set, which only affects the label of the card button).
   */
  private async setComponents(): Promise<Map<string, string[]>> {
    const cached = readCache(this.setCache, "all");
    if (cached) {
      return cached;
    }
    const components = new Map<string, string[]>();
    const moqs = new Map<string, number>();
    try {
      const rows = await this.flexibee.list("sady-a-komplety", {
        detail: "custom:id,cenik,cenikSada,mnozMj",
        limit: "0",
      });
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
    } catch {
      return components;
    }
    writeCache(this.setCache, "all", components);
    writeCache(this.moqCache, "all", moqs);
    return components;
  }

  /** The items of a set, or for a variant just the variant itself; empty for any other product. */
  private async setItemsOf(
    product: Product,
    variantIds: Set<string>,
    warehouseId: string | null,
    rules: ProductRule[],
  ): Promise<SetItem[]> {
    const own = await this.setItemsFor(product.id, warehouseId, rules);
    if (own.length > 0 || !variantIds.has(product.id)) {
      return own;
    }
    return this.variantItemFor(product);
  }

  /**
   * The detail of a variant (e.g. "Prodloužená 140×220 + 70×90 cm") offers the
   * variant itself the way the set offers its items: one row with the minimum
   * order quantity, price, quantity tiers and stock.
   */
  private async variantItemFor(product: Product): Promise<SetItem[]> {
    await this.setComponents();
    const moq = readCache(this.moqCache, "all")?.get(product.id) ?? 1;
    const tiers = await this.priceTiers([product.id]);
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
    for (const [parent, components] of await this.setComponents()) {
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
    for (const [parent, components] of await this.setComponents()) {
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
  private async labelDefinitions(): Promise<Map<string, LabelDefinition>> {
    const cached = readCache(this.labelCache, "all");
    if (cached) {
      return cached;
    }

    const rows = await this.flexibee.list(LABEL_ENTITY, {
      detail: LABEL_DETAIL,
      limit: "0",
    });
    const definitions = toLabelDefinitions(rows);
    writeCache(this.labelCache, "all", definitions);
    return definitions;
  }

  /**
   * Items of a set (`sady-a-komplety`). Only items that the admin rules show
   * are returned, so a hidden product never leaks through a set. Name, unit,
   * price and stock come from the same visible list as the product list (the
   * selected warehouse, otherwise total stock). A read error gives [].
   */
  private async setItemsFor(
    productId: string,
    warehouseId: string | null,
    rules: ProductRule[],
  ): Promise<SetItem[]> {
    if (!/^\d{1,18}$/.test(productId)) {
      return [];
    }
    try {
      const rows = await this.flexibee.list(
        `${PRODUCTS_ENTITY}/(id=${productId})`,
        { detail: "full" },
      );
      const set = rows[0]?.["sady-a-komplety"];
      if (!Array.isArray(set) || set.length === 0) {
        return [];
      }

      const visible = new Map(
        (await this.visibleProducts(warehouseId, rules)).map((product) => [
          product.id,
          product,
        ]),
      );

      const itemIds = set
        .map((row) => idFromRef((row as Record<string, unknown>)["cenik@ref"]))
        .filter((id): id is string => id !== null && visible.has(id));
      const tiers = await this.priceTiers(itemIds);

      return toSetItems(set, (id) => {
        const product = visible.get(id);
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
    } catch {
      return [];
    }
  }

  /** Tiers of one product; a read error gives [] so the detail page still opens. */
  private async tiersOf(productId: string): Promise<PriceTier[]> {
    try {
      return (await this.priceTiers([productId])).get(productId) ?? [];
    } catch {
      return [];
    }
  }

  /** Quantity price tiers of the given price list ids, read in one request. */
  private async priceTiers(ids: string[]): Promise<Map<string, PriceTier[]>> {
    const tiers = new Map<string, PriceTier[]>();
    const safeIds = ids.filter((id) => /^\d{1,18}$/.test(id));
    if (safeIds.length === 0) {
      return tiers;
    }

    const filter = safeIds.map((id) => `id=${id}`).join(" or ");
    const rows = await this.flexibee.list(`${PRODUCTS_ENTITY}/(${filter})`, {
      detail: PRICE_TIER_DETAIL,
      limit: "0",
    });
    for (const row of rows) {
      tiers.set(String(row.id ?? ""), toPriceTiers(row));
    }
    return tiers;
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

  private async priceListTree(): Promise<PriceListTree> {
    const cached = readCache(this.treeCache, "all");
    if (cached) {
      return cached;
    }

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
    const tree = {
      nodes: toTreeNodes(nodeRows),
      assignments: toAssignments(assignmentRows),
    };
    writeCache(this.treeCache, "all", tree);
    return tree;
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

  /** Every product of the warehouse (only those with a stock card) or of the price list. */
  private async allProducts(warehouseId: string | null): Promise<Product[]> {
    const key = `all:${warehouseId ?? "global"}`;
    const cached = readCache(this.listCache, key);
    if (cached) {
      return cached;
    }

    const products = warehouseId
      ? await this.warehouseProducts(warehouseId)
      : await this.globalProducts();

    writeCache(this.listCache, key, products);
    return products;
  }

  /**
   * Products that pass the admin rules, sorted by id. The full set is built
   * first so paging stays correct, then cached for a short time.
   */
  private async visibleProducts(
    warehouseId: string | null,
    rules: ProductRule[],
  ): Promise<Product[]> {
    const key = JSON.stringify([warehouseId, rules]);
    const cached = readCache(this.listCache, key);
    if (cached) {
      return cached;
    }

    const products = warehouseId
      ? await this.warehouseProducts(warehouseId)
      : await this.globalProducts();

    const visible = products
      .filter((product) => isVisibleOnWeb(product, rules))
      .sort((a, b) => Number(a.id) - Number(b.id));

    writeCache(this.listCache, key, visible);
    return visible;
  }

  /**
   * Adds the URL slug. Uniqueness is decided over the whole price list, so a
   * product keeps the same slug whichever warehouse or filter is selected.
   */
  private async withSlugs(products: Product[]): Promise<Product[]> {
    const slugs = uniqueSlugs(await this.allProducts(null));
    return products.map((product) => ({
      ...product,
      slug: slugs.get(product.id) ?? product.slug,
    }));
  }

  /** Global stock: the total quantity on hand from the price list. */
  private async globalProducts(): Promise<Product[]> {
    const rows = await this.flexibee.list(PRODUCTS_ENTITY, {
      detail: FLEXIBEE_PRODUCT_DETAIL,
      limit: "0",
    });

    return this.withImages(rows.map(mapFlexibeeProduct));
  }

  /** Adds the photo URL from the product attachments. */
  private async withImages(products: Product[]): Promise<Product[]> {
    const images = await this.productImages();
    return products.map((product) => {
      const imageUrls = images.get(product.id) ?? [];
      return { ...product, imageUrl: imageUrls[0] ?? null, imageUrls };
    });
  }

  /** Product id -> photo URL, from all attachments, cached like the other lists. */
  private async productImages(): Promise<Map<string, string[]>> {
    const cached = readCache(this.imageCache, "all");
    if (cached) {
      return cached;
    }

    const rows = await this.flexibee.list(FLEXIBEE_ATTACHMENT.entity, {
      detail: FLEXIBEE_ATTACHMENT_DETAIL,
      limit: "0",
    });
    const images = await this.withLocalUrls(toImagesByProductId(rows));
    writeCache(this.imageCache, "all", images);

    return images;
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

  /** Only products that have a stock card in the selected warehouse. */
  private async warehouseProducts(warehouseId: string): Promise<Product[]> {
    const stockByProduct = await this.warehouseStock(warehouseId);
    const ids = [...stockByProduct.keys()];
    const rows: Record<string, unknown>[] = [];

    for (let index = 0; index < ids.length; index += ID_CHUNK_SIZE) {
      const chunk = ids.slice(index, index + ID_CHUNK_SIZE);
      const filter = chunk.map((id) => `id=${id}`).join(" or ");
      rows.push(
        ...(await this.flexibee.list(`${PRODUCTS_ENTITY}/(${filter})`, {
          detail: FLEXIBEE_PRODUCT_DETAIL,
          limit: "0",
        })),
      );
    }

    const products = rows.map(mapFlexibeeProduct).map((product) => {
      const entry = stockByProduct.get(product.id);
      const stock = entry?.quantity ?? 0;
      return {
        ...product,
        stock,
        stockStatus: toStockStatus(stock),
        minStock: entry?.minQuantity ?? null,
      };
    });

    return this.withImages(products);
  }

  /** Product id -> quantity on hand in one warehouse. */
  private async warehouseStock(
    warehouseId: string,
  ): Promise<Map<string, StockEntry>> {
    const cached = readCache(this.stockCache, warehouseId);
    if (cached) {
      return cached;
    }

    const cards = await this.flexibee.list(stockCardsPath(warehouseId), {
      detail: "full",
      limit: "0",
    });
    const entries = toStockEntries(cards);
    writeCache(this.stockCache, warehouseId, entries);

    return entries;
  }
}

/** Size and gramáž labels are shown in the specs, so they are not repeated as tags. */
const isDisplayLabel = (label: string): boolean =>
  !GSM_LABEL.test(label) && !WIDTH_LABEL.test(label);

const readCache = <T>(cache: Map<string, Cached<T>>, key: string): T | null => {
  const entry = cache.get(key);
  return entry && entry.expiresAt > Date.now() ? entry.value : null;
};

const writeCache = <T>(
  cache: Map<string, Cached<T>>,
  key: string,
  value: T,
): void => {
  cache.set(key, { expiresAt: Date.now() + CACHE_TTL_MS, value });
};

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
