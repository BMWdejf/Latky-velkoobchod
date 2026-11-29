import { isIP } from "node:net";
import type { Request } from "express";
import { ADMIN_TOKEN_HEADER, safeEqual } from "../admin/admin.guard";

/** Header with the visitor's address, sent by our own web server. */
export const CLIENT_IP_HEADER = "x-client-ip";

/**
 * The address a request counts for (rate limit, Turnstile). Only our own web
 * server knows the visitor's address, and it proves who it is with the admin
 * token, so the header is trusted only then. Anyone else is counted by the
 * connection address; `X-Forwarded-For` is never read, because a caller can
 * write anything in it.
 */
export const clientIp = (
  request: Request,
  adminToken: string | undefined = process.env.ADMIN_TOKEN,
): string | null => {
  const token = request.headers[ADMIN_TOKEN_HEADER];
  const forwarded = request.headers[CLIENT_IP_HEADER];

  if (
    adminToken &&
    typeof token === "string" &&
    safeEqual(token, adminToken) &&
    typeof forwarded === "string" &&
    isIP(forwarded.trim()) !== 0
  ) {
    return forwarded.trim();
  }
  return request.ip ?? null;
};
