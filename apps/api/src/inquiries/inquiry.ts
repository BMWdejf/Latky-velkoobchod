import { BadRequestException } from "@nestjs/common";
import { SLUG_PATTERN } from "../products/product-slug";

/** `poptavka` = "Nezávazně poptat" (nothing in stock), `dotaz` = "Poslat dotaz". */
export const INQUIRY_KINDS = ["poptavka", "dotaz"] as const;
export type InquiryKind = (typeof INQUIRY_KINDS)[number];

export type InquiryInput = {
  productSlug: string;
  kind: InquiryKind;
  name: string;
  phone: string;
  email: string;
  message: string;
};

export type InquiryRequest = {
  inquiry: InquiryInput;
  /** Hidden field that only robots fill in. */
  honeypot: string;
  captchaToken: string;
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_PATTERN = /^[+0-9 ()./-]{6,30}$/;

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

/** Validates the public inquiry form. Throws 400 with the first problem found. */
export const parseInquiryRequest = (raw: unknown): InquiryRequest => {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    throw new BadRequestException("Body must be an object");
  }
  const body = raw as Record<string, unknown>;

  const productSlug = text(body, "productSlug", 200);
  if (!SLUG_PATTERN.test(productSlug)) {
    throw new BadRequestException("productSlug is not valid");
  }
  const kind = text(body, "kind", 20);
  if (!(INQUIRY_KINDS as readonly string[]).includes(kind)) {
    throw new BadRequestException(
      `kind must be one of: ${INQUIRY_KINDS.join(", ")}`,
    );
  }
  const name = text(body, "name", 100);
  if (name.length < 2) {
    throw new BadRequestException("name is required");
  }
  const phone = text(body, "phone", 30);
  if (!PHONE_PATTERN.test(phone)) {
    throw new BadRequestException("phone is not valid");
  }
  const email = text(body, "email", 200);
  if (!EMAIL_PATTERN.test(email)) {
    throw new BadRequestException("email is not valid");
  }
  const message = text(body, "message", 2000);
  if (message.length < 3) {
    throw new BadRequestException("message is required");
  }

  return {
    inquiry: {
      productSlug,
      kind: kind as InquiryKind,
      name,
      phone,
      email,
      message,
    },
    honeypot: text(body, "website", 200),
    captchaToken: text(body, "captchaToken", 2048),
  };
};
