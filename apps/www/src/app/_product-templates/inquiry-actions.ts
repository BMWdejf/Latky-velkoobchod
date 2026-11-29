"use server";

import { headers } from "next/headers";

export type InquiryKind = "poptavka" | "dotaz";

export type InquiryPayload = {
  productSlug: string;
  kind: InquiryKind;
  name: string;
  phone: string;
  email: string;
  message: string;
  /** Hidden field: only robots fill it in. */
  website: string;
  captchaToken: string;
};

export type InquiryResult =
  | { status: "ok" }
  | { status: "error"; message: string };

const apiBaseUrl = (): string =>
  (process.env.API_URL ?? "http://localhost:3000").replace(/\/+$/, "");

/**
 * The visitor's address as set by the edge proxy. `X-Forwarded-For` can start
 * with values the visitor wrote, so only the entry added last (the rightmost)
 * is used, and only when no proxy header with a single address is present.
 */
const visitorIp = (incoming: Headers): string => {
  const single =
    incoming.get("x-real-ip") ?? incoming.get("x-vercel-forwarded-for");
  if (single) {
    return single.split(",")[0]?.trim() ?? "";
  }
  return incoming.get("x-forwarded-for")?.split(",").pop()?.trim() ?? "";
};

/**
 * Sends the inquiry to the API. The visitor's address goes along in
 * `x-client-ip`, together with the admin token that proves the request comes
 * from this server, so the API limit and the captcha check see the visitor and
 * not this server. Never throws: the form shows the message instead.
 */
export const submitInquiryAction = async (
  payload: InquiryPayload,
): Promise<InquiryResult> => {
  const ip = visitorIp(await headers());
  const token = process.env.ADMIN_TOKEN;

  try {
    const response = await fetch(`${apiBaseUrl()}/inquiries`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(ip && token ? { "x-admin-token": token, "x-client-ip": ip } : {}),
      },
      body: JSON.stringify(payload),
      cache: "no-store",
    });

    if (response.ok) {
      return { status: "ok" };
    }
    if (response.status === 429) {
      return {
        status: "error",
        message:
          "Odeslali jste příliš mnoho dotazů. Zkuste to prosím za chvíli.",
      };
    }
    if (response.status === 403) {
      return {
        status: "error",
        message: "Ověření se nepodařilo. Zkuste to prosím znovu.",
      };
    }
    if (response.status === 400) {
      return {
        status: "error",
        message: "Zkontrolujte prosím vyplněné údaje (telefon a e-mail).",
      };
    }
  } catch {
    // falls through to the general message
  }
  return {
    status: "error",
    message: "Dotaz se nepodařilo odeslat. Zkuste to prosím později.",
  };
};
