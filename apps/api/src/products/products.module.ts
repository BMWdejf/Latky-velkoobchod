import { Module } from "@nestjs/common";
import { FlexibeeClient } from "../flexibee/flexibee.client";
import { SettingsService } from "../settings/settings.service";
import { CatalogWarmup } from "./catalog-warmup";
import { ProductsController } from "./products.controller";
import { SearchLogService } from "./search-log.service";
import { ProductsService } from "./products.service";

@Module({
  controllers: [ProductsController],
  providers: [
    ProductsService,
    CatalogWarmup,
    SearchLogService,
    FlexibeeClient,
    SettingsService,
  ],
})
export class ProductsModule {}
