import type { CheckoutSettings, FlexibeeForms } from "./checkout-settings";
import "server-only";

import type { ProductTemplateSettings } from "./product-templates";
import type { SiteContent } from "./site-content";

export type Warehouse = {
  id: string;
  code: string;
  name: string;
};

export type RuleField = "stock" | "price" | "group" | "code" | "name";

export type RuleOperator =
  | "gt"
  | "gte"
  | "lt"
  | "lte"
  | "eq"
  | "in"
  | "notIn"
  | "contains"
  | "notContains";

export type RuleAction = "hide" | "text";

/** One condition. The API validates the exact field/operator/value combinations. */
export type ProductRule = {
  field: RuleField;
  op: RuleOperator;
  value: string | number | string[];
  /** `text` shows `text` on the product instead of hiding it (stock only). */
  action?: RuleAction;
  text?: string;
};

/** Inquiry form settings as the admin sees them: the secrets are only "is it set". */
export type InquirySettingsView = {
  turnstileSiteKey: string;
  emailFrom: string;
  emailTo: string;
  turnstileSecretKeySet: boolean;
  resendApiKeySet: boolean;
  /** False when SETTINGS_ENCRYPTION_KEY is missing in the API: secret keys cannot be saved. */
  encryptionConfigured: boolean;
};

/** What the admin sends. An empty or missing secret keeps the stored one. */
export type InquirySettingsUpdate = {
  turnstileSiteKey: string;
  emailFrom: string;
  emailTo: string;
  turnstileSecretKey?: string;
  resendApiKey?: string;
  clearSecrets?: Array<"turnstileSecretKey" | "resendApiKey">;
};

/** Verified Resend domains, or why they cannot be listed. */
export type EmailDomains =
  | { status: "ok"; domains: string[] }
  | { status: "not_set" }
  | { status: "restricted" }
  | { status: "error" };

export type AppSettings = {
  warehouseId: string | null;
  rules: ProductRule[];
  productTemplates: ProductTemplateSettings;
  inquiry: InquirySettingsView;
  checkout: CheckoutSettings;
};

/** Goods group (`skupZboz`) of the price list with the number of its products. */
export type ProductGroup = { code: string; count: number };

export type AdminDataResult<T> =
  | { status: "ok"; data: T }
  | { status: "unauthorized" }
  | { status: "invalid"; message: string }
  | { status: "unavailable" };

const apiBaseUrl = (): string =>
  (process.env.API_URL ?? "http://localhost:3000").replace(/\/+$/, "");

const adminRequest = async <T>(
  path: string,
  init: RequestInit = {},
): Promise<AdminDataResult<T>> => {
  const token = process.env.ADMIN_TOKEN;

  if (!token) {
    return { status: "unavailable" };
  }

  try {
    const response = await fetch(`${apiBaseUrl()}/admin${path}`, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        "x-admin-token": token,
        ...init.headers,
      },
      cache: "no-store",
    });

    if (response.status === 401) {
      return { status: "unauthorized" };
    }
    // 400 = invalid input, 409 = already decided, 502 = Flexibee refused: all carry a message.
    if (
      response.status === 400 ||
      response.status === 409 ||
      response.status === 502
    ) {
      const body = (await response.json().catch(() => ({}))) as {
        message?: string | string[];
      };
      const message = Array.isArray(body.message)
        ? body.message.join(" ")
        : (body.message ?? "Neplatné nastavení.");
      return { status: "invalid", message };
    }
    if (!response.ok) {
      return { status: "unavailable" };
    }

    return { status: "ok", data: (await response.json()) as T };
  } catch {
    return { status: "unavailable" };
  }
};

export const refreshCatalog = () =>
  adminRequest<{ refreshed: boolean }>("/cache/refresh", { method: "POST" });

export const fetchWarehouses = () => adminRequest<Warehouse[]>("/warehouses");

export const fetchSettings = () => adminRequest<AppSettings>("/settings");

/**
 * Saves warehouse and rules. Templates are sent only when given, so the other
 * forms leave them unchanged on the API.
 */
export const saveSettings = (
  warehouseId: string | null,
  rules: ProductRule[],
  productTemplates?: ProductTemplateSettings,
  inquiry?: InquirySettingsUpdate,
  checkout?: CheckoutSettings,
) =>
  adminRequest<AppSettings>("/settings", {
    method: "PUT",
    body: JSON.stringify({
      warehouseId,
      rules,
      productTemplates,
      inquiry,
      checkout,
    }),
  });

/** Saves the footer or a legal page; only the parts sent are replaced. */
export const saveContent = (patch: Partial<SiteContent>) =>
  adminRequest<SiteContent>("/content", {
    method: "PUT",
    body: JSON.stringify(patch),
  });

/** Forms of transport and payment from Flexibee, to choose what the cart offers. */
export const fetchEmailDomains = () =>
  adminRequest<EmailDomains>("/email-domains");

export const fetchFlexibeeForms = () =>
  adminRequest<FlexibeeForms>("/flexibee-forms");

export const fetchProductGroups = () =>
  adminRequest<ProductGroup[]>("/product-groups");

export type AdminOverview = {
  warehouseId: string | null;
  warehouseName: string | null;
  ruleCount: number;
  total: number;
  lowStock: number;
  outOfStock: number;
  criticalItems: Array<{
    id: string;
    sku: string;
    name: string;
    stock: number;
  }>;
  groups: Array<{ name: string; count: number; share: number }>;
  flexibeeOk: boolean;
  databaseOk: boolean;
};

/** Mirrors `StoredCustomer` returned by `GET /admin/customers` in apps/api. */
export type AdminCustomer = {
  id: string;
  createdAt: string;
  status: "pending" | "approved" | "rejected";
  verification: "verified" | "pending";
  companyName: string;
  companyAddress: string;
  ico: string | null;
  vatId: string | null;
  countryCode: string;
  deliveryAddress: string;
  contactName: string;
  position: string;
  email: string;
  phone: string;
  activity: string;
  annualVolume: string;
  wantsSamples: boolean;
  flexibeeId: string | null;
  flexibeeMatch: "none" | "email_claimed" | "review";
  hasAccount: boolean;
  account: { email: string; emailVerified: boolean } | null;
  autoLinkSafe: boolean;
  approvedAt: string | null;
  /** Only on the answer to an approval: the customer was told by e-mail. */
  emailSent?: boolean;
};

export const fetchCustomers = () => adminRequest<AdminCustomer[]>("/customers");

/** `flexibeeId` confirms the link, `createNew` asks for a new Flexibee record instead. */
export type ApprovalChoice = { flexibeeId?: string; createNew?: boolean };

export const decideCustomer = (
  id: string,
  decision: "approve" | "reject",
  choice: ApprovalChoice = {},
) =>
  adminRequest<AdminCustomer>(
    `/customers/${encodeURIComponent(id)}/${decision}`,
    { method: "POST", body: JSON.stringify(choice) },
  );

/** Mirrors `StoredOrder` returned by `GET /admin/orders` in apps/api. */
export type AdminOrder = {
  id: string;
  number: string;
  customerId: string;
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
  flexibeeStatus: "pending" | "sent" | "failed";
  flexibeeId: string | null;
  flexibeeError: string | null;
};

export const fetchAdminOrders = () => adminRequest<AdminOrder[]>("/orders");

export const resendAdminOrder = (id: string) =>
  adminRequest<AdminOrder>(`/orders/${encodeURIComponent(id)}/resend`, {
    method: "POST",
  });

export const fetchOverview = () => adminRequest<AdminOverview>("/overview");

export type AdminProductFilter = "all" | "low" | "out" | "hidden";

/** Mirrors `AdminProduct` returned by `GET /admin/products` in apps/api. */
export type AdminProduct = {
  id: string;
  sku: string;
  name: string;
  unitPrice: number;
  currency: "CZK";
  unit: string | null;
  stock: number;
  stockStatus: "in_stock" | "low_stock" | "out_of_stock";
  group: string | null;
  minOrder: number | null;
  width: string | null;
  weight: string | null;
  composition: string | null;
  ean: string | null;
  imageUrl: string | null;
  minStock: number | null;
  visibleForWeb: boolean;
};

export type AdminProductPage = {
  items: AdminProduct[];
  total: number;
  limit: number;
  start: number;
  counts: Record<AdminProductFilter, number>;
  kpis: {
    totalSku: number;
    hiddenForWeb: number;
    lowStock: number;
    outOfStock: number;
    stockValue: number;
  };
};

export type AdminProductQuery = {
  q?: string;
  filter?: AdminProductFilter;
  group?: string;
  start?: number;
  limit?: number;
};

/** Product list for the admin Products page. Filters and paging go to the API. */
export const fetchAdminProducts = (query: AdminProductQuery) => {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "") {
      params.set(key, String(value));
    }
  }
  const qs = params.toString();
  return adminRequest<AdminProductPage>(`/products${qs ? `?${qs}` : ""}`);
};

/** Mirrors `SearchOverview` returned by `GET /admin/searches` in apps/api. */
export type AdminSearchOverview = {
  days: number;
  topQueries: Array<{ query: string; count: number; emptyCount: number }>;
  recent: Array<{
    id: string;
    createdAt: string;
    query: string;
    total: number;
    tier: "anonymous" | "pending" | "approved";
    companyName: string | null;
    contactName: string | null;
    email: string | null;
  }>;
};

export const fetchSearches = (days = 30) =>
  adminRequest<AdminSearchOverview>(`/searches?days=${days}`);

/** Mirrors `StoredLog` returned by `GET /admin/logs` in apps/api. */
export type AdminLog = {
  id: string;
  createdAt: string;
  direction: "in" | "out";
  method: string;
  url: string;
  status: number | null;
  durationMs: number;
  requestBody: string | null;
  responseBody: string | null;
  ip: string | null;
  error: string | null;
};

export type AdminLogPage = { items: AdminLog[]; nextBefore: string | null };

export type AdminLogQuery = {
  direction?: "in" | "out";
  outcome?: "ok" | "error";
  q?: string;
  before?: string;
};

/** Traffic log: requests the API received and its calls to Flexibee. */
export const fetchAdminLogs = (query: AdminLogQuery) => {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value) {
      params.set(key, value);
    }
  }
  const qs = params.toString();
  return adminRequest<AdminLogPage>(`/logs${qs ? `?${qs}` : ""}`);
};
