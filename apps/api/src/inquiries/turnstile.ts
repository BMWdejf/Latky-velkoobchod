const VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

/**
 * Checks a Cloudflare Turnstile token on the server. Returns false for a
 * missing or rejected token and when Cloudflare cannot be reached.
 * @see https://developers.cloudflare.com/turnstile/get-started/server-side-validation/
 */
export const verifyTurnstile = async (
  token: string,
  secret: string,
  ip: string | null,
): Promise<boolean> => {
  if (token === "") {
    return false;
  }
  const form = new URLSearchParams({ secret, response: token });
  if (ip) {
    form.set("remoteip", ip);
  }
  try {
    const response = await fetch(VERIFY_URL, {
      method: "POST",
      body: form,
      signal: AbortSignal.timeout(5_000),
    });
    const result = (await response.json()) as { success?: boolean };
    return result.success === true;
  } catch {
    return false;
  }
};
