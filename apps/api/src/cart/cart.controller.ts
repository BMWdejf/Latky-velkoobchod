import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  NotFoundException,
  Param,
  Post,
  Put,
  Query,
  UseGuards,
} from "@nestjs/common";
import { AdminGuard } from "../admin/admin.guard";
import { CustomersService } from "../customers/customers.service";
import { ProductsService } from "../products/products.service";
import { CartService } from "./cart.service";
import { CART_MAX_QUANTITY, type CartView } from "./cart-pricing";

const ID = /^\d{1,18}$/;

const integer = (value: unknown, name: string): number => {
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > CART_MAX_QUANTITY
  ) {
    throw new BadRequestException(
      `${name} must be a whole number from 1 to ${CART_MAX_QUANTITY}`,
    );
  }
  return value;
};

const productId = (value: unknown): string => {
  if (typeof value !== "string" || !ID.test(value)) {
    throw new BadRequestException("productId is not valid");
  }
  return value;
};

/**
 * The cart of an approved customer. Called by our own web server only
 * (`x-admin-token`); the customer id in the path is the one the web server
 * found for the signed-in account. Prices are never taken from the caller.
 */
@Controller("customers/:customerId/cart")
@UseGuards(AdminGuard)
export class CartController {
  constructor(
    private readonly cart: CartService,
    private readonly customers: CustomersService,
    private readonly products: ProductsService,
  ) {}

  private async approved(customerId: string) {
    if (!ID.test(customerId)) {
      throw new NotFoundException();
    }
    const customer = await this.customers.findApproved(customerId);
    if (!customer) {
      throw new ForbiddenException("Only an approved customer has a cart");
    }
    return customer;
  }

  @Get()
  async view(
    @Param("customerId") customerId: string,
    @Query("shipping") shipping?: string,
    @Query("payment") payment?: string,
  ): Promise<CartView> {
    return this.cart.view(customerId, await this.approved(customerId), {
      shipping:
        typeof shipping === "string" ? shipping.slice(0, 40) : undefined,
      payment: typeof payment === "string" ? payment.slice(0, 40) : undefined,
    });
  }

  /** Number of lines, for the badge in the header. */
  @Get("count")
  async count(
    @Param("customerId") customerId: string,
  ): Promise<{ count: number }> {
    await this.approved(customerId);
    return { count: await this.cart.count(customerId) };
  }

  /** Adds to the quantity in the cart. `step` is one click of the stepper (MOQ, roll, pack). */
  @Post("items")
  async add(
    @Param("customerId") customerId: string,
    @Body() body: unknown,
  ): Promise<{ ok: true }> {
    await this.approved(customerId);
    const source = (typeof body === "object" && body !== null ? body : {}) as {
      productId?: unknown;
      quantity?: unknown;
      step?: unknown;
    };
    const id = productId(source.productId);
    const quantity = integer(source.quantity, "quantity");
    const step = integer(source.step ?? 1, "step");

    // Only a product that shows on the web can be put in the cart.
    if (!(await this.products.cartProducts([id])).has(id)) {
      throw new NotFoundException("The product is not offered");
    }
    await this.cart.add(customerId, id, quantity, step);
    return { ok: true };
  }

  @Put("items/:productId")
  async setQuantity(
    @Param("customerId") customerId: string,
    @Param("productId") id: string,
    @Body() body: unknown,
  ): Promise<{ ok: true }> {
    await this.approved(customerId);
    const quantity = integer(
      (body as { quantity?: unknown } | null)?.quantity,
      "quantity",
    );
    await this.cart.setQuantity(customerId, productId(id), quantity);
    return { ok: true };
  }

  @Delete("items/:productId")
  async remove(
    @Param("customerId") customerId: string,
    @Param("productId") id: string,
  ): Promise<{ ok: true }> {
    await this.approved(customerId);
    await this.cart.remove(customerId, productId(id));
    return { ok: true };
  }

  @Delete()
  async clear(@Param("customerId") customerId: string): Promise<{ ok: true }> {
    await this.approved(customerId);
    await this.cart.clear(customerId);
    return { ok: true };
  }
}
