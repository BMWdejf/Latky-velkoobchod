import { Module } from "@nestjs/common";
import { SettingsService } from "../settings/settings.service";
import { FooterController } from "./footer.controller";

@Module({
  controllers: [FooterController],
  providers: [SettingsService],
})
export class FooterModule {}
