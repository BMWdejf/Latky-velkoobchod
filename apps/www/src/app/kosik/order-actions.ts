"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getApprovedCustomerId } from "@/lib/cart";
import { internalHeaders } from "@/lib/internal-api";
import { ordersUrl } from "@/lib/orders";

export type PlaceOrderState = { status: "idle" | "error"; message?: string };

const fail = (message: string): PlaceOrderState => ({
  status: "error",
  message,
});

/**
 * Sends the order from the cart. Only the chosen delivery and payment and the
 * note go to the API: the prices are computed there from the price list.
 */
export const placeOrderAction = async (
  _previous: PlaceOrderState,
  formData: FormData,
): Promise<PlaceOrderState> => {
  const customerId = await getApprovedCustomerId();
  if (!customerId) {
    return fail("Objednávat může jen přihlášený a schválený odběratel.");
  }

  const text = (name: string): string => {
    const value = formData.get(name);
    return typeof value === "string" ? value.trim() : "";
  };

  let number: string;
  try {
    const response = await fetch(ordersUrl(customerId), {
      method: "POST",
      headers: await internalHeaders(),
      body: JSON.stringify({
        shipping: text("shipping"),
        payment: text("payment"),
        note: text("note"),
      }),
      cache: "no-store",
    });

    if (!response.ok) {
      const body = (await response.json().catch(() => null)) as {
        code?: string;
      } | null;
      if (response.status === 409 && body?.code === "cart_empty") {
        return fail("Košík je prázdný.");
      }
      if (response.status === 409 && body?.code === "unavailable_items") {
        return fail(
          "V košíku je produkt, který už není v nabídce. Odeberte ho a zkuste to znovu.",
        );
      }
      if (response.status === 400) {
        return fail("Zkontrolujte prosím poznámku (nejvýše 500 znaků).");
      }
      return fail("Objednávku se nepodařilo odeslat. Zkuste to prosím znovu.");
    }
    number = ((await response.json()) as { number: string }).number;
  } catch {
    return fail("Objednávku se nepodařilo odeslat. Zkuste to prosím znovu.");
  }

  revalidatePath("/kosik");
  revalidatePath("/ucet");
  revalidatePath("/", "layout");
  redirect(`/objednavky/${encodeURIComponent(number)}?nova=1`);
};
