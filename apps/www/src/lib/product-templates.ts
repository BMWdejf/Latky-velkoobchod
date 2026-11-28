/**
 * Client-safe template constants. Kept apart from admin-api.ts, which imports
 * "server-only" and cannot be used in client components.
 */

/** Detail page templates. Keep in sync with `PRODUCT_TEMPLATES` in apps/api. */
export const PRODUCT_TEMPLATES = ["fabric", "bed-linen"] as const;
export type ProductTemplate = (typeof PRODUCT_TEMPLATES)[number];

export const TEMPLATE_LABELS: Record<ProductTemplate, string> = {
  fabric: "Látky (metráž)",
  "bed-linen": "Povlečení (B2B)",
};

export type ProductTemplateSettings = {
  defaultTemplate: ProductTemplate;
  byStockType: Record<string, ProductTemplate>;
};
