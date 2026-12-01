import { Module } from "@nestjs/common";
import { FlexibeeFormsService } from "../checkout/flexibee-forms.service";
import { FlexibeeClient } from "../flexibee/flexibee.client";
import { InquiriesService } from "../inquiries/inquiries.service";
import { ProductsService } from "../products/products.service";
import { SearchLogService } from "../products/search-log.service";
import { SettingsService } from "../settings/settings.service";
import { WarehousesService } from "../warehouses/warehouses.service";
import { AdminController } from "./admin.controller";
import { AdminGuard } from "./admin.guard";

@Module({
  controllers: [AdminController],
  providers: [
    AdminGuard,
    FlexibeeClient,
    FlexibeeFormsService,
    SettingsService,
    WarehousesService,
    ProductsService,
    InquiriesService,
    SearchLogService,
  ],
})
export class AdminModule {}
