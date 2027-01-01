/**
 * URL slugs for product detail pages (`/<slug>`). The slug comes from the
 * product name with Czech diacritics removed. When two products share a slug,
 * or the slug would clash with a site route, the product id is appended.
 */

/** Top-level web routes. A product slug must not equal one of these. */
export const RESERVED_SLUGS: ReadonlySet<string> = new Set([
  "admin",
  "hledat",
  "health",
  "api",
  "produkt",
  "registrace",
  "prihlaseni",
  "zapomenute-heslo",
  "obnova-hesla",
  "ucet",
  "overeni-emailu",
  "kosik",
  "objednavky",
  "podminky",
  "soukromi",
  "images",
  // Route of the API next to `/products/:slug`.
  "categories",
]);

export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** `Teplákovina 19,8 x 19,8` -> `teplakovina-19-8-x-19-8`. */
export const slugify = (text: string): string => {
  const slug = text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug.length > 0 ? slug : "produkt";
};

/**
 * Slug for each product id. Duplicated or reserved slugs get `-<id>` appended;
 * so do the slugs in `taken`, which belong to the pages of the main categories.
 */
export const uniqueSlugs = (
  products: ReadonlyArray<{ id: string; name: string }>,
  taken: ReadonlySet<string> = new Set(),
): Map<string, string> => {
  const counts = new Map<string, number>();
  for (const product of products) {
    const base = slugify(product.name);
    counts.set(base, (counts.get(base) ?? 0) + 1);
  }

  const slugs = new Map<string, string>();
  for (const product of products) {
    const base = slugify(product.name);
    const clashes =
      (counts.get(base) ?? 0) > 1 ||
      RESERVED_SLUGS.has(base) ||
      taken.has(base);
    slugs.set(product.id, clashes ? `${base}-${product.id}` : base);
  }
  return slugs;
};
