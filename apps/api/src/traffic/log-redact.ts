/** Max characters of a request or response body kept in the log. */
export const MAX_BODY_CHARS = 8_000;

const SENSITIVE_KEY =
  /pass(word)?|pwd|token|secret|auth|api[-_]?key|cookie|credential|session|jwt|otp|cvv|card|iban|e-?mail|phone|telefon|mobil|address|adres|contact|company|firma|note|poznamka|street|ulice|city|mesto|psc|zip/i;

const REDACTED = "[skryto]";

/** Copies `value` with the values of sensitive keys replaced, at any depth. */
export const redactValue = (value: unknown, depth = 0): unknown => {
  if (depth > 8) {
    return "[příliš hluboké]";
  }
  if (Array.isArray(value)) {
    return value.slice(0, 100).map((item) => redactValue(item, depth + 1));
  }
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [
        key,
        SENSITIVE_KEY.test(key) ? REDACTED : redactValue(item, depth + 1),
      ]),
    );
  }
  return value;
};

/**
 * Turns a body into a short, safe string for the log: secrets are hidden and
 * long bodies are cut. Returns null for an empty body.
 */
export const serializeBody = (body: unknown): string | null => {
  if (body === undefined || body === null || body === "") {
    return null;
  }

  let parsed: unknown = body;
  const text = Buffer.isBuffer(body)
    ? body.toString("utf8")
    : typeof body === "string"
      ? body
      : null;
  if (text !== null) {
    try {
      parsed = JSON.parse(text);
    } catch {
      // Unknown format: redaction cannot work on it, so the content is not kept.
      return `[ne-JSON tělo, ${text.length} znaků]`;
    }
  }

  try {
    return truncate(JSON.stringify(redactValue(parsed)));
  } catch {
    return null;
  }
};

const truncate = (text: string): string =>
  text.length > MAX_BODY_CHARS
    ? `${text.slice(0, MAX_BODY_CHARS)}… [zkráceno, ${text.length} znaků]`
    : text;

/** Hides secret query parameters such as `?token=…` in a logged URL. */
export const redactUrl = (url: string): string =>
  url.replace(
    /([?&][^=&]*(?:pass|pwd|token|secret|key|auth|session|jwt|otp)[^=&]*=)[^&]*/gi,
    `$1${REDACTED}`,
  );

/** Routes that carry personal data: the log keeps only the request line, not the bodies. */
export const BODYLESS_PATHS: RegExp[] = [
  /^\/customers(\/|$)/,
  /^\/inquiries(\/|$)/,
  /^\/admin\/customers(\/|$)/,
  /^\/admin\/inquiries(\/|$)/,
];
