import {
  Controller,
  Get,
  NotFoundException,
  Param,
  Post,
  UseGuards,
} from "@nestjs/common";
import { AdminGuard } from "../admin/admin.guard";
import { CustomersService, type StoredCustomer } from "./customers.service";

/** Registrations of new customers for the admin: list, approve, reject. */
@Controller("admin/customers")
@UseGuards(AdminGuard)
export class CustomersAdminController {
  constructor(private readonly customers: CustomersService) {}

  @Get()
  list(): Promise<StoredCustomer[]> {
    return this.customers.list();
  }

  /** Approves and links the customer to Flexibee. */
  @Post(":id/approve")
  approve(@Param("id") id: string): Promise<StoredCustomer> {
    return this.customers.approve(validId(id));
  }

  @Post(":id/reject")
  reject(@Param("id") id: string): Promise<StoredCustomer> {
    return this.customers.reject(validId(id));
  }
}

const validId = (id: string): string => {
  if (!/^\d{1,18}$/.test(id)) {
    throw new NotFoundException();
  }
  return id;
};
