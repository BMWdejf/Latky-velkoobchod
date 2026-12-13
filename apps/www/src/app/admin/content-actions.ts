"use server";

import { revalidatePath } from "next/cache";
import { saveContent } from "@/lib/admin-api";
import { getAdminUser } from "@/lib/admin-session";
import type { SiteContent } from "@/lib/site-content";
import type { SaveState } from "./actions";

/** Saves one part of the texts (footer or a legal page), sent as JSON. */
export const saveContentAction = async (
  _previous: SaveState,
  formData: FormData,
): Promise<SaveState> => {
  // Checked in the action itself: a Server Action can be invoked on any route.
  if (!(await getAdminUser())) {
    return {
      status: "error",
      message: "Nejste přihlášeni jako administrátor.",
    };
  }

  let patch: Partial<SiteContent>;
  try {
    patch = JSON.parse(String(formData.get("content") ?? ""));
  } catch {
    return { status: "error", message: "Obsah není platný." };
  }

  const result = await saveContent(patch);
  if (result.status === "invalid") {
    return { status: "error", message: result.message };
  }
  if (result.status !== "ok") {
    return {
      status: "error",
      message:
        result.status === "unauthorized"
          ? "API odmítla token (ADMIN_TOKEN)."
          : "API není dostupné nebo není nakonfigurované.",
    };
  }

  // The footer is on every page.
  revalidatePath("/", "layout");
  return { status: "saved" };
};
