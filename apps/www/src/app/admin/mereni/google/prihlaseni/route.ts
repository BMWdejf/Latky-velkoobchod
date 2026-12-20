import { NextResponse } from "next/server";
import { currentOrigin, getAdminUser } from "@/lib/admin-session";
import {
  exchangeCode,
  GA_CALLBACK_PATH,
  GA_STATE_COOKIE,
  GA_TOKEN_COOKIE,
  gaCredentials,
} from "@/lib/google-analytics";

/** Where Google sends the admin back; keeps the short-lived token in a cookie. */
export async function GET(request: Request): Promise<Response> {
  const origin = await currentOrigin();
  const back = (result: string) =>
    NextResponse.redirect(`${origin}/admin/mereni?google=${result}`);

  if (!(await getAdminUser())) {
    return NextResponse.redirect(`${origin}/admin/login`);
  }

  const url = new URL(request.url);
  const state = url.searchParams.get("state");
  const code = url.searchParams.get("code");
  const expected = request.headers
    .get("cookie")
    ?.split(/;\s*/)
    .find((part) => part.startsWith(`${GA_STATE_COOKIE}=`))
    ?.slice(GA_STATE_COOKIE.length + 1);

  const credentials = gaCredentials();
  if (!credentials) {
    return back("nenastaveno");
  }
  if (!code || !state || !expected || state !== expected) {
    return back("zruseno");
  }

  const token = await exchangeCode(
    credentials,
    code,
    `${origin}${GA_CALLBACK_PATH}`,
  );
  if (!token) {
    return back("chyba");
  }

  const response = back("pripojeno");
  response.cookies.delete({ name: GA_STATE_COOKIE, path: "/admin/mereni" });
  response.cookies.set(GA_TOKEN_COOKIE, token.accessToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/admin/mereni",
    maxAge: Math.max(60, token.expiresIn - 60),
  });
  return response;
}
