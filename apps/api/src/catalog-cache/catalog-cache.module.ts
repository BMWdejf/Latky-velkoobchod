import { Global, Module } from "@nestjs/common";
import { CatalogCache } from "./catalog-cache";

/** Global: every module creates its own `ProductsService`, the data is shared. */
@Global()
@Module({
  providers: [CatalogCache],
  exports: [CatalogCache],
})
export class CatalogCacheModule {}
