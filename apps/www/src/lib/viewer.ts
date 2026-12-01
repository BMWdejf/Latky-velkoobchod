import "server-only";

import { cache } from "react";
import { fetchCustomerProfile } from "./customer-profile";
import { getCustomerUser } from "./customer-session";
import { internalHeaders } from "./internal-api";

/**
 * Who is looking: an anonymous visitor sees no prices and no stock, a signed-in
 * customer waiting for approval sees the base price and stock but cannot order,
 * an approved customer sees and can do everything. Same names as in apps/api.
 */
export type ViewerTier = "anonymous" | "pending" | "approved";

/** Once per request: the sign-in check and the profile are not repeated by each component. */
export const getViewerTier = cache(async (): Promise<ViewerTier> => {
  const user = await getCustomerUser();
  if (!user) {
    return "anonymous";
  }
  const profile = await fetchCustomerProfile(user.id);
  if (profile?.status === "approved") {
    return "approved";
  }
  return profile?.status === "pending" ? "pending" : "anonymous";
});

/** Headers for the product API: it trusts the tier only with the admin token that goes along. */
export const viewerHeaders = async (): Promise<Record<string, string>> => ({
  ...(await internalHeaders()),
  "x-viewer-tier": await getViewerTier(),
});

/**
 * `viewerHeaders` plus who the signed-in customer is, so the API can attach a
 * search to a customer. Only for the search, which logs it.
 */
export const viewerSearchHeaders = async (): Promise<
  Record<string, string>
> => {
  const user = await getCustomerUser();
  return {
    ...(await viewerHeaders()),
    ...(user ? { "x-viewer-customer": user.id } : {}),
  };
};
