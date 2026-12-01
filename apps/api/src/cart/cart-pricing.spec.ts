import type { CartProduct } from "../products/products.service";
import { priceCart, unitPriceFor, vatRateFor } from "./cart-pricing";

const tep: CartProduct = {
  id: "10",
  slug: "teplakovina",
  sku: "TEP-010",
  name: "Teplákovina Hořčicová",
  unit: "m",
  imageUrl: null,
  unitPrice: 185,
  tiers: [
    { from: 50, price: 170 },
    { from: 100, price: 160 },
  ],
};
const pov: CartProduct = {
  ...tep,
  id: "46",
  sku: "POV-046",
  name: "Povlečení",
  unit: "ks",
  unitPrice: 690,
  tiers: [],
};
const products = new Map([
  ["10", tep],
  ["46", pov],
]);

describe("unitPriceFor", () => {
  it("takes the tier with the highest limit reached, else the base price", () => {
    expect(unitPriceFor(185, tep.tiers, 20)).toBe(185);
    expect(unitPriceFor(185, tep.tiers, 50)).toBe(170);
    expect(unitPriceFor(185, tep.tiers, 99)).toBe(170);
    expect(unitPriceFor(185, tep.tiers, 100)).toBe(160);
  });
});

describe("vatRateFor", () => {
  it("is 21 % in Česko and 0 % (reverse charge) for an EU company with a VAT number", () => {
    expect(vatRateFor({ countryCode: "CZ", vatId: "CZ25689401" })).toBe(21);
    expect(vatRateFor({ countryCode: "SK", vatId: "SK2023456789" })).toBe(0);
    expect(vatRateFor({ countryCode: "SK", vatId: null })).toBe(21);
  });
});

describe("priceCart", () => {
  it("prices every line from the price list and adds VAT to the total", () => {
    const cart = priceCart(
      [
        { productId: "10", quantity: 20, step: 10 },
        { productId: "46", quantity: 10, step: 5 },
      ],
      products,
      21,
    );
    expect(cart.items[0]).toMatchObject({ unitPrice: 185, lineTotal: 3700 });
    expect(cart.items[1]).toMatchObject({ unitPrice: 690, lineTotal: 6900 });
    expect(cart).toMatchObject({
      pieces: 30,
      net: 10600,
      vat: 2226,
      gross: 12826,
      vatRate: 21,
    });
  });

  it("applies the quantity tier to the line and keeps the base price for the discount", () => {
    const cart = priceCart(
      [{ productId: "10", quantity: 100, step: 10 }],
      products,
      21,
    );
    expect(cart.items[0]).toMatchObject({
      unitPrice: 160,
      basePrice: 185,
      lineTotal: 16000,
    });
  });

  it("does not price a product that is no longer offered", () => {
    const cart = priceCart(
      [
        { productId: "10", quantity: 10, step: 10 },
        { productId: "99", quantity: 5, step: 1 },
      ],
      products,
      21,
    );
    expect(cart.items[1]).toMatchObject({ available: false, lineTotal: 0 });
    expect(cart.pieces).toBe(10);
    expect(cart.net).toBe(1850);
  });

  it("charges no VAT under reverse charge", () => {
    const cart = priceCart(
      [{ productId: "46", quantity: 10, step: 5 }],
      products,
      0,
    );
    expect(cart).toMatchObject({ net: 6900, vat: 0, gross: 6900 });
  });

  it("rounds to whole halíře", () => {
    const odd = new Map([
      ["1", { ...tep, id: "1", unitPrice: 0.333, tiers: [] }],
    ]);
    const cart = priceCart([{ productId: "1", quantity: 3, step: 1 }], odd, 21);
    expect(cart.net).toBe(1);
    expect(cart.vat).toBe(0.21);
  });
});

describe("priceCart delivery and payment", () => {
  const checkout = {
    shipping: [
      { code: "PPL", label: "PPL Firemní", description: "", price: 149 },
      { code: "OSOBNE", label: "Vlastní odběr", description: "", price: 0 },
    ],
    payment: [
      { code: "PREVOD", label: "Převodem", description: "" },
      { code: "KARTA", label: "Kartou", description: "" },
    ],
    freeShippingFrom: 5000,
    orderType: "OBP",
  };
  const small = [{ productId: "10", quantity: 10, step: 10 }]; // 1 850 Kč
  const large = [{ productId: "46", quantity: 10, step: 5 }]; // 6 900 Kč

  it("adds the delivery of the first offer and puts VAT on it", () => {
    const cart = priceCart(small, products, 21, checkout);
    expect(cart).toMatchObject({
      net: 1850,
      shippingNet: 149,
      selectedShipping: "PPL",
      selectedPayment: "PREVOD",
      vat: 419.79,
      gross: 2418.79,
    });
  });

  it("uses the delivery and payment the customer picked", () => {
    const cart = priceCart(small, products, 21, checkout, {
      shipping: "OSOBNE",
      payment: "KARTA",
    });
    expect(cart).toMatchObject({
      shippingNet: 0,
      selectedShipping: "OSOBNE",
      selectedPayment: "KARTA",
    });
  });

  it("falls back to the first offer for a code that is not offered", () => {
    const cart = priceCart(small, products, 21, checkout, {
      shipping: "KURYR'; --",
      payment: "x",
    });
    expect(cart).toMatchObject({
      selectedShipping: "PPL",
      selectedPayment: "PREVOD",
    });
  });

  it("makes the delivery free from the limit and says how much is missing below it", () => {
    const below = priceCart(small, products, 21, checkout);
    expect(below.freeShippingMissing).toBe(3150);
    expect(below.shippingOptions.map((o) => o.price)).toEqual([149, 0]);

    const above = priceCart(large, products, 21, checkout);
    expect(above).toMatchObject({ shippingNet: 0, freeShippingMissing: null });
    expect(above.shippingOptions.map((o) => o.price)).toEqual([0, 0]);
  });

  it("charges no delivery for an empty cart and nothing is missing", () => {
    const cart = priceCart([], products, 21, checkout);
    expect(cart).toMatchObject({
      shippingNet: 0,
      gross: 0,
      freeShippingMissing: null,
    });
  });

  it("offers nothing when the shop has not set it up", () => {
    const cart = priceCart(small, products, 21);
    expect(cart).toMatchObject({
      shippingNet: 0,
      selectedShipping: null,
      selectedPayment: null,
      shippingOptions: [],
      paymentOptions: [],
    });
  });
});
