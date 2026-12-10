import { Controller, Get } from "@nestjs/common";
import { SettingsService } from "../settings/settings.service";
import type { FooterSettings } from "./footer-settings";

@Controller("footer")
export class FooterController {
  constructor(private readonly settings: SettingsService) {}

  /** Texts of the shop footer, public. Nothing else of the settings leaves here. */
  @Get()
  async get(): Promise<FooterSettings> {
    return (await this.settings.get()).footer;
  }
}
