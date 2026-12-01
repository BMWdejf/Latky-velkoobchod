import { BadRequestException } from "@nestjs/common";
import { EU_COUNTRY_CODES } from "./company-lookup";

export const REGISTRATION_MODES = ["cz", "eu"] as const;
export type RegistrationMode = (typeof REGISTRATION_MODES)[number];

export const ACTIVITIES = [
  "custom_tailoring",
  "hotel_textiles",
  "upholstery",
  "fabric_retail",
  "other",
] as const;
export type Activity = (typeof ACTIVITIES)[number];

export const ANNUAL_VOLUMES = [
  "under_500",
  "500_2000",
  "2000_5000",
  "over_5000",
] as const;
export type AnnualVolume = (typeof ANNUAL_VOLUMES)[number];

/** Details typed in by the customer when the register cannot confirm the company. */
export type ManualCompany = {
  name: string;
  registrationNumber: string;
  address: string;
};

export type RegistrationInput = {
  mode: RegistrationMode;
  /** IČO for `cz`. */
  ico: string;
  /** EU country code and the VAT number without it for `eu`. */
  countryCode: string;
  vatNumber: string;
  manual: ManualCompany | null;
  /** Separate address for fabric and samples; empty = the company seat. */
  deliveryAddress: string;
  contactName: string;
  position: string;
  email: string;
  phone: string;
  activity: Activity;
  annualVolume: AnnualVolume;
  wantsSamples: boolean;
  marketingConsent: boolean;
};

export type RegistrationRequest = {
  registration: RegistrationInput;
  honeypot: string;
  captchaToken: string;
};

/** Safe for the Flexibee filter and for sign-in: no quotes or other special characters. */
export const EMAIL_PATTERN =
  /^[A-Za-z0-9._%+-]{1,64}@[A-Za-z0-9.-]{1,190}\.[A-Za-z]{2,}$/;
const PHONE_PATTERN = /^[+0-9 ()./-]{6,30}$/;

const record = (value: unknown, name: string): Record<string, unknown> => {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new BadRequestException(`${name} must be an object`);
  }
  return value as Record<string, unknown>;
};

const text = (
  body: Record<string, unknown>,
  key: string,
  max: number,
): string => {
  const value = body[key];
  if (value === undefined || value === null) {
    return "";
  }
  if (typeof value !== "string" || value.length > max) {
    throw new BadRequestException(
      `${key} must be a text of at most ${max} characters`,
    );
  }
  return value.trim();
};

const choice = <T extends string>(
  body: Record<string, unknown>,
  key: string,
  allowed: readonly T[],
): T => {
  const value = text(body, key, 40);
  if (!(allowed as readonly string[]).includes(value)) {
    throw new BadRequestException(
      `${key} must be one of: ${allowed.join(", ")}`,
    );
  }
  return value as T;
};

/** Parses a body from `POST /customers/verify-company`. */
export const parseCompanyQuery = (
  raw: unknown,
): Pick<RegistrationInput, "mode" | "ico" | "countryCode" | "vatNumber"> => {
  const body = record(raw, "Body");
  const mode = choice(body, "mode", REGISTRATION_MODES);
  const ico = text(body, "ico", 8);
  const countryCode = text(body, "countryCode", 2).toUpperCase();
  const vatNumber = text(body, "vatNumber", 30)
    .replace(/\s+/g, "")
    .toUpperCase();

  if (mode === "cz") {
    if (!/^\d{8}$/.test(ico)) {
      throw new BadRequestException("ico must have 8 digits");
    }
  } else {
    if (!(EU_COUNTRY_CODES as readonly string[]).includes(countryCode)) {
      throw new BadRequestException("countryCode is not an EU country");
    }
    // The prefix is often typed in with the number; the country is separate.
    const number = vatNumber.startsWith(countryCode)
      ? vatNumber.slice(2)
      : vatNumber;
    if (!/^[A-Z0-9]{2,12}$/.test(number)) {
      throw new BadRequestException("vatNumber is not valid");
    }
    return { mode, ico: "", countryCode, vatNumber: number };
  }
  return { mode, ico, countryCode: "CZ", vatNumber: "" };
};

const flag = (body: Record<string, unknown>, key: string): boolean =>
  body[key] === true;

/** Validates the registration form. Throws 400 with the first problem found. */
export const parseRegistrationRequest = (raw: unknown): RegistrationRequest => {
  const body = record(raw, "Body");
  const company = parseCompanyQuery(body);

  let manual: ManualCompany | null = null;
  if (body.manual !== undefined && body.manual !== null) {
    const source = record(body.manual, "manual");
    manual = {
      name: text(source, "name", 200),
      registrationNumber: text(source, "registrationNumber", 40),
      address: text(source, "address", 300),
    };
    if (
      manual.registrationNumber !== "" &&
      !/^[A-Za-z0-9]{1,20}$/.test(manual.registrationNumber)
    ) {
      throw new BadRequestException(
        "registrationNumber may contain only letters and digits",
      );
    }
    if (manual.name.length < 2 || manual.address.length < 5) {
      throw new BadRequestException(
        "manual company name and address are required",
      );
    }
  }

  const contactName = text(body, "contactName", 100);
  if (contactName.length < 2) {
    throw new BadRequestException("contactName is required");
  }
  const email = text(body, "email", 254);
  if (!EMAIL_PATTERN.test(email)) {
    throw new BadRequestException("email is not valid");
  }
  const phone = text(body, "phone", 30);
  if (!PHONE_PATTERN.test(phone)) {
    throw new BadRequestException("phone is not valid");
  }
  if (!flag(body, "businessConsent") || !flag(body, "termsConsent")) {
    throw new BadRequestException("The required consents are missing");
  }

  return {
    registration: {
      ...company,
      manual,
      deliveryAddress: text(body, "deliveryAddress", 300),
      contactName,
      position: text(body, "position", 100),
      email,
      phone,
      activity: choice(body, "activity", ACTIVITIES),
      annualVolume: choice(body, "annualVolume", ANNUAL_VOLUMES),
      wantsSamples: flag(body, "wantsSamples"),
      marketingConsent: flag(body, "marketingConsent"),
    },
    honeypot: text(body, "website", 200),
    captchaToken: text(body, "captchaToken", 4096),
  };
};
