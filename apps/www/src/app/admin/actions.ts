"use server";

import { revalidatePath } from "next/cache";
import {
  fetchSettings,
  type InquirySettingsUpdate,
  type ProductRule,
  saveSettings,
} from "@/lib/admin-api";
import { getAdminUser } from "@/lib/admin-session";
import type { CheckoutSettings } from "@/lib/checkout-settings";
import type { FooterSettings } from "@/lib/footer";
import {
  PRODUCT_TEMPLATES,
  type ProductTemplate,
  type ProductTemplateSettings,
} from "@/lib/product-templates";

export type SaveState = {
  status: "idle" | "saved" | "error";
  message?: string;
};

/** Saves the warehouse and keeps the rules that are currently stored. */
export const saveWarehouseAction = async (
  _previous: SaveState,
  formData: FormData,
): Promise<SaveState> => {
  // Checked in the action itself: a Server Action can be invoked on any route.
  if (!(await getAdminUser())) {
    return notSignedIn();
  }

  const raw = formData.get("warehouseId");
  const warehouseId =
    typeof raw === "string" && raw.trim() !== "" ? raw.trim() : null;

  const current = await fetchSettings();
  if (current.status !== "ok") {
    return unavailable(current.status);
  }

  return save(warehouseId, current.data.rules, ["/admin/zdroj-skladu"]);
};

/** Saves the rules and keeps the warehouse that is currently stored. */
export const saveRulesAction = async (
  _previous: SaveState,
  formData: FormData,
): Promise<SaveState> => {
  if (!(await getAdminUser())) {
    return notSignedIn();
  }

  const rules = parseRulesField(formData.get("rules"));
  if (!rules) {
    return { status: "error", message: "Pravidla nejsou platná." };
  }

  const current = await fetchSettings();
  if (current.status !== "ok") {
    return unavailable(current.status);
  }

  return save(current.data.warehouseId, rules, ["/admin/pravidla"]);
};

/**
 * Saves the template choices. The form sends one `group:<code>` field per
 * goods group; an empty value means the default template.
 */
export const saveTemplatesAction = async (
  _previous: SaveState,
  formData: FormData,
): Promise<SaveState> => {
  if (!(await getAdminUser())) {
    return notSignedIn();
  }

  const defaultTemplate = formData.get("defaultTemplate");
  if (!isTemplate(defaultTemplate)) {
    return { status: "error", message: "Výchozí šablona není platná." };
  }

  const byGroup: Record<string, ProductTemplate> = {};
  for (const [name, value] of formData.entries()) {
    if (!name.startsWith("group:") || value === "") {
      continue;
    }
    if (!isTemplate(value)) {
      return { status: "error", message: "Šablona není platná." };
    }
    byGroup[name.slice("group:".length)] = value;
  }

  const current = await fetchSettings();
  if (current.status !== "ok") {
    return unavailable(current.status);
  }

  return save(
    current.data.warehouseId,
    current.data.rules,
    ["/admin/sablony"],
    { defaultTemplate, byGroup },
  );
};

const isTemplate = (value: unknown): value is ProductTemplate =>
  typeof value === "string" &&
  (PRODUCT_TEMPLATES as readonly string[]).includes(value);

/**
 * Saves the inquiry form settings (captcha and e-mail). A secret field left
 * empty keeps the stored value; the "remove" checkboxes delete it.
 */
export const saveInquirySettingsAction = async (
  _previous: SaveState,
  formData: FormData,
): Promise<SaveState> => {
  if (!(await getAdminUser())) {
    return notSignedIn();
  }

  const text = (name: string): string => {
    const value = formData.get(name);
    return typeof value === "string" ? value.trim() : "";
  };
  const clearSecrets = (["turnstileSecretKey", "resendApiKey"] as const).filter(
    (name) => formData.get(`clear:${name}`) === "on",
  );

  const inquiry: InquirySettingsUpdate = {
    turnstileSiteKey: text("turnstileSiteKey"),
    emailFrom: text("emailFrom"),
    emailTo: text("emailTo"),
    turnstileSecretKey: text("turnstileSecretKey"),
    resendApiKey: text("resendApiKey"),
    clearSecrets,
  };

  const current = await fetchSettings();
  if (current.status !== "ok") {
    return unavailable(current.status);
  }

  return save(
    current.data.warehouseId,
    current.data.rules,
    ["/admin/poptavky"],
    undefined,
    inquiry,
  );
};

/**
 * Saves what the cart offers: deliveries, payments and the free delivery
 * limit. The form sends them as JSON; the API validates every value.
 */
export const saveCheckoutAction = async (
  _previous: SaveState,
  formData: FormData,
): Promise<SaveState> => {
  if (!(await getAdminUser())) {
    return notSignedIn();
  }

  let checkout: CheckoutSettings;
  try {
    checkout = JSON.parse(
      String(formData.get("checkout") ?? ""),
    ) as CheckoutSettings;
  } catch {
    return { status: "error", message: "Nastavení není platné." };
  }

  const current = await fetchSettings();
  if (current.status !== "ok") {
    return unavailable(current.status);
  }

  return save(
    current.data.warehouseId,
    current.data.rules,
    ["/admin/doprava", "/kosik"],
    undefined,
    undefined,
    checkout,
  );
};

/**
 * Saves the texts of the footer columns. The fields are `column<i>.title`,
 * `column<i>.items` (one line per item) and `helpdesk.<field>`.
 */
export const saveFooterAction = async (
  _previous: SaveState,
  formData: FormData,
): Promise<SaveState> => {
  if (!(await getAdminUser())) {
    return notSignedIn();
  }

  const text = (name: string): string =>
    String(formData.get(name) ?? "").trim();
  const footer: FooterSettings = {
    columns: [0, 1, 2].map((index) => ({
      title: text(`column${index}.title`),
      items: text(`column${index}.items`)
        .split("\n")
        .map((line) => line.trim())
        .filter((line) => line !== ""),
    })),
    helpdesk: {
      title: text("helpdesk.title"),
      phoneIntro: text("helpdesk.phoneIntro"),
      phone: text("helpdesk.phone"),
      hours: text("helpdesk.hours"),
      emailIntro: text("helpdesk.emailIntro"),
      email: text("helpdesk.email"),
    },
  };

  const current = await fetchSettings();
  if (current.status !== "ok") {
    return unavailable(current.status);
  }

  return save(
    current.data.warehouseId,
    current.data.rules,
    ["/admin/paticka"],
    undefined,
    undefined,
    undefined,
    footer,
  );
};

const save = async (
  warehouseId: string | null,
  rules: ProductRule[],
  paths: string[],
  productTemplates?: ProductTemplateSettings,
  inquiry?: InquirySettingsUpdate,
  checkout?: CheckoutSettings,
  footer?: FooterSettings,
): Promise<SaveState> => {
  const result = await saveSettings(
    warehouseId,
    rules,
    productTemplates,
    inquiry,
    checkout,
    footer,
  );

  if (result.status === "invalid") {
    return { status: "error", message: result.message };
  }
  if (result.status !== "ok") {
    return unavailable(result.status);
  }

  for (const path of paths) {
    revalidatePath(path);
  }
  revalidatePath("/");
  return { status: "saved" };
};

const notSignedIn = (): SaveState => ({
  status: "error",
  message: "Nejste přihlášeni jako administrátor.",
});

const unavailable = (status: string): SaveState => ({
  status: "error",
  message:
    status === "unauthorized"
      ? "API odmítla token (ADMIN_TOKEN)."
      : "API není dostupné nebo není nakonfigurované.",
});

/** The rules editor submits its rows as JSON. Returns null when it is not a list. */
const parseRulesField = (
  raw: FormDataEntryValue | null,
): ProductRule[] | null => {
  if (typeof raw !== "string" || raw.trim() === "") {
    return [];
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ProductRule[]) : null;
  } catch {
    return null;
  }
};
