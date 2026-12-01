import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  NotFoundException,
  Param,
  Post,
  UseGuards,
} from "@nestjs/common";
import { AdminGuard } from "../admin/admin.guard";
import { CustomersService } from "../customers/customers.service";
import { OrderSubmissionService } from "./order-submission.service";
import { ProductsService } from "../products/products.service";
import {
  type OrderItem,
  OrdersService,
  type StoredOrder,
} from "./orders.service";

const ID = /^\d{1,18}$/;
const NUMBER = /^VO-\d{4}-\d{4,}$/;

/** What the customer sees of an order: nothing about Flexibee. */
export type CustomerOrder = Omit<
  StoredOrder,
  "flexibeeStatus" | "flexibeeId" | "flexibeeError" | "customerId" | "items"
> & {
  /** Lines with the link and the photo of the product, when it is still offered on the web. */
  items: Array<OrderItem & { slug: string | null; imageUrl: string | null }>;
};

const forCustomer = (
  order: StoredOrder,
  products: Map<string, { slug: string; imageUrl: string | null }> = new Map(),
): CustomerOrder => {
  const {
    flexibeeStatus: _status,
    flexibeeId: _id,
    flexibeeError: _error,
    customerId: _customer,
    items,
    ...visible
  } = order;
  return {
    ...visible,
    items: items.map((item) => ({
      ...item,
      slug: products.get(item.productId)?.slug ?? null,
      imageUrl: products.get(item.productId)?.imageUrl ?? null,
    })),
  };
};

/**
 * Orders of an approved customer. Called by our own web server only
 * (`x-admin-token`); the customer id in the path is the one the web server
 * found for the signed-in account.
 */
@Controller("customers/:customerId/orders")
@UseGuards(AdminGuard)
export class OrdersController {
  constructor(
    private readonly submission: OrderSubmissionService,
    private readonly orders: OrdersService,
    private readonly customers: CustomersService,
    private readonly products: ProductsService,
  ) {}

  private async approved(customerId: string): Promise<void> {
    if (!ID.test(customerId)) {
      throw new NotFoundException();
    }
    if (!(await this.customers.findApproved(customerId))) {
      throw new ForbiddenException("Only an approved customer has orders");
    }
  }

  /** Places the order from the cart. The delivery, the payment and the note are the only input. */
  @Post()
  async place(
    @Param("customerId") customerId: string,
    @Body() body: unknown,
  ): Promise<CustomerOrder> {
    await this.approved(customerId);
    const source = (typeof body === "object" && body !== null ? body : {}) as {
      shipping?: unknown;
      payment?: unknown;
      note?: unknown;
    };
    const text = (value: unknown, max: number, name: string): string => {
      if (value === undefined || value === null) {
        return "";
      }
      if (typeof value !== "string" || value.length > max) {
        throw new BadRequestException(
          `${name} must be a text of at most ${max} characters`,
        );
      }
      return value.trim();
    };
    const order = await this.submission.submit(customerId, {
      shipping: text(source.shipping, 40, "shipping") || undefined,
      payment: text(source.payment, 40, "payment") || undefined,
      note: text(source.note, 500, "note"),
    });
    return forCustomer(order);
  }

  @Get()
  async list(
    @Param("customerId") customerId: string,
  ): Promise<{ orders: CustomerOrder[]; turnover6m: number }> {
    await this.approved(customerId);
    const { orders, turnover6m } =
      await this.orders.listForCustomer(customerId);
    return { orders: orders.map((order) => forCustomer(order)), turnover6m };
  }

  @Get(":number")
  async detail(
    @Param("customerId") customerId: string,
    @Param("number") number: string,
  ): Promise<CustomerOrder> {
    await this.approved(customerId);
    if (!NUMBER.test(number)) {
      throw new NotFoundException();
    }
    const order = await this.orders.findForCustomer(customerId, number);
    if (!order) {
      throw new NotFoundException();
    }
    // The photo and the link come from the price list as it is now; a product
    // that is gone from the web has none, the order keeps its name and price.
    const products = await this.products.cartProducts(
      order.items.map((item) => item.productId),
    );
    return forCustomer(order, products);
  }
}
