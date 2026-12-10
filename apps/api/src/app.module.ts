import { Module } from "@nestjs/common";
import { AdminModule } from "./admin/admin.module";
import { AppController } from "./app.controller";
import { AppService } from "./app.service";
import { CartModule } from "./cart/cart.module";
import { CustomersModule } from "./customers/customers.module";
import { DatabaseModule } from "./database/database.module";
import { FooterModule } from "./footer/footer.module";
import { ImagesModule } from "./images/images.module";
import { InquiriesModule } from "./inquiries/inquiries.module";
import { OrdersModule } from "./orders/orders.module";
import { ProductsModule } from "./products/products.module";
import { TrafficModule } from "./traffic/traffic.module";

@Module({
  imports: [
    DatabaseModule,
    TrafficModule,
    ImagesModule,
    ProductsModule,
    InquiriesModule,
    FooterModule,
    CustomersModule,
    CartModule,
    OrdersModule,
    AdminModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
