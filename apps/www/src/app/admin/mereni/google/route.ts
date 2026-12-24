import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { currentOrigin, getAdminUser } from "@/lib/admin-session";
import {
  buildAuthUrl,
  GA_CALLBACK_PATH,
  GA_STATE_COOKIE,
  gaCredentials,
} from "@/lib/google-analytics";

/** Sends the signed-in admin to Google's sign-in (read-only Analytics access). */
export async function GET(): Promise<Response> {
  const origin = await currentOrigin();
  if (!(await getAdminUser())) {
    return NextResponse.redirect(`${origin}/admin/login`);
  }
  const credentials = gaCredentials();
  if (!credentials) {
    return NextResponse.redirect(`${origin}/admin/mereni?google=nenastaveno`);
  }

  const state = randomUUID();
  const response = NextResponse.redirect(
    buildAuthUrl(credentials.clientId, `${origin}${GA_CALLBACK_PATH}`, state),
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
