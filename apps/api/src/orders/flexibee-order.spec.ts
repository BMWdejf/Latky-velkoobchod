import { buildFlexibeeOrder, externalId } from "./flexibee-order";

const order = {
  number: "VO-2026-0042",
  note: "Prosím zavolat před doručením",
  shippingCode: "PPL",
  shippingLabel: "PPL Firemní",
  shippingNet: 149,
  paymentCode: "PREVOD",
  items: [
    { productId: "168", quantity: 20, unitPrice: 185 },
    { productId: "170", quantity: 10, unitPrice: 690 },
  ],
};
const target = { firmaId: "13494", orderType: "OBP-ESHOP", warehouseId: null };

describe("buildFlexibeeOrder", () => {
  it("writes the order for the company of the customer with the chosen forms and type", () => {
    const record = buildFlexibeeOrder(order, target);
    expect(record).toMatchObject({
      typDokl: "code:OBP-ESHOP",
      firma: "13494",
      formaDopravy: "code:PPL",
      formaUhrady: "code:PREVOD",
      poznam: "Prosím zavolat před doručením",
      "external-ids": ["ext:B2B-ORDER:VO-2026-0042"],
    });
    expect(record.popis).toBe("Objednávka z B2B portálu VO-2026-0042");
  });

  it("refers to records by plain numeric ids, which is what Flexibee accepts", () => {
    const record = buildFlexibeeOrder(order, target) as {
      firma: string;
      polozkyDokladu: Array<{ cenik?: string }>;
    };
    expect(record.firma).not.toMatch(/^id:/);
    expect(record.polozkyDokladu[0]?.cenik).toBe("168");
  });

  it("writes catalog lines with the price without VAT, the quantity and the delivery as an extra line", () => {
    const { polozkyDokladu } = buildFlexibeeOrder(order, target) as {
      polozkyDokladu: Array<Record<string, unknown>>;
    };
    expect(polozkyDokladu).toHaveLength(3);
    expect(polozkyDokladu[0]).toEqual({
      cenik: "168",
      mnozMj: 20,
      cenaMj: 185,
      typPolozkyK: "typPolozky.katalog",
      typCenyDphK: "typCeny.bezDph",
    });
    expect(polozkyDokladu[2]).toMatchObject({
      nazev: "Doprava – PPL Firemní",
      mnozMj: 1,
      cenaMj: 149,
      typPolozkyK: "typPolozky.obecny",
    });
  });

  it("adds no delivery line for free delivery and no note when there is none", () => {
    const record = buildFlexibeeOrder(
      { ...order, shippingNet: 0, note: "" },
      target,
    ) as { polozkyDokladu: unknown[]; poznam?: string };
    expect(record.polozkyDokladu).toHaveLength(2);
    expect(record).not.toHaveProperty("poznam");
  });

  it("gives every stock line the warehouse when one is selected", () => {
    const { polozkyDokladu } = buildFlexibeeOrder(order, {
      ...target,
      warehouseId: "38",
    }) as { polozkyDokladu: Array<{ sklad?: string }> };
    expect(polozkyDokladu[0]?.sklad).toBe("38");
    expect(polozkyDokladu[1]?.sklad).toBe("38");
    expect(polozkyDokladu[2]).not.toHaveProperty("sklad");
  });

  it("leaves the forms out when the shop offers none", () => {
    const record = buildFlexibeeOrder(
      { ...order, shippingCode: null, paymentCode: null },
      target,
    );
    expect(record).not.toHaveProperty("formaDopravy");
    expect(record).not.toHaveProperty("formaUhrady");
  });
});

describe("externalId", () => {
  it("is stable, so sending the same order again updates it", () => {
    expect(externalId("VO-2026-0042")).toBe("ext:B2B-ORDER:VO-2026-0042");
  });
});
