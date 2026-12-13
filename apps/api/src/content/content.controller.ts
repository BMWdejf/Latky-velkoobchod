import { Body, Controller, Get, Put, UseGuards } from "@nestjs/common";
import { AdminGuard } from "../admin/admin.guard";
import { ContentService } from "./content.service";
import { parseContentPatch, type SiteContent } from "./site-content";

/** Texts of the web: reading is public, saving is for the admin. */
@Controller()
export class ContentController {
  constructor(private readonly content: ContentService) {}

  @Get("content")
  get(): Promise<SiteContent> {
    return this.content.get();
  }

  @Put("admin/content")
  @UseGuards(AdminGuard)
  update(@Body() body: unknown): Promise<SiteContent> {
    return this.content.update(parseContentPatch(body));
  }
}
