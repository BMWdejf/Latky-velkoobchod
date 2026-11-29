import {
  Controller,
  Get,
  NotFoundException,
  Param,
  Post,
  UseGuards,
} from "@nestjs/common";
import { AdminGuard } from "../admin/admin.guard";
import { OrderSubmissionService } from "./order-submission.service";
import { OrdersService, type StoredOrder } from "./orders.service";

/** Orders for the admin: the list with the state of the write to Flexibee, and sending again. */
@Controller("admin/orders")
@UseGuards(AdminGuard)
export class OrdersAdminController {
  constructor(
    private readonly orders: OrdersService,
    private readonly submission: OrderSubmissionService,
  ) {}

  @Get()
  list(): Promise<StoredOrder[]> {
    return this.orders.listAll();
  }

  /** Writes an order that failed to Flexibee again. */
  @Post(":id/resend")
  async resend(@Param("id") id: string): Promise<StoredOrder> {
    if (!/^\d{1,18}$/.test(id)) {
      throw new NotFoundException();
    }
    return this.submission.resend(id);
  }
}
