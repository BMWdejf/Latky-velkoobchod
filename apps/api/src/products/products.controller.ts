import {
  Controller,
  DefaultValuePipe,
  Get,
  NotFoundException,
  Param,
  ParseIntPipe,
  Query,
  Req,
} from "@nestjs/common";
import type { Request } from "express";
import { parseSearchQuery, type SearchParams } from "./product-search";
import { SLUG_PATTERN } from "./product-slug";
import {
  DEFAULT_PAGE_SIZE,
  type ProductDetail,
  type ProductPage,
  ProductsService,
  type PublicProduct,
  type PublicSearchResult,
} from "./products.service";
import {
  type ForViewer,
  facetsForViewer,
  productForViewer,
  queryForViewer,
  type SetItemForViewer,
  setItemForViewer,
  type ViewerTier,
  viewerTier,
} from "./viewer";

export type ViewerProductPage = Omit<ProductPage, "items"> & {
  items: Array<ForViewer<PublicProduct>>;
};

export type ViewerSearchResult = Omit<
  PublicSearchResult,
  "items" | "facets"
> & {
  items: Array<ForViewer<PublicProduct>>;
  facets: PublicSearchResult["facets"];
};

export type ViewerProductDetail = Omit<ForViewer<ProductDetail>, "setItems"> & {
  setItems: SetItemForViewer[];
  /** What the viewer may do: `approved` can order. */
  viewer: ViewerTier;
};

@Controller("products")
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Get()
  async list(
    @Query("limit", new DefaultValuePipe(DEFAULT_PAGE_SIZE), ParseIntPipe)
    limit: number,
    @Query("start", new DefaultValuePipe(0), ParseIntPipe) start: number,
    @Req() request: Request,
  ): Promise<ViewerProductPage> {
    const tier = viewerTier(request);
    const page = await this.productsService.list({ limit, start });
    return {
      ...page,
      items: page.items.map((item) => productForViewer(item, tier)),
    };
  }

  /** Public search. Parameters are lenient: unknown values are ignored. */
  @Get("search")
  async search(
    @Query() params: SearchParams,
    @Req() request: Request,
  ): Promise<ViewerSearchResult> {
    const tier = viewerTier(request);
    const result = await this.productsService.search(
      queryForViewer(parseSearchQuery(params), tier),
    );
    return {
      ...result,
      items: result.items.map((item) => productForViewer(item, tier)),
      facets: facetsForViewer(result.facets, tier),
    };
  }

  /** Product detail by slug. Hidden or unknown products return 404. */
  @Get(":slug")
  async detail(
    @Param("slug") slug: string,
    @Req() request: Request,
  ): Promise<ViewerProductDetail> {
    if (!SLUG_PATTERN.test(slug)) {
      throw new NotFoundException();
    }
    const product = await this.productsService.detail(slug);
    if (!product) {
      throw new NotFoundException();
    }
    const tier = viewerTier(request);
    return {
      ...productForViewer(product, tier),
      setItems: product.setItems.map((item) => setItemForViewer(item, tier)),
      viewer: tier,
    };
  }
}
