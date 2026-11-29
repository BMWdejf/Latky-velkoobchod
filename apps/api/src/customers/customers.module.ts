import { Module } from "@nestjs/common";
import { FlexibeeClient } from "../flexibee/flexibee.client";
import { SettingsService } from "../settings/settings.service";
import { CustomersController } from "./customers.controller";
import { CustomersService } from "./customers.service";
import { CustomersAdminController } from "./customers-admin.controller";

@Module({
  controllers: [CustomersController, CustomersAdminController],
  providers: [CustomersService, FlexibeeClient, SettingsService],
})
export class CustomersModule {}
