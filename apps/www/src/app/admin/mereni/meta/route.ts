import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { currentOrigin, getAdminUser } from "@/lib/admin-session";
import {
  buildMetaAuthUrl,
  META_CALLBACK_PATH,
  META_STATE_COOKIE,
  metaCredentials,
} from "@/lib/meta-ads";

/** Sends the signed-in admin to Facebook's sign-in (read-only ads access). */
export async function GET(): Promise<Response> {
  const origin = await currentOrigin();
  if (!(await getAdminUser())) {
    return NextResponse.redirect(`${origin}/admin/login`);
  }
  const credentials = metaCredentials();
  if (!credentials) {
    return NextResponse.redirect(`${origin}/admin/mereni?meta=nenastaveno`);
  }

  const state = randomUUID();
  const response = NextResponse.redirect(
    buildMetaAuthUrl(
      credentials.appId,
      `${origin}${META_CALLBACK_PATH}`,
      state,
    ),
  );
  response.cookies.set(META_STATE_COOKIE, state, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/admin/mereni",
    maxAge: 600,
  });
  return response;
}
