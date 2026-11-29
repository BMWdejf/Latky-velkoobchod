import "server-only";

import { cache } from "react";
import { fetchCustomerProfile } from "./customer-profile";
import { getCustomerUser } from "./customer-session";
import { apiBaseUrl, internalHeaders } from "./internal-api";

/** Mirrors `CartLine` / `CartView` of apps/api (`GET /customers/:id/cart`). */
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
  /** Price per unit at this quantity (tier applied), without VAT. */
  unitPrice: number;
  basePrice: number;
  lineTotal: number;
  /** False when the product is no longer offered. */
  available: boolean;
};

/** A delivery with the free delivery limit already applied (price 0 = free). */
export type CartShippingOption = {
  code: string;
  label: string;
  description: string;
  /** Price without VAT for this cart. */
  price: number;
};

export type CartPaymentOption = {
  code: string;
  label: string;
  description: string;
};

export type CartView = {
  items: CartLine[];
  pieces: number;
  /** Goods without VAT, delivery not included. */
  net: number;
  shippingNet: number;
  shippingOptions: CartShippingOption[];
  /** Code of the chosen delivery; null when the shop offers none. */
  selectedShipping: string | null;
  freeShippingFrom: number | null;
  /** How much more goods (without VAT) make the delivery free; null when it is free or cannot be. */
  freeShippingMissing: number | null;
  paymentOptions: CartPaymentOption[];
  selectedPayment: string | null;
  vat: number;
  gross: number;
  vatRate: number;
  currency: "CZK";
};

/**
 * The customer id of the signed-in, approved customer; null for everybody
 * else (only an approved customer has a cart). Once per request.
 */
export const getApprovedCustomerId = cache(async (): Promise<string | null> => {
  const user = await getCustomerUser();
  if (!user) {
    return null;
  }
  const profile = await fetchCustomerProfile(user.id);
  return profile?.status === "approved" ? profile.id : null;
});

const cartUrl = (customerId: string, path = ""): string =>
  `${apiBaseUrl()}/customers/${encodeURIComponent(customerId)}/cart${path}`;

/** The cart of the signed-in customer, or null (not approved, or the API is down). */
export const fetchCart = async (
  choice: { shipping?: string; payment?: string } = {},
): Promise<CartView | null> => {
  const customerId = await getApprovedCustomerId();
  if (!customerId) {
    return null;
  }
  const query = new URLSearchParams();
  if (choice.shipping) {
    query.set("shipping", choice.shipping);
  }
  if (choice.payment) {
    query.set("payment", choice.payment);
  }
  try {
    const response = await fetch(
      cartUrl(customerId, query.size > 0 ? `?${query}` : ""),
      {
        headers: await internalHeaders(),
        cache: "no-store",
      },
    );
    return response.ok ? ((await response.json()) as CartView) : null;
  } catch {
    return null;
  }
};

/** Number of lines for the badge in the header; 0 when there is no cart. */
export const fetchCartCount = async (): Promise<number> => {
  const customerId = await getApprovedCustomerId();
  if (!customerId) {
    return 0;
  }
  try {
    const response = await fetch(cartUrl(customerId, "/count"), {
      headers: await internalHeaders(),
      cache: "no-store",
    });
    return response.ok
      ? ((await response.json()) as { count: number }).count
      : 0;
  } catch {
    return 0;
  }
};

export { cartUrl };
