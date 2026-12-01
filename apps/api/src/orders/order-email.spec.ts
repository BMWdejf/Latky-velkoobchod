import { buildOrderEmail } from "./order-email";

const order = {
  number: "VO-2026-0042",
  companyName: "Auto Palace\nButovice s.r.o.",
  contactName: "Eliška Dvořáková",
  email: "nakup@firma.cz",
  phone: "+420777456123",
  lines: [{ name: "Teplákovina", quantity: 20, unit: "m", lineTotal: 3700 }],
  shippingLabel: "PPL Firemní",
  shippingNet: 0,
  paymentLabel: "Převodem",
  net: 3700,
  vat: 777,
  gross: 4477,
  note: "Zavolat\npřed doručením",
};

describe("buildOrderEmail", () => {
  it("confirms the order to the customer with the lines, delivery and totals", () => {
    const { subject, text } = buildOrderEmail(order, "customer");
    expect(subject).toBe("Potvrzení objednávky VO-2026-0042");
    expect(text).toContain("Dobrý den, Eliška Dvořáková");
    expect(text).toContain("Teplákovina: 20 m");
    expect(text).toContain("Doprava (PPL Firemní): zdarma");
    expect(text).toMatch(/Celkem s DPH: 4\s477 Kč/);
  });

  it("tells the shop who ordered and how to reach them", () => {
    const { subject, text } = buildOrderEmail(order, "shop");
    expect(subject).toBe(
      "Nová objednávka VO-2026-0042: Auto Palace Butovice s.r.o.",
    );
    expect(text).toContain("nakup@firma.cz, +420777456123");
  });

  it("keeps typed text on one line so it cannot add headers or lines", () => {
    const { subject, text } = buildOrderEmail(order, "shop");
    expect(subject).not.toMatch(/[\r\n]/);
    expect(text).toContain("Poznámka: Zavolat před doručením");
  });
});
