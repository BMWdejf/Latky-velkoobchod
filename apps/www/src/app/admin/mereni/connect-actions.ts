"use server";

import { cookies } from "next/headers";
import { getAdminUser } from "@/lib/admin-session";
import type { ApiResult } from "@/lib/api-result";
import {
  ADS_TOKEN_COOKIE,
  type AdsConversion,
  listAdsConversions,
} from "@/lib/google-ads";
import {
  GA_TOKEN_COOKIE,
  type GaStream,
  listWebStreams,
} from "@/lib/google-analytics";
import { META_TOKEN_COOKIE } from "@/lib/meta-ads";
import {
  listSklikConversions,
  loginSklik,
  SKLIK_SESSION_COOKIE,
  type SklikConversion,
} from "@/lib/sklik";

const DENIED = {
  status: "error",
  message: "Nejste přihlášeni jako administrátor.",
} as const;

/** Runs a read with the admin's stored sign-in of one service. */
const withSignIn = async <T>(
  cookie: string,
  read: (token: string) => Promise<ApiResult<T>>,
): Promise<ApiResult<T>> => {
  if (!(await getAdminUser())) {
    return DENIED;
  }
  const token = (await cookies()).get(cookie)?.value;
  return token ? read(token) : { status: "expired" };
};

export const loadStreamsAction = async (
  propertyId: string,
): Promise<ApiResult<GaStream[]>> =>
  withSignIn(GA_TOKEN_COOKIE, (token) => listWebStreams(token, propertyId));

export const loadAdsConversionsAction = async (account: {
  id: string;
  loginId: string;
}): Promise<ApiResult<AdsConversion[]>> =>
  withSignIn(ADS_TOKEN_COOKIE, (token) => listAdsConversions(token, account));

export const loadSklikConversionsAction = async (
  userId: string,
): Promise<ApiResult<SklikConversion[]>> =>
  withSignIn(SKLIK_SESSION_COOKIE, (session) =>
    listSklikConversions(session, userId),
  );

/** Signs in to Sklik; only the session is kept, never the API token. */
export const connectSklikAction = async (
  token: string,
): Promise<ApiResult<null>> => {
  if (!(await getAdminUser())) {
    return DENIED;
  }
  const result = await loginSklik(token.trim());
  if (result.status !== "ok") {
    return result;
  }
  (await cookies()).set(SKLIK_SESSION_COOKIE, result.data, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/admin/mereni",
    maxAge: 1800,
  });
  return { status: "ok", data: null };
};

const COOKIES = {
  google: GA_TOKEN_COOKIE,
  ads: ADS_TOKEN_COOKIE,
  meta: META_TOKEN_COOKIE,
  sklik: SKLIK_SESSION_COOKIE,
};

export const disconnectAction = async (
  service: keyof typeof COOKIES,
): Promise<void> => {
  if ((await getAdminUser()) && Object.hasOwn(COOKIES, service)) {
    (await cookies()).delete({ name: COOKIES[service], path: "/admin/mereni" });
  }
};
