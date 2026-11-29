import {
  isDetailLabel,
  isUspLabel,
  MAX_ICON_BYTES,
  svgIconDataUrl,
  toLabelDefinitions,
  toProductLabel,
} from "./product-labels";

describe("product labels", () => {
  it("recognises USP labels by prefix", () => {
    expect(isUspLabel("USP_DETAIL_VZORKY")).toBe(true);
    expect(isUspLabel("OEKOTEX")).toBe(false);
  });

  it("tells spec labels from USP labels", () => {
    expect(isDetailLabel("DETAIL_MATERIAL")).toBe(true);
    expect(isDetailLabel("USP_DETAIL_VZORKY")).toBe(false);
    expect(isUspLabel("DETAIL_MATERIAL")).toBe(false);
  });

  it("reads name, description and the SVG from the note", () => {
    const definitions = toLabelDefinitions([
      {
        kod: "OEKOTEX",
        nazev: "OEKO-TEX® STANDARD 100",
        popis: "",
        poznam: "text <svg viewBox='0 0 1 1'><path d='M0 0'/></svg> konec",
      },
      {
        kod: "USP_DETAIL_VZORKY",
        nazev: "Vzorky zdarma",
        popis: null,
        poznam: "",
      },
      { kod: "", nazev: "bez kódu" },
    ]);
    const oeko = definitions.get("OEKOTEX");
    expect(oeko?.name).toBe("OEKO-TEX® STANDARD 100");
    expect(oeko?.description).toBeNull();
    expect(oeko?.iconDataUrl).toBe(
      `data:image/svg+xml;base64,${Buffer.from("<svg viewBox='0 0 1 1'><path d='M0 0'/></svg>").toString("base64")}`,
    );
    expect(definitions.get("USP_DETAIL_VZORKY")?.iconDataUrl).toBeNull();
    expect(definitions.has("")).toBe(false);
  });

  it("falls back to the code for a label without a dictionary entry", () => {
    expect(toProductLabel("BAVLNA", new Map())).toEqual({
      code: "BAVLNA",
      name: "BAVLNA",
      description: null,
      iconDataUrl: null,
      defined: false,
    });
  });

  it("extracts the symbol of an icon sprite as a standalone SVG", () => {
    const note = `<!-- credit -->
<svg style="display:none"><symbol viewBox="0 0 24 24" id="x"><path d="M1 1"/></symbol></svg>
<svg aria-hidden="true"><use href="#x" /></svg>`;
    const url = svgIconDataUrl(note) ?? "";
    const svg = Buffer.from(url.split(",")[1] ?? "", "base64").toString("utf8");
    expect(svg).toBe(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M1 1"/></svg>',
    );
  });

  it("returns no icon when the note has no SVG or it is too big", () => {
    expect(svgIconDataUrl("jen text")).toBeNull();
    expect(
      svgIconDataUrl(`<svg>${"a".repeat(MAX_ICON_BYTES)}</svg>`),
    ).toBeNull();
  });
});
