/**
 * Verification of a company in public registers: ARES (Czech companies by
 * IČO) and VIES (EU VAT numbers, European Commission). Both are free public
 * REST APIs without a key.
 */

export type Company = {
  name: string;
  address: string;
  /** Registration number (IČO), when the register knows it. */
  ico: string | null;
  /** VAT number with the country prefix, e.g. `CZ45274649`. */
  vatId: string | null;
};

export type LookupResult =
  | { status: "ok"; company: Company }
  /** The register does not know the number (or it is not valid). */
  | { status: "not_found" }
  /** The register could not be reached or answered with an error. */
  | { status: "unavailable" };

const ARES_URL =
  "https://ares.gov.cz/ekonomicke-subjekty-v-be/rest/ekonomicke-subjekty";
const VIES_URL =
  "https://ec.europa.eu/taxation_customs/vies/rest-api/ms";
const TIMEOUT_MS = 8_000;

/** EU member states except Česko, as VIES knows them (Greece is `EL`). */
export const EU_COUNTRY_CODES = [
  "AT",
  "BE",
  "BG",
  "CY",
  "DE",
  "DK",
  "EE",
  "EL",
  "ES",
  "FI",
  "FR",
  "HR",
  "HU",
  "IE",
  "IT",
  "LT",
  "LU",
  "LV",
  "MT",
  "NL",
  "PL",
  "PT",
  "RO",
  "SE",
  "SI",
  "SK",
] as const;

/** IČO has 8 digits; the last one is a check digit (modulus 11). */
export const isValidIco = (value: string): boolean => {
  if (!/^\d{8}$/.test(value)) {
    return false;
  }
  const digits = [...value].map(Number);
  const sum = digits
    .slice(0, 7)
    .reduce((total, digit, index) => total + digit * (8 - index), 0);
  const check = (11 - (sum % 11)) % 10;
  return check === digits[7];
};

const text = (value: unknown): string =>
  typeof value === "string" ? value.trim() : "";

/** Maps an ARES `ekonomicke-subjekty/{ico}` answer. */
export const parseAres = (body: unknown): Company | null => {
  if (typeof body !== "object" || body === null) {
    return null;
  }
  const source = body as Record<string, unknown>;
  const name = text(source.obchodniJmeno);
  if (name === "") {
    return null;
  }
  const seat = (source.sidlo ?? {}) as Record<string, unknown>;
  return {
    name,
    address: text(seat.textovaAdresa),
    ico: text(source.ico) || null,
    vatId: text(source.dic) || null,
  };
};

export const lookupAres = async (ico: string): Promise<LookupResult> => {
  if (!isValidIco(ico)) {
    return { status: "not_found" };
  }
  try {
    const response = await fetch(`${ARES_URL}/${ico}`, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (response.status === 404 || response.status === 400) {
      return { status: "not_found" };
    }
    if (!response.ok) {
      return { status: "unavailable" };
    }
    const company = parseAres(await response.json());
    return company ? { status: "ok", company } : { status: "not_found" };
  } catch {
    return { status: "unavailable" };
  }
};

/** `userError` values with which VIES says "ask again later" instead of "invalid". */
const VIES_TEMPORARY = new Set([
  "MS_UNAVAILABLE",
  "SERVICE_UNAVAILABLE",
  "TIMEOUT",
  "MS_MAX_CONCURRENT_REQ",
  "GLOBAL_MAX_CONCURRENT_REQ",
  "SERVER_BUSY",
]);

/** Maps a VIES `ms/{cc}/vat/{number}` answer. */
export const parseVies = (
  body: unknown,
  countryCode: string,
  number: string,
): LookupResult => {
  if (typeof body !== "object" || body === null) {
    return { status: "unavailable" };
  }
  const source = body as Record<string, unknown>;
  if (source.isValid === true) {
    const dash = (value: unknown): string => {
      const clean = text(value);
      return clean === "---" ? "" : clean;
    };
    return {
      status: "ok",
      company: {
        name: dash(source.name),
        address: dash(source.address).replace(/\s*\n\s*/g, ", "),
        ico: null,
        vatId: `${countryCode}${number}`,
      },
    };
  }
  return VIES_TEMPORARY.has(text(source.userError))
    ? { status: "unavailable" }
    : { status: "not_found" };
};

/** `number` is the VAT number without the country prefix. */
export const lookupVies = async (
  countryCode: string,
  number: string,
): Promise<LookupResult> => {
  if (
    !(EU_COUNTRY_CODES as readonly string[]).includes(countryCode) ||
    !/^[A-Za-z0-9]{2,14}$/.test(number)
  ) {
    return { status: "not_found" };
  }
  try {
    const response = await fetch(
      `${VIES_URL}/${countryCode}/vat/${number.toUpperCase()}`,
      {
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      },
    );
    if (response.status >= 500 || response.status === 429) {
      return { status: "unavailable" };
    }
    if (!response.ok) {
      return { status: "not_found" };
    }
    return parseVies(await response.json(), countryCode, number.toUpperCase());
  } catch {
    return { status: "unavailable" };
  }
};
