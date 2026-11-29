import { idFromRef } from "../products/product-tree";

type Row = Record<string, unknown>;

/**
 * How a registration relates to the Flexibee address book:
 * - `none`: nothing known about the company or the e-mail,
 * - `email_claimed`: the company is known and the typed e-mail is one of its own (address book or contact). Not proof: the e-mail is not verified,
 * - `review`: the company or the e-mail is known but they do not belong together; a person decides.
 */
export type MatchKind = "none" | "email_claimed" | "review";

export type FlexibeeMatch = { flexibeeId: string | null; match: MatchKind };

const sameEmail = (stored: unknown, email: string): boolean =>
  String(stored ?? "")
    .split(/[,;\s]+/)
    .some((part) => part.toLowerCase() === email.toLowerCase());

/**
 * Decides the match from what Flexibee returned.
 * - `companies`: address book rows found by IČO or DIČ (`id`, `email`).
 * - `contacts`: contact rows with the registration e-mail (`firma@ref`).
 * - `byEmail`: address book rows with the registration e-mail (`id`).
 */
export const matchFlexibee = (found: {
  companies: Row[];
  contacts: Row[];
  byEmail: Row[];
  email: string | null;
}): FlexibeeMatch => {
  const company = found.companies[0];

  if (company) {
    const id = idFromRef(company.id);
    const owned =
      found.email !== null &&
      (sameEmail(company.email, found.email) ||
        found.contacts.some((row) => idFromRef(row["firma@ref"]) === id));
    return {
      flexibeeId: id,
      match: owned ? "email_claimed" : found.email ? "review" : "none",
    };
  }

  // The company is not known, but the e-mail is: probably somebody else's company.
  const other = found.contacts[0] ?? found.byEmail[0];
  if (other) {
    return {
      flexibeeId: idFromRef(other["firma@ref"] ?? other.id),
      match: "review",
    };
  }
  return { flexibeeId: null, match: "none" };
};
