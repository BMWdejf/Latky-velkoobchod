import "server-only";

import { apiBaseUrl, internalHeaders } from "./internal-api";
import { readSnapshot, saveSnapshotLater } from "./snapshot-store";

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

type ProfileLookup =
  | { kind: "found"; profile: CustomerProfile }
  | { kind: "missing" }
  | { kind: "unavailable" };

const lookupProfile = async (authUserId: string): Promise<ProfileLookup> => {
  try {
    const response = await fetch(
      `${apiBaseUrl()}/customers/by-auth-user/${encodeURIComponent(authUserId)}`,
      { headers: await internalHeaders(), cache: "no-store" },
    );
    if (response.ok) {
      return {
        kind: "found",
        profile: (await response.json()) as CustomerProfile,
      };
    }
    // 4xx: the account has no registration; anything else is the API failing.
    return response.status >= 400 && response.status < 500
      ? { kind: "missing" }
      : { kind: "unavailable" };
  } catch {
    return { kind: "unavailable" };
  }
};

/** The registration behind a signed-in account, or null when there is none or the API is down. */
export const fetchCustomerProfile = async (
  authUserId: string,
): Promise<CustomerProfile | null> => {
  const lookup = await lookupProfile(authUserId);
  return lookup.kind === "found" ? lookup.profile : null;
};

const statusSnapshotName = (authUserId: string): string =>
  `customer-status/${authUserId}`;

/**
 * Registration status (`approved`, `pending`, ...) of a signed-in account, or
 * null without a registration. While the API is down the last known status is
 * used, so a customer who was approved keeps seeing prices from the saved
 * catalogue. Only the status is stored, none of the company data.
 */
export const fetchCustomerStatus = async (
  authUserId: string,
): Promise<string | null> => {
  const lookup = await lookupProfile(authUserId);
  if (lookup.kind === "found") {
    saveSnapshotLater(statusSnapshotName(authUserId), {
      status: lookup.profile.status,
    });
    return lookup.profile.status;
  }
  if (lookup.kind === "missing") {
    return null;
  }
  const saved = await readSnapshot<{ status: string }>(
    statusSnapshotName(authUserId),
  );
  return saved?.data.status ?? null;
};
