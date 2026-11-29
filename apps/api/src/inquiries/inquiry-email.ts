import type { InquiryInput } from "./inquiry";
import type { InquirySettings } from "./inquiry-settings";

export type InquiryEmailConfig = {
  apiKey: string;
  from: string;
  to: string;
};

/** E-mail settings, or null when sending is not configured (key, sender and recipient are needed). */
export const loadInquiryEmailConfig = (
  settings: Pick<InquirySettings, "resendApiKey" | "emailFrom" | "emailTo">,
): InquiryEmailConfig | null =>
  settings.resendApiKey && settings.emailFrom && settings.emailTo
    ? {
        apiKey: settings.resendApiKey,
        from: settings.emailFrom,
        to: settings.emailTo,
      }
    : null;

const KIND_LABEL = { poptavka: "Nezávazná poptávka", dotaz: "Dotaz" } as const;

/** Plain text only, so nothing the customer typed can act as markup. */
export const buildInquiryEmail = (
  inquiry: InquiryInput,
  product: { name: string; sku: string },
): { subject: string; text: string } => ({
  subject: `${KIND_LABEL[inquiry.kind]}: ${product.name}`.replace(
    /[\r\n]+/g,
    " ",
  ),
  text: [
    `${KIND_LABEL[inquiry.kind]} k produktu ${product.name} (${product.sku})`,
    "",
    `Jméno: ${inquiry.name}`,
    `Telefon: ${inquiry.phone}`,
    `E-mail: ${inquiry.email}`,
    "",
    inquiry.message,
  ].join("\n"),
});

/** Sends the e-mail through Resend. Returns false on any failure. */
export const sendInquiryEmail = async (
  config: InquiryEmailConfig,
  inquiry: InquiryInput,
  product: { name: string; sku: string },
): Promise<boolean> => {
  const { subject, text } = buildInquiryEmail(inquiry, product);
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: config.from,
        to: [config.to],
        reply_to: inquiry.email,
        subject,
        text,
      }),
      signal: AbortSignal.timeout(8_000),
    });
    return response.ok;
  } catch {
    return false;
  }
};
