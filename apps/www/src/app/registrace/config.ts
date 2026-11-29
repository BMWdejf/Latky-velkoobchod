import "server-only";

import { apiBaseUrl, internalHeaders } from "@/lib/internal-api";

export type RegistrationConfig = { turnstileSiteKey: string | null };

/** Public captcha key for the form; without the API the captcha is skipped. */
export const fetchRegistrationConfig =
  async (): Promise<RegistrationConfig> => {
    try {
      const response = await fetch(`${apiBaseUrl()}/customers/config`, {
        headers: await internalHeaders(),
        cache: "no-store",
      });
      if (response.ok) {
        return (await response.json()) as RegistrationConfig;
      }
    } catch {
      // falls through
    }
    return { turnstileSiteKey: null };
  };
