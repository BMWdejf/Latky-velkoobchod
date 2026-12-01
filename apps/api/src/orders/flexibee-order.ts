/** What an order needs to be written to Flexibee as a received order (`objednavka-prijata`). */
export type OrderForFlexibee = {
  number: string;
  /** Note of the customer. */
  note: string;
  shippingCode: string | null;
  shippingLabel: string | null;
  shippingNet: number;
  paymentCode: string | null;
  items: Array<{ productId: string; quantity: number; unitPrice: number }>;
};

export type FlexibeeOrderTarget = {
  /** Flexibee address book id of the customer's company. */
  firmaId: string;
  /** `kod` of the document type (`typ-objednavky-prijate`). */
  orderType: string;
  /** Warehouse id for the stock items; null = none (Flexibee then needs none for the items). */
  warehouseId: string | null;
};

/** `ext:` reference of the order: writing the same order again updates it, it never duplicates. */
export const externalId = (number: string): string => `ext:B2B-ORDER:${number}`;

/**
 * The `objednavka-prijata` record for Flexibee. References to records are
 * plain numeric ids (verified against Flexibee: `id:` prefixes are refused),
 * forms and the document type go by `code:`. Prices are without VAT; the
 * delivery is an extra general line.
 */
export const buildFlexibeeOrder = (
  order: OrderForFlexibee,
  target: FlexibeeOrderTarget,
): Record<string, unknown> => ({
  "external-ids": [externalId(order.number)],
  typDokl: `code:${target.orderType}`,
  firma: target.firmaId,
  ...(order.shippingCode ? { formaDopravy: `code:${order.shippingCode}` } : {}),
  ...(order.paymentCode ? { formaUhrady: `code:${order.paymentCode}` } : {}),
  popis: `Objednávka z B2B portálu ${order.number}`,
  ...(order.note ? { poznam: order.note } : {}),
  polozkyDokladu: [
    ...order.items.map((item) => ({
      cenik: item.productId,
      ...(target.warehouseId ? { sklad: target.warehouseId } : {}),
      mnozMj: item.quantity,
      cenaMj: item.unitPrice,
      typPolozkyK: "typPolozky.katalog",
      typCenyDphK: "typCeny.bezDph",
    })),
    ...(order.shippingNet > 0
      ? [
          {
            nazev:
              `Doprava – ${order.shippingLabel ?? order.shippingCode ?? ""}`.trim(),
            mnozMj: 1,
            cenaMj: order.shippingNet,
            typPolozkyK: "typPolozky.obecny",
            typCenyDphK: "typCeny.bezDph",
          },
        ]
      : []),
  ],
});
