import "server-only";

import { cookies } from "next/headers";
import { currentOrigin } from "./admin-session";
import { type AuthUser, getUserForCookie } from "./neon-auth";

/** Own cookie: a customer session never counts as an admin session. */
export const CUSTOMER_SESSION_COOKIE = "customer_session";
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7;

/** The signed-in customer, or null. */
export const getCustomerUser = async (): Promise<AuthUser | null> => {
  const session = (await cookies()).get(CUSTOMER_SESSION_COOKIE)?.value;
  if (!session) {
    return null;
  }
  return getUserForCookie(session, await currentOrigin());
};

export const getCustomerSessionCookie = async (): Promise<string | null> =>
  (await cookies()).get(CUSTOMER_SESSION_COOKIE)?.value ?? null;

export const storeCustomerSession = async (cookie: string): Promise<void> => {
  (await cookies()).set(CUSTOMER_SESSION_COOKIE, cookie, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
};

export const clearCustomerSession = async (): Promise<void> => {
  (await cookies()).delete(CUSTOMER_SESSION_COOKIE);
};
