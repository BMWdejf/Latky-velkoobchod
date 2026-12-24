import { NextResponse } from "next/server";
import { currentOrigin, getAdminUser } from "@/lib/admin-session";
import {
  exchangeMetaCode,
  META_CALLBACK_PATH,
  META_STATE_COOKIE,
  META_TOKEN_COOKIE,
  metaCredentials,
} from "@/lib/meta-ads";

/** Where Facebook sends the admin back; keeps the token in a cookie. */
export async function GET(request: Request): Promise<Response> {
  const origin = await currentOrigin();
  const back = (result: string) =>
    NextResponse.redirect(`${origin}/admin/mereni?meta=${result}`);

  if (!(await getAdminUser())) {
    return NextResponse.redirect(`${origin}/admin/login`);
  }

  const url = new URL(request.url);
  const state = url.searchParams.get("state");
  const code = url.searchParams.get("code");
  const expected = request.headers
    .get("cookie")
    ?.split(/;\s*/)
    .find((part) => part.startsWith(`${META_STATE_COOKIE}=`))
    ?.slice(META_STATE_COOKIE.length + 1);

  const credentials = metaCredentials();
  if (!credentials) {
    return back("nenastaveno");
  }
  if (!code || !state || !expected || state !== expected) {
    return back("zruseno");
  }

  const token = await exchangeMetaCode(
    credentials,
    code,
    `${origin}${META_CALLBACK_PATH}`,
  );
  if (!token) {
    return back("chyba");
  }

  const response = back("pripojeno");
  response.cookies.delete({ name: META_STATE_COOKIE, path: "/admin/mereni" });
  response.cookies.set(META_TOKEN_COOKIE, token.accessToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/admin/mereni",
    maxAge: token.expiresIn - 60,
  });
  return response;
}
