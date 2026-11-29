/**
 * Client-safe types of the checkout settings. Kept apart from admin-api.ts,
 * which imports "server-only" and cannot be used in client components.
 * Mirrors `CheckoutSettings` in apps/api.
 */

export type ShippingOption = {
  /** `kod` of the Flexibee form of transport. */
  code: string;
  label: string;
  description: string;
  /** Price without VAT in CZK, 0 = free. */
  price: number;
};

export type PaymentOption = {
  /** `kod` of the Flexibee form of payment. */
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

/** A form of transport or payment as Flexibee keeps it. */
export type FlexibeeForm = { code: string; name: string };

export type FlexibeeForms = {
  shipping: FlexibeeForm[];
  payment: FlexibeeForm[];
  /** Document types of a received order. */
  orderTypes: FlexibeeForm[];
};
