import { Module } from "@nestjs/common";
import { AdminModule } from "./admin/admin.module";
import { AppController } from "./app.controller";
import { AppService } from "./app.service";
import { CustomersModule } from "./customers/customers.module";
import { CartModule } from "./cart/cart.module";
import { DatabaseModule } from "./database/database.module";
import { TrafficModule } from "./traffic/traffic.module";
import { InquiriesModule } from "./inquiries/inquiries.module";
import { OrdersModule } from "./orders/orders.module";
import { ProductsModule } from "./products/products.module";

@Module({
  imports: [
    DatabaseModule,
    TrafficModule,
    ProductsModule,
    InquiriesModule,
    CustomersModule,
    CartModule,
    OrdersModule,
    AdminModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
