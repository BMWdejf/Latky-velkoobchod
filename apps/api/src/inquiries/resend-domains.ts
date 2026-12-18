/** Verified sending domains of the Resend account, for the admin's sender picker. */
export type ResendDomains =
  | { status: "ok"; domains: string[] }
  /** No API key saved yet. */
  | { status: "not_set" }
  /** The key may only send e-mails; listing domains needs full access. */
  | { status: "restricted" }
  | { status: "error" };

type ListBody = {
  data?: Array<{ name?: unknown; status?: unknown }>;
  name?: unknown;
};

export const listResendDomains = async (
  apiKey: string,
): Promise<ResendDomains> => {
  if (!apiKey) {
    return { status: "not_set" };
  }
  try {
    const response = await fetch("https://api.resend.com/domains?limit=100", {
      headers: { Authorization: `Bearer ${apiKey}` },
      signal: AbortSignal.timeout(8_000),
    });
    const body = (await response.json()) as ListBody;
    if (!response.ok) {
      return body.name === "restricted_api_key"
        ? { status: "restricted" }
        : { status: "error" };
    }
    return {
      status: "ok",
      domains: (body.data ?? [])
        .filter((domain) => domain.status === "verified")
        .map((domain) => domain.name)
        .filter((name): name is string => typeof name === "string"),
    };
  } catch {
    return { status: "error" };
  }
};
