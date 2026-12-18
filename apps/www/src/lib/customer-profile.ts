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

/** A saved status older than this is not trusted any more. */
const STATUS_MAX_AGE_MS = 24 * 60 * 60 * 1000;

/**
 * Registration status (`approved`, `pending`, ...) of a signed-in account, or
 * null without a registration. While the API is down the last known status is
 * used, so a customer who was approved keeps seeing prices from the saved
 * catalogue. Only the status is stored, none of the company data. Every answer
 * of the API overwrites it (also "no registration"), and a copy older than
 * a day is ignored, so a withdrawn approval does not outlive an outage.
 */
export const fetchCustomerStatus = async (
  authUserId: string,
): Promise<string | null> => {
  const lookup = await lookupProfile(authUserId);
  if (lookup.kind !== "unavailable") {
    const status = lookup.kind === "found" ? lookup.profile.status : null;
    saveSnapshotLater(statusSnapshotName(authUserId), { status });
    return status;
  }
  const saved = await readSnapshot<{ status: string | null }>(
    statusSnapshotName(authUserId),
  );
  if (!saved || Date.now() - Date.parse(saved.savedAt) > STATUS_MAX_AGE_MS) {
    return null;
  }
  return saved.data.status;
};
