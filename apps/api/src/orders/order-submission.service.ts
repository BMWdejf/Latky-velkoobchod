import {
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
} from "@nestjs/common";
import { CartService } from "../cart/cart.service";
import { CustomersService } from "../customers/customers.service";
import { FlexibeeClient } from "../flexibee/flexibee.client";
import { effectiveInquiryConfig } from "../inquiries/inquiry-settings";
import { SettingsService } from "../settings/settings.service";
import { buildFlexibeeOrder } from "./flexibee-order";
import {
  buildOrderEmail,
  loadOrderEmailConfig,
  sendOrderEmail,
} from "./order-email";
import { OrdersService, type StoredOrder } from "./orders.service";

export type OrderChoice = { shipping?: string; payment?: string; note: string };

/** Placing an order: price the cart, store the order, write it to Flexibee, tell the people. */
@Injectable()
export class OrderSubmissionService {
  private readonly logger = new Logger(OrderSubmissionService.name);

  constructor(
    private readonly orders: OrdersService,
    private readonly cart: CartService,
    private readonly customers: CustomersService,
    private readonly flexibee: FlexibeeClient,
    private readonly settings: SettingsService,
  ) {}

  /**
   * The order is stored first and the cart emptied in the same transaction, so
   * it is never lost. Writing to Flexibee and the e-mails come after and may
   * fail: the order then stays with the status `failed` and the admin sends it
   * again. Prices are always those of the price list, never the caller's.
   */
  async submit(customerId: string, choice: OrderChoice): Promise<StoredOrder> {
    const customer = await this.customers.findForOrder(customerId);
    if (!customer) {
      throw new ForbiddenException("Only an approved customer can order");
    }

    const cart = await this.cart.view(
      customer.id,
      customer,
      { shipping: choice.shipping, payment: choice.payment },
      // Prices and stock of an order are never an old cached copy.
      { fresh: true },
    );
    if (cart.items.length === 0) {
      throw new ConflictException({
        code: "cart_empty",
        message: "The cart is empty",
      });
    }
    if (cart.items.some((item) => !item.available)) {
      throw new ConflictException({
        code: "unavailable_items",
        message: "The cart holds a product that is no longer offered",
      });
    }

    const shipping = cart.shippingOptions.find(
      (option) => option.code === cart.selectedShipping,
    );
    const payment = cart.paymentOptions.find(
      (option) => option.code === cart.selectedPayment,
    );

    const stored = await this.orders.create({
      customer,
      cart,
      note: choice.note,
      shipping: shipping
        ? { code: shipping.code, label: shipping.label }
        : null,
      payment: payment ? { code: payment.code, label: payment.label } : null,
    });

    const sent = await this.sendToFlexibee(stored, customer.flexibeeId);
    await this.notify(sent, cart.pieces);
    return sent;
  }

  /** Writes the order to Flexibee again after a failure. The `ext:` id keeps it from being duplicated. */
  async resend(orderId: string): Promise<StoredOrder> {
    const order = await this.orders.find(orderId);
    if (!order) {
      throw new ConflictException({
        code: "not_found",
        message: "Order not found",
      });
    }
    if (order.flexibeeStatus === "sent") {
      return order;
    }
    const customer = await this.customers.findForOrder(order.customerId);
    return this.sendToFlexibee(order, customer?.flexibeeId ?? null);
  }

  private async sendToFlexibee(
    order: StoredOrder,
    firmaId: string | null,
  ): Promise<StoredOrder> {
    try {
      if (!firmaId) {
        throw new Error("The customer is not linked to a company in Flexibee");
      }
      const { checkout, warehouseId } = await this.settings.get();
      const flexibeeId = await this.flexibee.create(
        "objednavka-prijata",
        buildFlexibeeOrder(
          {
            number: order.number,
            note: order.note,
            shippingCode: order.shippingCode,
            shippingLabel: order.shippingLabel,
            shippingNet: order.shippingNet,
            paymentCode: order.paymentCode,
            items: order.items,
          },
          { firmaId, orderType: checkout.orderType, warehouseId },
        ),
      );
      await this.orders.markSent(order.id, flexibeeId);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(
        `Order ${order.number} was not written to Flexibee: ${message}`,
      );
      await this.orders.markFailed(order.id, message);
    }
    return this.orders.get(order.id);
  }

  /** E-mail to the customer and to the shop. Best effort: the order stands without them. */
  private async notify(order: StoredOrder, _pieces: number): Promise<void> {
    const config = effectiveInquiryConfig((await this.settings.get()).inquiry);
    const email = loadOrderEmailConfig(config);
    if (!email) {
      this.logger.warn("E-mail is not configured: the order was not announced");
      return;
    }
    const content = {
      number: order.number,
      companyName: order.companyName,
      contactName: order.contactName,
      email: order.email,
      phone: order.phone,
      lines: order.items.map((item) => ({
        name: item.name,
        quantity: item.quantity,
        unit: item.unit,
        lineTotal: item.lineTotal,
      })),
      shippingLabel: order.shippingLabel,
      shippingNet: order.shippingNet,
      paymentLabel: order.paymentLabel,
      net: order.net,
      vat: order.vat,
      gross: order.gross,
      note: order.note,
    };
    const results = await Promise.all([
      sendOrderEmail(email, order.email, buildOrderEmail(content, "customer")),
      config.emailTo
        ? sendOrderEmail(
            email,
            config.emailTo,
            buildOrderEmail(content, "shop"),
          )
        : Promise.resolve(true),
    ]);
    if (results.includes(false)) {
      this.logger.error(`An e-mail about order ${order.number} was not sent`);
    }
  }
}
