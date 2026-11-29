import { Module } from "@nestjs/common";
import { CartService } from "../cart/cart.service";
import { CustomersService } from "../customers/customers.service";
import { FlexibeeClient } from "../flexibee/flexibee.client";
import { ProductsService } from "../products/products.service";
import { SettingsService } from "../settings/settings.service";
import { OrderSubmissionService } from "./order-submission.service";
import { OrdersAdminController } from "./orders-admin.controller";
import { OrdersController } from "./orders.controller";
import { OrdersService } from "./orders.service";

@Module({
  controllers: [OrdersController, OrdersAdminController],
  providers: [
    OrdersService,
    OrderSubmissionService,
    CartService,
    CustomersService,
    ProductsService,
    FlexibeeClient,
    SettingsService,
  ],
})
export class OrdersModule {}
