import { BadRequestException } from "@nestjs/common";
import { parseInquiryRequest } from "./inquiry";
import { buildInquiryEmail, loadInquiryEmailConfig } from "./inquiry-email";
import { RateLimiter } from "./rate-limiter";
import { verifyTurnstile } from "./turnstile";

const valid = {
  productSlug: "bavlnene-povleceni-vzor-c-1",
  kind: "dotaz",
  name: "Jana Nováková",
  phone: "+420 777 123 456",
  email: "jana@penzion.cz",
  message: "Máte skladem 20 sad?",
  website: "",
  captchaToken: "token",
};

describe("parseInquiryRequest", () => {
  it("accepts a valid form and trims the text", () => {
    const parsed = parseInquiryRequest({ ...valid, name: "  Jana  " });
    expect(parsed.inquiry.name).toBe("Jana");
    expect(parsed.inquiry.kind).toBe("dotaz");
    expect(parsed.honeypot).toBe("");
    expect(parsed.captchaToken).toBe("token");
  });

  it.each([
    ["productSlug", "Neplatný slug!"],
    ["kind", "jiné"],
    ["name", "J"],
    ["phone", "abc"],
    ["email", "bez-zavinace"],
    ["message", "ab"],
  ])("rejects an invalid %s", (key, value) => {
    expect(() => parseInquiryRequest({ ...valid, [key]: value })).toThrow(
      BadRequestException,
    );
  });

  it("rejects a message that is too long", () => {
    expect(() =>
      parseInquiryRequest({ ...valid, message: "a".repeat(2001) }),
    ).toThrow(BadRequestException);
  });

  it("returns the hidden field so the controller can drop robots", () => {
    expect(
      parseInquiryRequest({ ...valid, website: "http://spam" }).honeypot,
    ).toBe("http://spam");
  });
});

describe("RateLimiter", () => {
  it("allows up to the limit per key and window", () => {
    const limiter = new RateLimiter(2, 1000);
    expect(limiter.allow("a", 0)).toBe(true);
    expect(limiter.allow("a", 100)).toBe(true);
    expect(limiter.allow("a", 200)).toBe(false);
    expect(limiter.allow("b", 200)).toBe(true);
    expect(limiter.allow("a", 1100)).toBe(true);
  });
});

describe("RateLimiter memory", () => {
  it("keeps at most maxKeys keys and forgets expired ones first", () => {
    const limiter = new RateLimiter(5, 1000, 3);
    for (const key of ["a", "b", "c", "d", "e"]) {
      limiter.allow(key, 0);
    }
    // "a" and "b" were dropped as the oldest keys, so they start fresh.
    for (let i = 0; i < 5; i++) {
      expect(limiter.allow("e", 10)).toBe(i < 4);
    }
  });
});

describe("verifyTurnstile", () => {
  const originalFetch = global.fetch;
  afterEach(() => {
    global.fetch = originalFetch;
  });

  it("rejects an empty token without calling Cloudflare", async () => {
    global.fetch = jest.fn();
    await expect(verifyTurnstile("", "secret", null)).resolves.toBe(false);
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it("accepts a token that Cloudflare confirms", async () => {
    global.fetch = jest
      .fn()
      .mockResolvedValue({ json: async () => ({ success: true }) });
    await expect(verifyTurnstile("t", "secret", "1.2.3.4")).resolves.toBe(true);
  });

  it("rejects a refused token and an unreachable Cloudflare", async () => {
    global.fetch = jest
      .fn()
      .mockResolvedValue({ json: async () => ({ success: false }) });
    await expect(verifyTurnstile("t", "secret", null)).resolves.toBe(false);
    global.fetch = jest.fn().mockRejectedValue(new Error("down"));
    await expect(verifyTurnstile("t", "secret", null)).resolves.toBe(false);
  });
});

describe("inquiry e-mail", () => {
  it("builds a plain text mail with the customer's details", () => {
    const mail = buildInquiryEmail(parseInquiryRequest(valid).inquiry, {
      name: "Povlečení",
      sku: "POV-1",
    });
    expect(mail.subject).toBe("Dotaz: Povlečení");
    expect(mail.text).toContain("Telefon: +420 777 123 456");
    expect(mail.text).toContain("Máte skladem 20 sad?");
  });

  it("is configured only when key, sender and recipient are set", () => {
    expect(
      loadInquiryEmailConfig({ resendApiKey: "k", emailFrom: "", emailTo: "" }),
    ).toBeNull();
    expect(
      loadInquiryEmailConfig({
        resendApiKey: "k",
        emailFrom: "a@b.cz",
        emailTo: "c@d.cz",
      }),
    ).toEqual({ apiKey: "k", from: "a@b.cz", to: "c@d.cz" });
  });
});
