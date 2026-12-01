import { BadRequestException } from "@nestjs/common";
import {
  DEFAULT_CHECKOUT_SETTINGS,
  parseCheckoutSettings,
  storedCheckoutSettings,
} from "./checkout-settings";

const valid = {
  shipping: [
    {
      code: "PPL",
      label: "PPL Firemní",
      description: "Do 48 hod.",
      price: 149,
    },
    { code: "OSOBNE", label: "Vlastní odběr", description: "", price: 0 },
  ],
  payment: [{ code: "PREVOD", label: "Převodem", description: "Faktura" }],
  freeShippingFrom: 5000,
  orderType: "OBP-ESHOP",
};

describe("parseCheckoutSettings", () => {
  it("accepts a complete setting", () => {
    expect(parseCheckoutSettings(valid)).toEqual(valid);
  });

  it("treats missing parts as nothing offered", () => {
    expect(parseCheckoutSettings({})).toEqual(DEFAULT_CHECKOUT_SETTINGS);
  });

  it("keeps Flexibee codes with spaces and diacritics", () => {
    const result = parseCheckoutSettings({
      shipping: [{ code: "ČESKÁ POŠTA", label: "Pošta", price: 99 }],
    });
    expect(result.shipping[0]?.code).toBe("ČESKÁ POŠTA");
  });

  it("falls back to the standard order type and rejects a bad one", () => {
    expect(parseCheckoutSettings({}).orderType).toBe("OBP");
    expect(() => parseCheckoutSettings({ orderType: "<x>" })).toThrow(
      BadRequestException,
    );
    expect(() => parseCheckoutSettings({ orderType: " " })).toThrow(
      BadRequestException,
    );
  });

  it("an empty or zero free limit means delivery is never free", () => {
    expect(
      parseCheckoutSettings({ freeShippingFrom: 0 }).freeShippingFrom,
    ).toBeNull();
    expect(
      parseCheckoutSettings({ freeShippingFrom: null }).freeShippingFrom,
    ).toBeNull();
  });

  it.each([
    ["a negative price", { shipping: [{ code: "A", label: "A", price: -1 }] }],
    ["a text price", { shipping: [{ code: "A", label: "A", price: "5" }] }],
    ["a missing label", { shipping: [{ code: "A", label: " ", price: 1 }] }],
    [
      "a code twice",
      {
        shipping: [
          { code: "A", label: "A", price: 1 },
          { code: "A", label: "B", price: 2 },
        ],
      },
    ],
    ["markup in a code", { shipping: [{ code: "<b>", label: "A", price: 1 }] }],
    ["a negative free limit", { freeShippingFrom: -5 }],
    ["a text free limit", { freeShippingFrom: "5000" }],
    ["a payment without a code", { payment: [{ label: "Převod" }] }],
    ["a list that is not a list", { shipping: "PPL" }],
  ])("rejects %s", (_name, body) => {
    expect(() => parseCheckoutSettings(body)).toThrow(BadRequestException);
  });

  it("rejects something that is not an object", () => {
    expect(() => parseCheckoutSettings(null)).toThrow(BadRequestException);
    expect(() => parseCheckoutSettings([])).toThrow(BadRequestException);
  });
});

describe("storedCheckoutSettings", () => {
  it("falls back to nothing offered for unreadable values", () => {
    expect(storedCheckoutSettings({ shipping: "x" })).toEqual(
      DEFAULT_CHECKOUT_SETTINGS,
    );
    expect(storedCheckoutSettings(undefined)).toEqual(
      DEFAULT_CHECKOUT_SETTINGS,
    );
  });
});
