import { BadRequestException } from "@nestjs/common";

/** How long a record of a consent is kept as evidence. */
export const CONSENT_RETENTION_DAYS = 1460;

/** Optional categories of the cookie bar; the technical one needs no consent. */
const CATEGORIES = ["analytics", "marketing"] as const;
const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export type ConsentRequest = {
  /** Random id the cookie bar keeps in the visitor's browser. */
  consentId: string;
  /** Accepted optional categories; empty after a refusal or a withdrawal. */
  categories: string[];
};

export const parseConsentRequest = (value: unknown): ConsentRequest => {
  const body = (value ?? {}) as Record<string, unknown>;
  const { consentId, categories } = body;
  if (typeof consentId !== "string" || !UUID.test(consentId)) {
    throw new BadRequestException("consentId: invalid");
  }
  if (!Array.isArray(categories) || categories.length > 10) {
    throw new BadRequestException("categories: invalid");
  }
  return {
    consentId,
    categories: CATEGORIES.filter((category) => categories.includes(category)),
  };
};
