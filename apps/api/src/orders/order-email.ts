import { loadApprovalEmailConfig } from "../customers/approval-email";

export { loadApprovalEmailConfig as loadOrderEmailConfig };

type EmailOrder = {
  number: string;
  companyName: string;
  contactName: string;
  email: string;
  phone: string;
  lines: Array<{
    name: string;
    quantity: number;
    unit: string | null;
    lineTotal: number;
  }>;
  shippingLabel: string | null;
  shippingNet: number;
  paymentLabel: string | null;
  net: number;
  vat: number;
  gross: number;
  note: string;
};

const money = (value: number): string =>
  `${new Intl.NumberFormat("cs-CZ", { maximumFractionDigits: 2 }).format(value)} Kč`;

const oneLine = (value: string): string => value.replace(/[\r\n]+/g, " ");

/** Plain text only, so nothing the customer typed can act as markup. */
export const buildOrderEmail = (
  order: EmailOrder,
  audience: "customer" | "shop",
): { subject: string; text: string } => {
  const lines = order.lines.map(
    (line) =>
      `- ${oneLine(line.name)}: ${line.quantity} ${line.unit ?? "ks"}, ${money(line.lineTotal)} bez DPH`,
  );
  const summary = [
    ...lines,
    ...(order.shippingLabel
      ? [
          `- Doprava (${oneLine(order.shippingLabel)}): ${order.shippingNet === 0 ? "zdarma" : `${money(order.shippingNet)} bez DPH`}`,
        ]
      : []),
    ...(order.paymentLabel ? [`Platba: ${oneLine(order.paymentLabel)}`] : []),
    "",
    `Cena bez DPH: ${money(order.net + order.shippingNet)}`,
    `DPH: ${money(order.vat)}`,
    `Celkem s DPH: ${money(order.gross)}`,
    ...(order.note ? ["", `Poznámka: ${oneLine(order.note)}`] : []),
  ];

  return audience === "customer"
    ? {
        subject: `Potvrzení objednávky ${order.number}`,
        text: [
          `Dobrý den, ${oneLine(order.contactName)},`,
          "",
          `děkujeme za objednávku ${order.number}. Brzy se vám ozveme s potvrzením.`,
          "",
          ...summary,
          "",
          "Látky Velkoobchod",
        ].join("\n"),
      }
    : {
        subject: `Nová objednávka ${order.number}: ${oneLine(order.companyName)}`,
        text: [
          `Firma: ${oneLine(order.companyName)}`,
          `Kontakt: ${oneLine(order.contactName)}, ${order.email}, ${order.phone}`,
          "",
          ...summary,
        ].join("\n"),
      };
};

/** Sends one e-mail through Resend. Returns false on any failure. */
export const sendOrderEmail = async (
  config: { apiKey: string; from: string },
  to: string,
  message: { subject: string; text: string },
): Promise<boolean> => {
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ from: config.from, to: [to], ...message }),
      signal: AbortSignal.timeout(8_000),
    });
    return response.ok;
  } catch {
    return false;
  }
};
