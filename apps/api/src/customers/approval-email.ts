export type ApprovalEmailConfig = { apiKey: string; from: string };

/** Sending needs a Resend key and a sender; the recipient is the customer. */
export const loadApprovalEmailConfig = (settings: {
  resendApiKey: string;
  emailFrom: string;
}): ApprovalEmailConfig | null =>
  settings.resendApiKey && settings.emailFrom
    ? { apiKey: settings.resendApiKey, from: settings.emailFrom }
    : null;

/** Plain text only, so nothing the customer typed can act as markup. */
export const buildApprovalEmail = (
  customer: { contactName: string; companyName: string },
  loginUrl: string | null,
): { subject: string; text: string } => ({
  subject: "Váš velkoobchodní účet byl schválen",
  text: [
    `Dobrý den, ${customer.contactName.replace(/[\r\n]+/g, " ")},`,
    "",
    `váš B2B účet pro firmu ${customer.companyName.replace(/[\r\n]+/g, " ")} jsme zkontrolovali a schválili. Nyní se můžete přihlásit e-mailem a heslem, které jste zadali při registraci, a uvidíte velkoobchodní ceny a podmínky.`,
    ...(loginUrl ? ["", `Přihlášení: ${loginUrl}`] : []),
    "",
    "Děkujeme, Látky Velkoobchod",
  ].join("\n"),
});

/** Sends the e-mail through Resend. Returns false on any failure. */
export const sendApprovalEmail = async (
  config: ApprovalEmailConfig,
  to: string,
  customer: { contactName: string; companyName: string },
  loginUrl: string | null,
): Promise<boolean> => {
  const { subject, text } = buildApprovalEmail(customer, loginUrl);
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ from: config.from, to: [to], subject, text }),
      signal: AbortSignal.timeout(8_000),
    });
    return response.ok;
  } catch {
    return false;
  }
};
