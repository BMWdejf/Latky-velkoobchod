import {
  type CheckoutSettings,
  DEFAULT_CHECKOUT_SETTINGS,
  type PaymentOption,
} from "../checkout/checkout-settings";
import type { PriceTier } from "../products/product-set";
import type { CartProduct } from "../products/products.service";

/** Czech VAT. A customer from another EU country with a VAT number is invoiced under reverse charge (0 %). */
export const CZ_VAT_RATE = 21;

export const CART_MAX_QUANTITY = 100_000;

export type CartRow = { productId: string; quantity: number; step: number };

export type CartLine = {
  productId: string;
  slug: string | null;
  sku: string | null;
  name: string;
  unit: string | null;
  imageUrl: string | null;
  quantity: number;
  /** One step of the quantity stepper (MOQ, a roll, a pack). */
  step: number;
  /** Price per unit at this quantity (quantity tier applied), without VAT. */
  unitPrice: number;
  /** Base price per unit, without VAT. */
  basePrice: number;
  /** `quantity * unitPrice`, without VAT. */
  lineTotal: number;
  /** False when the product is no longer offered on the web; it is not priced. */
  available: boolean;
};

/** A delivery as the cart shows it: the price already has the free delivery limit applied. */
export type CartShippingOption = {
  code: string;
  label: string;
  description: string;
  /** Price without VAT for this cart, 0 = free. */
  price: number;
};

export type CartView = {
  items: CartLine[];
  /** Units of the available lines. */
  pieces: number;
  /** Goods without VAT (delivery not included). */
  net: number;
  /** Delivery without VAT, 0 = free or nothing to deliver. */
  shippingNet: number;
  shippingOptions: CartShippingOption[];
  /** Code of the chosen delivery; null when the shop offers none. */
  selectedShipping: string | null;
  /** Delivery is free from this value of the goods; null = never free. */
  freeShippingFrom: number | null;
  /** How much more goods (without VAT) make the delivery free; null when it is free or cannot be. */
  freeShippingMissing: number | null;
  paymentOptions: PaymentOption[];
  selectedPayment: string | null;
  /** VAT of the goods and the delivery. */
  vat: number;
  gross: number;
  vatRate: number;
  currency: "CZK";
};

const round2 = (value: number): number => Math.round(value * 100) / 100;

/** Price per unit for a quantity: the tier with the highest limit reached, else the base price. */
export const unitPriceFor = (
  basePrice: number,
  tiers: PriceTier[],
  quantity: number,
): number =>
  [...tiers].reverse().find((tier) => quantity >= tier.from)?.price ??
  basePrice;

/** Rate by where the customer is registered: reverse charge outside Česko, with a VAT number. */
export const vatRateFor = (customer: {
  countryCode: string;
  vatId: string | null;
}): number =>
  customer.countryCode !== "CZ" && customer.vatId ? 0 : CZ_VAT_RATE;

/** What the customer picked on the cart page; an unknown code falls back to the first offer. */
export type CartChoice = { shipping?: string; payment?: string };

/**
 * Prices the rows of a cart. Prices always come from the price list, never
 * from the client; delivery comes from the checkout settings of the admin.
 */
export const priceCart = (
  rows: CartRow[],
  products: Map<string, CartProduct>,
  vatRate: number,
  checkout: CheckoutSettings = DEFAULT_CHECKOUT_SETTINGS,
  choice: CartChoice = {},
): CartView => {
  const items: CartLine[] = rows.map((row) => {
    const product = products.get(row.productId);
    if (!product) {
      return {
        productId: row.productId,
        slug: null,
        sku: null,
        name: "Produkt už není v nabídce",
        unit: null,
        imageUrl: null,
        quantity: row.quantity,
        step: row.step,
        unitPrice: 0,
        basePrice: 0,
        lineTotal: 0,
        available: false,
      };
    }
    const unitPrice = unitPriceFor(
      product.unitPrice,
      product.tiers,
      row.quantity,
    );
    return {
      productId: row.productId,
      slug: product.slug,
      sku: product.sku,
      name: product.name,
      unit: product.unit,
      imageUrl: product.imageUrl,
      quantity: row.quantity,
      step: row.step,
      unitPrice,
      basePrice: product.unitPrice,
      lineTotal: round2(row.quantity * unitPrice),
      available: true,
    };
  });

  const priced = items.filter((item) => item.available);
  const net = round2(priced.reduce((sum, item) => sum + item.lineTotal, 0));

  const { freeShippingFrom } = checkout;
  const free = freeShippingFrom !== null && net >= freeShippingFrom;
  const shippingOptions = checkout.shipping.map((option) => ({
    code: option.code,
    label: option.label,
    description: option.description,
    price: free ? 0 : option.price,
  }));
  const selected =
    shippingOptions.find((option) => option.code === choice.shipping) ??
    shippingOptions[0];
  // Nothing to deliver, nothing to charge.
  const shippingNet = priced.length > 0 ? (selected?.price ?? 0) : 0;
  const selectedPayment =
    checkout.payment.find((option) => option.code === choice.payment) ??
    checkout.payment[0];

  const vat = round2(((net + shippingNet) * vatRate) / 100);
  return {
    items,
    pieces: priced.reduce((sum, item) => sum + item.quantity, 0),
    net,
    shippingNet,
    shippingOptions,
    selectedShipping: selected?.code ?? null,
    freeShippingFrom,
    freeShippingMissing:
      freeShippingFrom !== null && !free && priced.length > 0
        ? round2(freeShippingFrom - net)
        : null,
    paymentOptions: checkout.payment,
    selectedPayment: selectedPayment?.code ?? null,
    vat,
    gross: round2(net + shippingNet + vat),
    vatRate,
    currency: "CZK",
  };
};
