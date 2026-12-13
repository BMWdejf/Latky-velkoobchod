import { Module } from "@nestjs/common";
import { AdminGuard } from "../admin/admin.guard";
import { ConsentController } from "./consent.controller";
import { ConsentService } from "./consent.service";
import { ContentController } from "./content.controller";
import { ContentService } from "./content.service";

@Module({
  controllers: [ConsentController, ContentController],
  providers: [AdminGuard, ConsentService, ContentService],
})
export class ContentModule {}
