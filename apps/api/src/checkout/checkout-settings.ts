import { BadRequestException } from "@nestjs/common";

/** A delivery the shop offers: a Flexibee form of transport with the shop's own name and price. */
export type ShippingOption = {
  /** `kod` of `forma-dopravy` in Flexibee; it goes into the order. */
  code: string;
  /** Name the customer sees. */
  label: string;
  description: string;
  /** Price without VAT in CZK, 0 = free. */
  price: number;
};

/** A payment the shop offers: a Flexibee form of payment. */
export type PaymentOption = {
  /** `kod` of `forma-uhrady` in Flexibee; it goes into the order. */
  code: string;
  label: string;
  description: string;
};

export type CheckoutSettings = {
  shipping: ShippingOption[];
  payment: PaymentOption[];
  /** Delivery is free from this value of the goods without VAT; null = never free. */
  freeShippingFrom: number | null;
  /** `kod` of the Flexibee document type (`typ-objednavky-prijate`) the orders are written with. */
  orderType: string;
};

/** The standard Flexibee type of a received order. */
export const DEFAULT_ORDER_TYPE = "OBP";

export const DEFAULT_CHECKOUT_SETTINGS: CheckoutSettings = {
  shipping: [],
  payment: [],
  freeShippingFrom: null,
  orderType: DEFAULT_ORDER_TYPE,
};

const MAX_OPTIONS = 20;
const MAX_PRICE = 1_000_000;
/** Flexibee codes may hold spaces and diacritics (`IN TIME`, `ČESKÁ POŠTA`); control characters and markup are out. */
// biome-ignore lint/suspicious/noControlCharactersInRegex: control characters are rejected on purpose
const CODE_PATTERN = /^[^\u0000-\u001f<>"\\]{1,40}$/;

const object = (value: unknown, name: string): Record<string, unknown> => {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new BadRequestException(`${name} must be an object`);
  }
  return value as Record<string, unknown>;
};

const text = (
  source: Record<string, unknown>,
  key: string,
  max: number,
  required: boolean,
): string => {
  const value = source[key];
  const clean = typeof value === "string" ? value.trim() : "";
  if (value !== undefined && value !== null && typeof value !== "string") {
    throw new BadRequestException(`${key} must be a text`);
  }
  if (clean.length > max || (required && clean === "")) {
    throw new BadRequestException(
      required
        ? `${key} is required (at most ${max} characters)`
        : `${key} must be at most ${max} characters`,
    );
  }
  return clean;
};

const list = <T extends { code: string }>(
  value: unknown,
  name: string,
  read: (item: Record<string, unknown>) => T,
): T[] => {
  if (value === undefined || value === null) {
    return [];
  }
  if (!Array.isArray(value) || value.length > MAX_OPTIONS) {
    throw new BadRequestException(
      `${name} must be a list of at most ${MAX_OPTIONS} items`,
    );
  }
  const items = value.map((item) => read(object(item, name)));
  if (new Set(items.map((item) => item.code)).size !== items.length) {
    throw new BadRequestException(`${name} has a code twice`);
  }
  return items;
};

const code = (source: Record<string, unknown>): string => {
  const value = text(source, "code", 40, true);
  if (!CODE_PATTERN.test(value)) {
    throw new BadRequestException("code is not valid");
  }
  return value;
};

/** Validates the checkout settings from the admin. Throws 400 for a bad value. */
export const parseCheckoutSettings = (raw: unknown): CheckoutSettings => {
  const source = object(raw, "checkout");

  const shipping = list(source.shipping, "shipping", (item) => {
    const price = item.price === undefined ? 0 : item.price;
    if (
      typeof price !== "number" ||
      !Number.isFinite(price) ||
      price < 0 ||
      price > MAX_PRICE
    ) {
      throw new BadRequestException(
        `price must be a number from 0 to ${MAX_PRICE}`,
      );
    }
    return {
      code: code(item),
      label: text(item, "label", 60, true),
      description: text(item, "description", 200, false),
      price: Math.round(price * 100) / 100,
    };
  });

  const payment = list(source.payment, "payment", (item) => ({
    code: code(item),
    label: text(item, "label", 60, true),
    description: text(item, "description", 200, false),
  }));

  const from = source.freeShippingFrom;
  if (
    from !== null &&
    from !== undefined &&
    (typeof from !== "number" ||
      !Number.isFinite(from) ||
      from < 0 ||
      from > MAX_PRICE * 10)
  ) {
    throw new BadRequestException("freeShippingFrom must be a number or empty");
  }

  const orderType =
    source.orderType === undefined || source.orderType === null
      ? DEFAULT_ORDER_TYPE
      : text(source, "orderType", 40, true);
  if (!CODE_PATTERN.test(orderType)) {
    throw new BadRequestException("orderType is not valid");
  }

  return {
    shipping,
    payment,
    freeShippingFrom: typeof from === "number" && from > 0 ? from : null,
    orderType,
  };
};

/** Stored settings were validated on save; unreadable ones mean "nothing offered". */
export const storedCheckoutSettings = (value: unknown): CheckoutSettings => {
  try {
    return parseCheckoutSettings(value ?? {});
  } catch {
    return DEFAULT_CHECKOUT_SETTINGS;
  }
};
