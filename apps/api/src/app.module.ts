import { Module } from "@nestjs/common";
import { AdminModule } from "./admin/admin.module";
import { AppController } from "./app.controller";
import { AppService } from "./app.service";
import { CartModule } from "./cart/cart.module";
import { CatalogCacheModule } from "./catalog-cache/catalog-cache.module";
import { ContentModule } from "./content/content.module";
import { CustomersModule } from "./customers/customers.module";
import { DatabaseModule } from "./database/database.module";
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
    CatalogCacheModule,
    ProductsModule,
    InquiriesModule,
    CustomersModule,
    CartModule,
    ContentModule,
    OrdersModule,
    AdminModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
