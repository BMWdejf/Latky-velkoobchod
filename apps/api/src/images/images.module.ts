import { Global, Module } from "@nestjs/common";
import { ImageNamesService } from "./image-names.service";
import { ImagesController } from "./images.controller";

/** Global: every module that creates a `ProductsService` shares one name registry. */
@Global()
@Module({
  controllers: [ImagesController],
  providers: [ImageNamesService],
  exports: [ImageNamesService],
})
export class ImagesModule {}
