import { BadRequestException } from "@nestjs/common";
import {
  DEFAULT_PRODUCT_TEMPLATE_SETTINGS,
  parseProductTemplates,
  storedProductTemplates,
  templateForGroup,
} from "./product-templates";

const settings = {
  defaultTemplate: "bed-linen",
  byGroup: { LATKY: "fabric" },
} as const;

describe("templateForGroup", () => {
  it("uses the mapped template for a known group", () => {
    expect(templateForGroup("LATKY", settings)).toBe("fabric");
  });

  it("falls back to the default template for other or missing groups", () => {
    expect(templateForGroup("POVLECENI", settings)).toBe("bed-linen");
    expect(templateForGroup(null, settings)).toBe("bed-linen");
    expect(templateForGroup("LATKY", DEFAULT_PRODUCT_TEMPLATE_SETTINGS)).toBe(
      "bed-linen",
    );
  });

  it("ignores inherited object keys", () => {
    expect(templateForGroup("constructor", settings)).toBe("bed-linen");
  });
});

describe("parseProductTemplates", () => {
  it("accepts a valid default and mapping", () => {
    expect(
      parseProductTemplates({
        defaultTemplate: "fabric",
        byGroup: { POVLECENI: "bed-linen" },
      }),
    ).toEqual({
      defaultTemplate: "fabric",
      byGroup: { POVLECENI: "bed-linen" },
    });
  });

  it("rejects an unknown template", () => {
    expect(() =>
      parseProductTemplates({ defaultTemplate: "gallery", byGroup: {} }),
    ).toThrow(BadRequestException);
    expect(() =>
      parseProductTemplates({
        defaultTemplate: "fabric",
        byGroup: { LATKY: "gallery" },
      }),
    ).toThrow(BadRequestException);
  });

  it("rejects a malformed group code", () => {
    expect(() =>
      parseProductTemplates({
        defaultTemplate: "fabric",
        byGroup: { "dva slova": "fabric" },
      }),
    ).toThrow(BadRequestException);
  });
});

describe("storedProductTemplates", () => {
  it("falls back to defaults for unreadable values", () => {
    expect(storedProductTemplates({ defaultTemplate: "x" })).toEqual(
      DEFAULT_PRODUCT_TEMPLATE_SETTINGS,
    );
  });
});
