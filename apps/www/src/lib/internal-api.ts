import "server-only";
import { headers } from "next/headers";

export const apiBaseUrl = (): string =>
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
 * Headers for calls from this server to the API. The admin token proves the
 * request comes from here; together with it the API trusts `x-client-ip`, so
 * its limits and captcha check see the visitor and not this server.
 */
export const internalHeaders = async (): Promise<Record<string, string>> => {
  const ip = visitorIp(await headers());
  const token = process.env.ADMIN_TOKEN;
  return {
    "Content-Type": "application/json",
    ...(token ? { "x-admin-token": token } : {}),
    ...(ip && token ? { "x-client-ip": ip } : {}),
  };
};
