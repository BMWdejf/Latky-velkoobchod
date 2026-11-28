import { BadRequestException } from "@nestjs/common";

/**
 * Detail page templates. The web app renders the template by this key, so
 * adding a template means adding it here and a component in apps/www.
 */
export const PRODUCT_TEMPLATES = ["fabric", "bed-linen"] as const;
export type ProductTemplate = (typeof PRODUCT_TEMPLATES)[number];

/** Used for products whose stock type has no template and for an unset default. */
export const DEFAULT_PRODUCT_TEMPLATE: ProductTemplate = "bed-linen";

/** Flexibee select code of the stock type, e.g. `typZasoby.material`. */
export const STOCK_TYPE_CODE = /^typZasoby\.[A-Za-z0-9_.-]{1,60}$/;

export type ProductTemplateSettings = {
  defaultTemplate: ProductTemplate;
  /** Stock type code -> template. Types not listed use `defaultTemplate`. */
  byStockType: Record<string, ProductTemplate>;
};

export const DEFAULT_PRODUCT_TEMPLATE_SETTINGS: ProductTemplateSettings = {
  defaultTemplate: DEFAULT_PRODUCT_TEMPLATE,
  // "Materiál" is shown with the fabric template.
  byStockType: { "typZasoby.material": "fabric" },
};

/** Picks the template for a product's stock type. */
export const templateForStockType = (
  stockType: string | null,
  settings: ProductTemplateSettings,
): ProductTemplate =>
  (stockType !== null ? settings.byStockType[stockType] : undefined) ??
  settings.defaultTemplate;

export const isProductTemplate = (value: unknown): value is ProductTemplate =>
  typeof value === "string" &&
  (PRODUCT_TEMPLATES as readonly string[]).includes(value);

/**
 * Validates the template settings from the admin. Throws 400 for unknown
 * templates or malformed stock type codes. Stored values are read leniently
 * by `storedProductTemplates`.
 */
export const parseProductTemplates = (
  value: unknown,
): ProductTemplateSettings => {
  if (typeof value !== "object" || value === null) {
    throw new BadRequestException("productTemplates must be an object");
  }
  const source = value as Partial<
    Record<keyof ProductTemplateSettings, unknown>
  >;

  if (!isProductTemplate(source.defaultTemplate)) {
    throw new BadRequestException(
      `defaultTemplate must be one of: ${PRODUCT_TEMPLATES.join(", ")}`,
    );
  }

  const raw = source.byStockType ?? {};
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    throw new BadRequestException("byStockType must be an object");
  }

  const byStockType: Record<string, ProductTemplate> = {};
  for (const [code, template] of Object.entries(raw)) {
    if (!STOCK_TYPE_CODE.test(code)) {
      throw new BadRequestException(
        `Stock type code "${code}" must look like typZasoby.material`,
      );
    }
    if (!isProductTemplate(template)) {
      throw new BadRequestException(
        `Template for "${code}" must be one of: ${PRODUCT_TEMPLATES.join(", ")}`,
      );
    }
    byStockType[code] = template;
  }

  return { defaultTemplate: source.defaultTemplate, byStockType };
};

/** Stored settings were validated on save; unreadable parts fall back to defaults. */
export const storedProductTemplates = (
  value: unknown,
): ProductTemplateSettings => {
  try {
    return parseProductTemplates(value);
  } catch {
    return DEFAULT_PRODUCT_TEMPLATE_SETTINGS;
  }
};
