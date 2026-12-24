"use server";

import { cookies } from "next/headers";
import { getAdminUser } from "@/lib/admin-session";
import {
  GA_TOKEN_COOKIE,
  type GaResult,
  type GaStream,
  listWebStreams,
} from "@/lib/google-analytics";

/** Web streams (measurement IDs) of one Analytics property. */
export const loadStreamsAction = async (
  propertyId: string,
): Promise<GaResult<GaStream[]>> => {
  if (!(await getAdminUser())) {
    return {
      status: "error",
      message: "Nejste přihlášeni jako administrátor.",
    };
  }
  const token = (await cookies()).get(GA_TOKEN_COOKIE)?.value;
  if (!token) {
    return { status: "expired" };
  }
  return listWebStreams(token, propertyId);
};

/** Forgets the Google sign-in. */
export const disconnectGoogleAction = async (): Promise<void> => {
  if (await getAdminUser()) {
    (await cookies()).delete({ name: GA_TOKEN_COOKIE, path: "/admin/mereni" });
  }
};
