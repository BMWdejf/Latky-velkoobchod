import {
  Controller,
  DefaultValuePipe,
  Get,
  NotFoundException,
  Param,
  ParseIntPipe,
  Query,
} from "@nestjs/common";
import { parseSearchQuery, type SearchParams } from "./product-search";
import {
  DEFAULT_PAGE_SIZE,
  type ProductDetail,
  type ProductPage,
  ProductsService,
  type PublicSearchResult,
} from "./products.service";

@Controller("products")
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Get()
  list(
    @Query("limit", new DefaultValuePipe(DEFAULT_PAGE_SIZE), ParseIntPipe)
    limit: number,
    @Query("start", new DefaultValuePipe(0), ParseIntPipe) start: number,
  ): Promise<ProductPage> {
    return this.productsService.list({ limit, start });
  }

  /** Public search. Parameters are lenient: unknown values are ignored. */
  @Get("search")
  search(@Query() params: SearchParams): Promise<PublicSearchResult> {
    return this.productsService.search(parseSearchQuery(params));
  }

  /** Product detail. Hidden or unknown products return 404. */
  @Get(":id")
  async detail(@Param("id") id: string): Promise<ProductDetail> {
    if (!/^\d{1,18}$/.test(id)) {
      throw new NotFoundException();
    }
    const product = await this.productsService.detail(id);
    if (!product) {
      throw new NotFoundException();
    }
    return product;
  }
}
