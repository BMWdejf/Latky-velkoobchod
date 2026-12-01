"use server";

import { revalidatePath } from "next/cache";
import { resendAdminOrder } from "@/lib/admin-api";
import { getAdminUser } from "@/lib/admin-session";

export type ResendState = {
  status: "idle" | "done" | "error";
  message?: string;
};

/** Writes an order that failed to Flexibee again. */
export const resendOrderAction = async (
  _previous: ResendState,
  formData: FormData,
): Promise<ResendState> => {
  // Checked in the action itself: a Server Action can be invoked on any route.
  if (!(await getAdminUser())) {
    return {
      status: "error",
      message: "Nejste přihlášeni jako administrátor.",
    };
  }
  const id = String(formData.get("id") ?? "");
  if (!/^\d{1,18}$/.test(id)) {
    return { status: "error", message: "Neplatný požadavek." };
  }

  const result = await resendAdminOrder(id);
  if (result.status !== "ok") {
    return {
      status: "error",
      message:
        result.status === "unauthorized"
          ? "API odmítla token (ADMIN_TOKEN)."
          : "API není dostupné.",
    };
  }
  revalidatePath("/admin/objednavky");
  return result.data.flexibeeStatus === "sent"
    ? { status: "done", message: "Objednávka je zapsaná ve Flexibee." }
    : {
        status: "error",
        message: `Flexibee objednávku znovu nepřijalo: ${result.data.flexibeeError ?? "neznámá chyba"}`,
      };
};
