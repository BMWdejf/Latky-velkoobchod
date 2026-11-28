import { BadRequestException } from "@nestjs/common";
import {
  DEFAULT_PRODUCT_TEMPLATE_SETTINGS,
  parseProductTemplates,
  storedProductTemplates,
  templateForStockType,
} from "./product-templates";

describe("templateForStockType", () => {
  it("uses the mapped template for a known stock type", () => {
    expect(
      templateForStockType(
        "typZasoby.material",
        DEFAULT_PRODUCT_TEMPLATE_SETTINGS,
      ),
    ).toBe("fabric");
  });

  it("falls back to the default template for other or missing types", () => {
    expect(
      templateForStockType(
        "typZasoby.sluzba",
        DEFAULT_PRODUCT_TEMPLATE_SETTINGS,
      ),
    ).toBe("bed-linen");
    expect(templateForStockType(null, DEFAULT_PRODUCT_TEMPLATE_SETTINGS)).toBe(
      "bed-linen",
    );
  });
});

describe("parseProductTemplates", () => {
  it("accepts a valid default and mapping", () => {
    expect(
      parseProductTemplates({
        defaultTemplate: "fabric",
        byStockType: { "typZasoby.zbozi": "bed-linen" },
      }),
    ).toEqual({
      defaultTemplate: "fabric",
      byStockType: { "typZasoby.zbozi": "bed-linen" },
    });
  });

  it("rejects an unknown template", () => {
    expect(() =>
      parseProductTemplates({ defaultTemplate: "gallery", byStockType: {} }),
    ).toThrow(BadRequestException);
    expect(() =>
      parseProductTemplates({
        defaultTemplate: "fabric",
        byStockType: { "typZasoby.material": "gallery" },
      }),
    ).toThrow(BadRequestException);
  });

  it("rejects a malformed stock type code", () => {
    expect(() =>
      parseProductTemplates({
        defaultTemplate: "fabric",
        byStockType: { Materiál: "fabric" },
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
