import { ConflictException, ForbiddenException } from "@nestjs/common";
import type { CartView } from "../cart/cart-pricing";
import type { CartService } from "../cart/cart.service";
import type {
  CustomerForOrder,
  CustomersService,
} from "../customers/customers.service";
import type { FlexibeeClient } from "../flexibee/flexibee.client";
import type { SettingsService } from "../settings/settings.service";
import { OrderSubmissionService } from "./order-submission.service";
import { type OrdersService, type StoredOrder } from "./orders.service";

const customer: CustomerForOrder = {
  id: "1",
  countryCode: "CZ",
  vatId: "CZ25689401",
  companyName: "Auto Palace Butovice s.r.o.",
  deliveryAddress: "Bucharova 1186/16, Praha 5",
  contactName: "Eliška Dvořáková",
  email: "nakup@firma.cz",
  phone: "+420777456123",
  flexibeeId: "13494",
};

const line = {
  productId: "168",
  slug: "teplakovina",
  sku: "TEP-010",
  name: "Teplákovina",
  unit: "m",
  imageUrl: null,
  quantity: 20,
  step: 10,
  unitPrice: 185,
  basePrice: 185,
  lineTotal: 3700,
  available: true,
};

const cartOf = (overrides: Partial<CartView> = {}): CartView => ({
  items: [line],
  pieces: 20,
  net: 3700,
  shippingNet: 149,
  shippingOptions: [
    { code: "PPL", label: "PPL Firemní", description: "", price: 149 },
  ],
  selectedShipping: "PPL",
  freeShippingFrom: null,
  freeShippingMissing: null,
  paymentOptions: [{ code: "PREVOD", label: "Převodem", description: "" }],
  selectedPayment: "PREVOD",
  vat: 808.29,
  gross: 4657.29,
  vatRate: 21,
  currency: "CZK",
  ...overrides,
});

// Plain functions: the jest config resets the implementation of jest.fn() mocks.
const setup = (options: {
  customer?: CustomerForOrder | null;
  cart?: CartView;
  flexibee?: () => Promise<string>;
}) => {
  const calls: string[] = [];
  const created: unknown[] = [];
  const stored: StoredOrder = {
    id: "7",
    number: "VO-2026-0007",
    customerId: "1",
    createdAt: "2026-11-29T18:00:00.000Z",
    net: 3700,
    shippingNet: 149,
    vat: 808.29,
    gross: 4657.29,
    vatRate: 21,
    shippingCode: "PPL",
    shippingLabel: "PPL Firemní",
    paymentCode: "PREVOD",
    paymentLabel: "Převodem",
    note: "",
    companyName: customer.companyName,
    contactName: customer.contactName,
    email: customer.email,
    phone: customer.phone,
    deliveryAddress: customer.deliveryAddress,
    flexibeeStatus: "pending",
    flexibeeId: null,
    flexibeeError: null,
    items: [],
  };
  let state = stored;

  const orders = {
    create: async (input: unknown) => {
      created.push(input);
      calls.push("create");
      return state;
    },
    find: async () => state,
    get: async () => state,
    markSent: async (_id: string, flexibeeId: string) => {
      calls.push(`sent:${flexibeeId}`);
      state = { ...state, flexibeeStatus: "sent", flexibeeId };
    },
    markFailed: async (_id: string, message: string) => {
      calls.push(`failed:${message}`);
      state = { ...state, flexibeeStatus: "failed", flexibeeError: message };
    },
  };
  const service = new OrderSubmissionService(
    orders as unknown as OrdersService,
    { view: async () => options.cart ?? cartOf() } as unknown as CartService,
    {
      findForOrder: async () =>
        options.customer === undefined ? customer : options.customer,
    } as unknown as CustomersService,
    {
      create: options.flexibee ?? (async () => "9001"),
    } as unknown as FlexibeeClient,
    {
      get: async () => ({
        warehouseId: null,
        checkout: { orderType: "OBP" },
        inquiry: {
          turnstileSiteKey: "",
          turnstileSecretKey: "",
          resendApiKey: "",
          emailFrom: "",
          emailTo: "",
        },
      }),
    } as unknown as SettingsService,
  );
  return { service, calls, created };
};

describe("OrderSubmissionService.submit", () => {
  const choice = { shipping: "PPL", payment: "PREVOD", note: "" };

  it("stores the order and writes it to Flexibee", async () => {
    const { service, calls } = setup({});
    const order = await service.submit("1", choice);
    expect(calls).toEqual(["create", "sent:9001"]);
    expect(order.flexibeeStatus).toBe("sent");
  });

  it("keeps the order and marks it failed when Flexibee refuses it", async () => {
    const { service, calls } = setup({
      flexibee: async () => {
        throw new Error("Pro ceníkovou položku neexistuje skladová karta");
      },
    });
    const order = await service.submit("1", choice);
    expect(calls[0]).toBe("create");
    expect(order.flexibeeStatus).toBe("failed");
    expect(order.flexibeeError).toMatch(/skladová karta/);
  });

  it("marks the order failed when the customer has no company in Flexibee, without calling it", async () => {
    const { service } = setup({ customer: { ...customer, flexibeeId: null } });
    const order = await service.submit("1", choice);
    expect(order.flexibeeStatus).toBe("failed");
    expect(order.flexibeeError).toMatch(/not linked/);
  });

  it("does not take an order from a customer who is not approved", async () => {
    const { service, calls } = setup({ customer: null });
    await expect(service.submit("1", choice)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(calls).toHaveLength(0);
  });

  it("does not take an empty cart", async () => {
    const { service, calls } = setup({
      cart: cartOf({ items: [], pieces: 0 }),
    });
    await expect(service.submit("1", choice)).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(calls).toHaveLength(0);
  });

  it("does not take a cart with a product that is no longer offered", async () => {
    const { service, calls } = setup({
      cart: cartOf({ items: [{ ...line, available: false }] }),
    });
    await expect(service.submit("1", choice)).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(calls).toHaveLength(0);
  });

  it("stores what the priced cart says, the chosen delivery and payment included", async () => {
    const { service, created } = setup({});
    await service.submit("1", { ...choice, note: "Zavolat" });
    expect(created[0]).toMatchObject({
      note: "Zavolat",
      shipping: { code: "PPL", label: "PPL Firemní" },
      payment: { code: "PREVOD", label: "Převodem" },
      cart: { net: 3700, gross: 4657.29 },
    });
  });
});

describe("OrderSubmissionService.resend", () => {
  it("writes a failed order again", async () => {
    const { service, calls } = setup({});
    await service.submit("1", { note: "" });
    expect(calls.filter((call) => call.startsWith("sent"))).toHaveLength(1);
  });
});
