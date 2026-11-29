/**
 * Labels (štítky) of a product. Two kinds:
 * - `USP_DETAIL_<NAME>` labels are the three USP items under the photos. Their
 *   text is the label's name (`nazev`) in the Flexibee label dictionary.
 * - `DETAIL_<NAME>` labels are the spec boxes (e.g. Materiál: 100% bavlněný
 *   ranforce). The label name is the title and the description is the value.
 * - other labels are shown as tags or photo badges. A label with a dictionary
 *   entry shows its name and icon; without one it shows its code.
 *
 * The icon is the SVG markup stored in the label's note (`poznam`). It is sent
 * to the page as an image data URL, so the browser never runs its scripts.
 */

export const USP_PREFIX = "USP_DETAIL_";
/** `DETAIL_<NAME>` labels are spec boxes: the label name is the title, its description the value. */
export const DETAIL_PREFIX = "DETAIL_";

/** Icons above this size are ignored. */
export const MAX_ICON_BYTES = 100_000;

/** `<symbol viewBox="…">…</symbol>`: the icon sprite used by most SVG libraries. */
const SYMBOL_PATTERN =
  /<symbol\b[^>]*?viewBox="([^"]+)"[^>]*>([\s\S]*?)<\/symbol>/i;
/** A plain `<svg …>…</svg>` root element. */
const SVG_PATTERN = /<svg\b[\s\S]*?<\/svg>/i;

export type LabelDefinition = {
  code: string;
  name: string | null;
  description: string | null;
  iconDataUrl: string | null;
};

/** A label as the detail page shows it. */
export type ProductLabel = LabelDefinition & {
  /** True when the label has a dictionary entry in Flexibee. */
  defined: boolean;
};

export const isUspLabel = (code: string): boolean =>
  code.startsWith(USP_PREFIX);

/** `USP_DETAIL_*` does not start with `DETAIL_`, so the two kinds never overlap. */
export const isDetailLabel = (code: string): boolean =>
  code.startsWith(DETAIL_PREFIX);

export const toLabelDefinitions = (
  rows: Record<string, unknown>[],
): Map<string, LabelDefinition> => {
  const definitions = new Map<string, LabelDefinition>();
  for (const row of rows) {
    const code = String(row.kod ?? "").trim();
    if (code === "") {
      continue;
    }
    definitions.set(code, {
      code,
      name: nullableText(row.nazev),
      description: nullableText(row.popis),
      iconDataUrl: svgIconDataUrl(row.poznam),
    });
  }
  return definitions;
};

/**
 * Standalone SVG data URL for the icon in a label note, or null when the note
 * has no usable SVG or the icon is too big. The note may hold an icon sprite
 * (`<symbol>`) or a plain `<svg>`; comments and the sprite wrapper are dropped.
 */
export const svgIconDataUrl = (note: unknown): string | null => {
  const text = String(note ?? "");
  const symbol = SYMBOL_PATTERN.exec(text);
  const svg = symbol
    ? `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${symbol[1]}">${symbol[2]}</svg>`
    : SVG_PATTERN.exec(text)?.[0];
  if (!svg) {
    return null;
  }
  const data = Buffer.from(svg, "utf8");
  if (data.length > MAX_ICON_BYTES) {
    return null;
  }
  return `data:image/svg+xml;base64,${data.toString("base64")}`;
};

export const toProductLabel = (
  code: string,
  definitions: Map<string, LabelDefinition>,
): ProductLabel => {
  const definition = definitions.get(code);
  return {
    code,
    name: definition?.name ?? code,
    description: definition?.description ?? null,
    iconDataUrl: definition?.iconDataUrl ?? null,
    defined: definition !== undefined,
  };
};

const nullableText = (value: unknown): string | null => {
  const text = String(value ?? "").trim();
  return text === "" ? null : text;
};
