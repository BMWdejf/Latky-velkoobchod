import { Module } from "@nestjs/common";
import { CustomersService } from "../customers/customers.service";
import { FlexibeeClient } from "../flexibee/flexibee.client";
import { ProductsService } from "../products/products.service";
import { SettingsService } from "../settings/settings.service";
import { CartController } from "./cart.controller";
import { CartService } from "./cart.service";

@Module({
  controllers: [CartController],
  providers: [
    CartService,
    CustomersService,
    ProductsService,
    FlexibeeClient,
    SettingsService,
  ],
})
export class CartModule {}
