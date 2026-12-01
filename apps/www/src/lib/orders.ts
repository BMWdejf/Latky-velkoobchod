import "server-only";

import { getApprovedCustomerId } from "./cart";
import { apiBaseUrl, internalHeaders } from "./internal-api";

/** Mirrors `CustomerOrder` of apps/api: an order without anything about Flexibee. */
export type OrderItem = {
  productId: string;
  /** Link to the product detail; null when the product is no longer offered. */
  slug: string | null;
  /** Photo of the product; null without one or when it is no longer offered. */
  imageUrl: string | null;
  sku: string | null;
  name: string;
  unit: string | null;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
};

export type CustomerOrder = {
  id: string;
  number: string;
  createdAt: string;
  net: number;
  shippingNet: number;
  vat: number;
  gross: number;
  vatRate: number;
  shippingLabel: string | null;
  paymentLabel: string | null;
  note: string;
  companyName: string;
  contactName: string;
  email: string;
  phone: string;
  deliveryAddress: string;
  items: OrderItem[];
};

export const ordersUrl = (customerId: string, path = ""): string =>
  `${apiBaseUrl()}/customers/${encodeURIComponent(customerId)}/orders${path}`;

/** The newest orders of the signed-in customer and the turnover of the last six months. */
export const fetchOrders = async (): Promise<{
  orders: CustomerOrder[];
  turnover6m: number;
} | null> => {
  const customerId = await getApprovedCustomerId();
  if (!customerId) {
    return null;
  }
  try {
    const response = await fetch(ordersUrl(customerId), {
      headers: await internalHeaders(),
      cache: "no-store",
    });
    return response.ok
      ? ((await response.json()) as {
          orders: CustomerOrder[];
          turnover6m: number;
        })
      : null;
  } catch {
    return null;
  }
};

export const fetchOrder = async (
  number: string,
): Promise<CustomerOrder | null> => {
  const customerId = await getApprovedCustomerId();
  if (!customerId) {
    return null;
  }
  try {
    const response = await fetch(
      ordersUrl(customerId, `/${encodeURIComponent(number)}`),
      { headers: await internalHeaders(), cache: "no-store" },
    );
    return response.ok ? ((await response.json()) as CustomerOrder) : null;
  } catch {
    return null;
  }
};
