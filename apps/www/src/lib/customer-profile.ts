import "server-only";

import { apiBaseUrl, internalHeaders } from "./internal-api";

/** Mirrors `CustomerProfile` of `GET /customers/by-auth-user/:id` in apps/api. */
export type CustomerProfile = {
  id: string;
  status: string;
  companyName: string;
  companyAddress: string;
  ico: string | null;
  vatId: string | null;
  contactName: string;
  position: string;
  email: string;
  phone: string;
};

/** The registration behind a signed-in account, or null when there is none or the API is down. */
export const fetchCustomerProfile = async (
  authUserId: string,
): Promise<CustomerProfile | null> => {
  try {
    const response = await fetch(
      `${apiBaseUrl()}/customers/by-auth-user/${encodeURIComponent(authUserId)}`,
      { headers: await internalHeaders(), cache: "no-store" },
    );
    return response.ok ? ((await response.json()) as CustomerProfile) : null;
  } catch {
    return null;
  }
};
