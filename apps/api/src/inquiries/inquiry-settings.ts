import { BadRequestException } from "@nestjs/common";

/**
 * Settings of the inquiry form, editable in the admin. A value saved here wins
 * over the environment variable of the same purpose, so the environment keeps
 * working as a fallback. The two secrets are never sent back to the admin.
 */
export type InquirySettings = {
  /** Public Cloudflare Turnstile site key. */
  turnstileSiteKey: string;
  /** Secret Turnstile key; empty = not set. */
  turnstileSecretKey: string;
  /** Resend API key; empty = not set. */
  resendApiKey: string;
  /** Sender, e.g. `Látky <poptavky@firma.cz>`. */
  emailFrom: string;
  /** Recipient of the inquiries. */
  emailTo: string;
};

export const DEFAULT_INQUIRY_SETTINGS: InquirySettings = {
  turnstileSiteKey: "",
  turnstileSecretKey: "",
  resendApiKey: "",
  emailFrom: "",
  emailTo: "",
};

/** What the admin gets: the secrets are replaced by "is it set". */
export type InquirySettingsView = Omit<
  InquirySettings,
  "turnstileSecretKey" | "resendApiKey"
> & {
  turnstileSecretKeySet: boolean;
  resendApiKeySet: boolean;
  /** False when SETTINGS_ENCRYPTION_KEY is missing: secret keys cannot be saved. */
  encryptionConfigured: boolean;
};

export const toInquiryView = (
  settings: InquirySettings,
  encryptionConfigured: boolean,
): InquirySettingsView => ({
  turnstileSiteKey: settings.turnstileSiteKey,
  emailFrom: settings.emailFrom,
  emailTo: settings.emailTo,
  turnstileSecretKeySet: settings.turnstileSecretKey !== "",
  resendApiKeySet: settings.resendApiKey !== "",
  encryptionConfigured,
});

const KEY_PATTERN = /^[0-9A-Za-z_.:-]{0,200}$/;
const EMAIL_PATTERN = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]{2,}$/;
const SENDER_PATTERN = /^[^\r\n<>]{0,100}<[^\s@<>]+@[^\s@<>]+\.[^\s@<>]{2,}>$/;

const field = (body: Record<string, unknown>, key: string): string => {
  const value = body[key];
  if (value === undefined || value === null) {
    return "";
  }
  if (typeof value !== "string" || value.length > 300) {
    throw new BadRequestException(`${key} must be a short text`);
  }
  return value.trim();
};

/** Reads stored settings. Unreadable values become empty. */
export const storedInquirySettings = (value: unknown): InquirySettings => {
  const source = (value ?? {}) as Record<string, unknown>;
  const text = (key: keyof InquirySettings): string =>
    typeof source[key] === "string" ? (source[key] as string).trim() : "";
  return {
    turnstileSiteKey: text("turnstileSiteKey"),
    turnstileSecretKey: text("turnstileSecretKey"),
    resendApiKey: text("resendApiKey"),
    emailFrom: text("emailFrom"),
    emailTo: text("emailTo"),
  };
};

/**
 * Applies an admin update to the stored settings and validates it (400 for a
 * bad value). A secret that is missing or empty in the update is kept; it is
 * removed only when it is listed in `clearSecrets`.
 */
export const mergeInquirySettings = (
  current: InquirySettings,
  update: unknown,
): InquirySettings => {
  if (typeof update !== "object" || update === null || Array.isArray(update)) {
    throw new BadRequestException("inquiry must be an object");
  }
  const body = update as Record<string, unknown>;

  const turnstileSiteKey = field(body, "turnstileSiteKey");
  if (!KEY_PATTERN.test(turnstileSiteKey)) {
    throw new BadRequestException("turnstileSiteKey is not valid");
  }
  const emailFrom = field(body, "emailFrom");
  if (
    emailFrom !== "" &&
    !EMAIL_PATTERN.test(emailFrom) &&
    !SENDER_PATTERN.test(emailFrom)
  ) {
    throw new BadRequestException(
      "emailFrom must be an e-mail or Name <e-mail>",
    );
  }
  const emailTo = field(body, "emailTo");
  if (emailTo !== "" && !EMAIL_PATTERN.test(emailTo)) {
    throw new BadRequestException("emailTo is not a valid e-mail");
  }

  const clear = Array.isArray(body.clearSecrets) ? body.clearSecrets : [];
  const secret = (key: "turnstileSecretKey" | "resendApiKey"): string => {
    if (clear.includes(key)) {
      return "";
    }
    const value = field(body, key);
    if (value === "") {
      return current[key];
    }
    if (!KEY_PATTERN.test(value) || value.startsWith("v1:")) {
      throw new BadRequestException(`${key} is not valid`);
    }
    return value;
  };

  return {
    turnstileSiteKey,
    turnstileSecretKey: secret("turnstileSecretKey"),
    resendApiKey: secret("resendApiKey"),
    emailFrom,
    emailTo,
  };
};

/** Settings saved in the admin win; an empty one falls back to the environment. */
export const effectiveInquiryConfig = (
  stored: InquirySettings,
  env: NodeJS.ProcessEnv = process.env,
): InquirySettings => ({
  turnstileSiteKey:
    stored.turnstileSiteKey || env.TURNSTILE_SITE_KEY?.trim() || "",
  turnstileSecretKey:
    stored.turnstileSecretKey || env.TURNSTILE_SECRET_KEY?.trim() || "",
  resendApiKey: stored.resendApiKey || env.RESEND_API_KEY?.trim() || "",
  emailFrom: stored.emailFrom || env.INQUIRY_EMAIL_FROM?.trim() || "",
  emailTo: stored.emailTo || env.INQUIRY_EMAIL_TO?.trim() || "",
});
