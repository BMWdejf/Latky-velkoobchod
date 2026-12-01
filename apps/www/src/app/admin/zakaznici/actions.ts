"use server";

import { revalidatePath } from "next/cache";
import { decideCustomer } from "@/lib/admin-api";
import { getAdminUser } from "@/lib/admin-session";

export type DecisionState = {
  status: "idle" | "done" | "error";
  message?: string;
};

/** Approves or rejects a registration. Approving links the customer to Flexibee. */
export const decideCustomerAction = async (
  _previous: DecisionState,
  formData: FormData,
): Promise<DecisionState> => {
  // Checked in the action itself: a Server Action can be invoked on any route.
  if (!(await getAdminUser())) {
    return {
      status: "error",
      message: "Nejste přihlášeni jako administrátor.",
    };
  }

  const id = String(formData.get("id") ?? "");
  const decision = formData.get("decision");
  // `approve_confirm` confirms the Flexibee id shown to the admin, `approve_new` creates a new record.
  const flexibeeId = String(formData.get("flexibeeId") ?? "");
  if (
    !/^\d{1,18}$/.test(id) ||
    (decision !== "approve" &&
      decision !== "approve_new" &&
      decision !== "reject" &&
      !(decision === "approve_confirm" && /^\d{1,18}$/.test(flexibeeId)))
  ) {
    return { status: "error", message: "Neplatný požadavek." };
  }

  const result = await decideCustomer(
    id,
    decision === "reject" ? "reject" : "approve",
    decision === "approve_confirm"
      ? { flexibeeId }
      : decision === "approve_new"
        ? { createNew: true }
        : {},
  );
  if (result.status === "invalid") {
    return { status: "error", message: describe(result.message) };
  }
  if (result.status !== "ok") {
    return {
      status: "error",
      message:
        result.status === "unauthorized"
          ? "API odmítla token (ADMIN_TOKEN)."
          : "API není dostupné.",
    };
  }

  revalidatePath("/admin/zakaznici");
  if (decision === "reject") {
    return { status: "done", message: "Registrace byla zamítnuta." };
  }
  return {
    status: "done",
    message: result.data.emailSent
      ? "Účet je schválen a zákazník dostal e-mail."
      : "Účet je schválen, ale e-mail se zákazníkovi neodeslal (zkontrolujte nastavení Resend v Poptávkovém formuláři).",
  };
};

const describe = (message: string): string => {
  if (message.includes("already decided")) {
    return "O registraci už bylo rozhodnuto. Obnovte stránku.";
  }
  if (message.includes("no account")) {
    return "Zákazník ještě nemá účet, nelze schválit.";
  }
  if (message.includes("must be confirmed")) {
    return "Propojení s Flexibee je potřeba potvrdit. Obnovte stránku.";
  }
  if (message.includes("Flexibee")) {
    return "Flexibee záznam firmy nepřijalo, registrace zůstává čekající.";
  }
  return message;
};
