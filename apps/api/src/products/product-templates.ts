import { BadRequestException } from "@nestjs/common";

/**
 * Detail page templates. The web app renders the template by this key, so
 * adding a template means adding it here and a component in apps/www.
 */
export const PRODUCT_TEMPLATES = ["fabric", "bed-linen"] as const;
export type ProductTemplate = (typeof PRODUCT_TEMPLATES)[number];

/** Used for products whose group has no template and for an unset default. */
export const DEFAULT_PRODUCT_TEMPLATE: ProductTemplate = "bed-linen";

/** Code of a goods group (`skupZboz`) without the `code:` prefix, e.g. `LATKY`. */
// biome-ignore lint/suspicious/noControlCharactersInRegex: control characters are rejected on purpose
export const GROUP_CODE = /^[^\s\u0000-\u001f]{1,60}$/;

export type ProductTemplateSettings = {
  defaultTemplate: ProductTemplate;
  /** Goods group code (`skupZboz`) -> template. Groups not listed use `defaultTemplate`. */
  byGroup: Record<string, ProductTemplate>;
};

export const DEFAULT_PRODUCT_TEMPLATE_SETTINGS: ProductTemplateSettings = {
  defaultTemplate: DEFAULT_PRODUCT_TEMPLATE,
  byGroup: {},
};

/** Picks the template for a product's goods group. */
export const templateForGroup = (
  group: string | null,
  settings: ProductTemplateSettings,
): ProductTemplate =>
  (group !== null && Object.hasOwn(settings.byGroup, group)
    ? settings.byGroup[group]
    : undefined) ?? settings.defaultTemplate;

export const isProductTemplate = (value: unknown): value is ProductTemplate =>
  typeof value === "string" &&
  (PRODUCT_TEMPLATES as readonly string[]).includes(value);

/**
 * Validates the template settings from the admin. Throws 400 for unknown
 * templates or malformed group codes. Stored values are read leniently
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

  const raw = source.byGroup ?? {};
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    throw new BadRequestException("byGroup must be an object");
  }

  const byGroup: Record<string, ProductTemplate> = {};
  for (const [code, template] of Object.entries(raw)) {
    if (!GROUP_CODE.test(code)) {
      throw new BadRequestException(
        `Group code "${code}" must be a goods group code without spaces`,
      );
    }
    if (!isProductTemplate(template)) {
      throw new BadRequestException(
        `Template for "${code}" must be one of: ${PRODUCT_TEMPLATES.join(", ")}`,
      );
    }
    byGroup[code] = template;
  }

  return { defaultTemplate: source.defaultTemplate, byGroup };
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
