import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { currentOrigin, getAdminUser } from "@/lib/admin-session";
import { ADS_SCOPE } from "@/lib/google-ads";
import {
  buildAuthUrl,
  GA_CALLBACK_PATH,
  GA_SCOPE,
  GA_STATE_COOKIE,
  gaCredentials,
} from "@/lib/google-analytics";

/**
 * Sends the signed-in admin to Google's sign-in, for Analytics or (with
 * `?sluzba=ads`) for Google Ads. Both return to the same redirect address.
 */
export async function GET(request: Request): Promise<Response> {
  const isAds = new URL(request.url).searchParams.get("sluzba") === "ads";
  const param = isAds ? "ads" : "google";
  const origin = await currentOrigin();
  if (!(await getAdminUser())) {
    return NextResponse.redirect(`${origin}/admin/login`);
  }
  const credentials = gaCredentials();
  if (!credentials) {
    return NextResponse.redirect(`${origin}/admin/mereni?${param}=nenastaveno`);
  }

  const state = `${param}.${randomUUID()}`;
  const response = NextResponse.redirect(
    buildAuthUrl(
      credentials.clientId,
      `${origin}${GA_CALLBACK_PATH}`,
      state,
      isAds ? ADS_SCOPE : GA_SCOPE,
    ),
  );
  response.cookies.set(GA_STATE_COOKIE, state, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/admin/mereni",
    maxAge: 600,
  });
  return response;
}
