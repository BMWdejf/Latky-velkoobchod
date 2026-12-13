import "server-only";

import { apiBaseUrl, internalHeaders } from "@/lib/internal-api";

export type CaptchaCheck = "ok" | "failed" | "limited" | "unavailable";

/**
 * Asks the API whether the captcha token is good (it also passes when the
 * captcha is switched off). Anything unexpected is "unavailable", so a form
 * is never let through unchecked.
 */
export const checkCaptcha = async (token: string): Promise<CaptchaCheck> => {
  try {
    const response = await fetch(`${apiBaseUrl()}/captcha/verify`, {
      method: "POST",
      headers: await internalHeaders(),
      body: JSON.stringify({ token }),
      cache: "no-store",
    });
    if (response.ok) {
      return "ok";
    }
    if (response.status === 403) {
      return "failed";
    }
    if (response.status === 429) {
      return "limited";
    }
  } catch {
    // falls through
  }
  return "unavailable";
};
