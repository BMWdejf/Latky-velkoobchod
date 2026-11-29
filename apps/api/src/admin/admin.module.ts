import { Module } from "@nestjs/common";
import { FlexibeeClient } from "../flexibee/flexibee.client";
import { InquiriesService } from "../inquiries/inquiries.service";
import { ProductsService } from "../products/products.service";
import { SettingsService } from "../settings/settings.service";
import { WarehousesService } from "../warehouses/warehouses.service";
import { AdminController } from "./admin.controller";
import { AdminGuard } from "./admin.guard";

@Module({
  controllers: [AdminController],
  providers: [
    AdminGuard,
    FlexibeeClient,
    SettingsService,
    WarehousesService,
    ProductsService,
    InquiriesService,
  ],
})
export class AdminModule {}
