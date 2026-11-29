import { Module } from "@nestjs/common";
import { FlexibeeClient } from "../flexibee/flexibee.client";
import { ProductsService } from "../products/products.service";
import { SettingsService } from "../settings/settings.service";
import { InquiriesController } from "./inquiries.controller";
import { InquiriesService } from "./inquiries.service";

@Module({
  controllers: [InquiriesController],
  providers: [
    InquiriesService,
    ProductsService,
    FlexibeeClient,
    SettingsService,
  ],
})
export class InquiriesModule {}
