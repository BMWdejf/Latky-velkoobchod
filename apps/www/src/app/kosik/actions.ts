"use server";

import { revalidatePath } from "next/cache";
import { cartUrl, getApprovedCustomerId } from "@/lib/cart";
import { internalHeaders } from "@/lib/internal-api";

export type CartResult =
  | { status: "ok" }
  | { status: "error"; message: string };

const fail = (message: string): CartResult => ({ status: "error", message });

const ID = /^\d{1,18}$/;
const MAX = 100_000;

const call = async (
  customerId: string,
  path: string,
  init: RequestInit,
): Promise<CartResult> => {
  try {
    const response = await fetch(cartUrl(customerId, path), {
      ...init,
      headers: await internalHeaders(),
      cache: "no-store",
    });
    if (response.ok) {
      revalidatePath("/kosik");
      revalidatePath("/", "layout");
      return { status: "ok" };
    }
    if (response.status === 404) {
      return fail("Tento produkt už není v nabídce.");
    }
    if (response.status === 403) {
      return fail("Košík je dostupný jen po schválení účtu.");
    }
  } catch {
    // falls through
  }
  return fail("Košík se nepodařilo upravit. Zkuste to prosím znovu.");
};

export type CartAddition = {
  productId: string;
  quantity: number;
  /** One step of the stepper (MOQ, roll, pack). */
  step: number;
};

/** Adds products to the cart of the signed-in, approved customer. Prices are never sent. */
export const addToCartAction = async (
  items: CartAddition[],
): Promise<CartResult> => {
  const customerId = await getApprovedCustomerId();
  if (!customerId) {
    return fail("Pro košík se přihlaste jako schválený odběratel.");
  }
  const valid = items.filter(
    (item) =>
      ID.test(item.productId) &&
      Number.isInteger(item.quantity) &&
      item.quantity >= 1 &&
      item.quantity <= MAX &&
      Number.isInteger(item.step) &&
      item.step >= 1 &&
      item.step <= MAX,
  );
  if (valid.length === 0 || valid.length !== items.length) {
    return fail("Zvolte prosím množství.");
  }

  for (const item of valid) {
    const result = await call(customerId, "/items", {
      method: "POST",
      body: JSON.stringify(item),
    });
    if (result.status === "error") {
      return result;
    }
  }
  return { status: "ok" };
};

export const setCartQuantityAction = async (
  productId: string,
  quantity: number,
): Promise<CartResult> => {
  const customerId = await getApprovedCustomerId();
  if (!customerId) {
    return fail("Pro košík se přihlaste jako schválený odběratel.");
  }
  if (
    !ID.test(productId) ||
    !Number.isInteger(quantity) ||
    quantity < 1 ||
    quantity > MAX
  ) {
    return fail("Neplatné množství.");
  }
  return call(customerId, `/items/${productId}`, {
    method: "PUT",
    body: JSON.stringify({ quantity }),
  });
};

export const removeFromCartAction = async (
  productId: string,
): Promise<CartResult> => {
  const customerId = await getApprovedCustomerId();
  if (!customerId) {
    return fail("Pro košík se přihlaste jako schválený odběratel.");
  }
  if (!ID.test(productId)) {
    return fail("Neplatný produkt.");
  }
  return call(customerId, `/items/${productId}`, { method: "DELETE" });
};
