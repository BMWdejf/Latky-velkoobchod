import { BadRequestException } from "@nestjs/common";
import { parseCompanyQuery, parseRegistrationRequest } from "./customer";

const valid = {
  mode: "cz",
  ico: "45274649",
  contactName: "Eliška Dvořáková",
  position: "Nákupčí",
  email: "nakup@firma.cz",
  phone: "+420 777 456 123",
  activity: "custom_tailoring",
  annualVolume: "500_2000",
  wantsSamples: true,
  businessConsent: true,
  termsConsent: true,
};

describe("parseCompanyQuery", () => {
  it("accepts a Czech IČO", () => {
    expect(parseCompanyQuery({ mode: "cz", ico: "45274649" })).toMatchObject({
      mode: "cz",
      ico: "45274649",
    });
  });

  it("strips the country prefix and spaces of an EU VAT number", () => {
    expect(
      parseCompanyQuery({
        mode: "eu",
        countryCode: "sk",
        vatNumber: "SK 2023 456 789",
      }),
    ).toMatchObject({ countryCode: "SK", vatNumber: "2023456789" });
  });

  it("rejects bad input", () => {
    expect(() => parseCompanyQuery({ mode: "cz", ico: "12" })).toThrow(
      BadRequestException,
    );
    expect(() =>
      parseCompanyQuery({ mode: "eu", countryCode: "US", vatNumber: "123456" }),
    ).toThrow(BadRequestException);
    expect(() =>
      parseCompanyQuery({ mode: "eu", countryCode: "SK", vatNumber: "1'; --" }),
    ).toThrow(BadRequestException);
  });
});

describe("parseRegistrationRequest", () => {
  it("accepts a complete registration", () => {
    const { registration, honeypot } = parseRegistrationRequest(valid);
    expect(registration.email).toBe("nakup@firma.cz");
    expect(registration.wantsSamples).toBe(true);
    expect(registration.marketingConsent).toBe(false);
    expect(honeypot).toBe("");
  });

  it("requires the consents", () => {
    expect(() =>
      parseRegistrationRequest({ ...valid, termsConsent: false }),
    ).toThrow(BadRequestException);
  });

  it("rejects e-mails with characters that could break a Flexibee filter", () => {
    expect(() =>
      parseRegistrationRequest({ ...valid, email: "a'b@firma.cz" }),
    ).toThrow(BadRequestException);
  });

  it("rejects a typed-in registration number with special characters", () => {
    expect(() =>
      parseRegistrationRequest({
        ...valid,
        mode: "eu",
        ico: undefined,
        countryCode: "SK",
        vatNumber: "2023456789",
        manual: {
          name: "Firma",
          registrationNumber: "1' or id > 0 or ic = '",
          address: "Ulice 1, Praha",
        },
      }),
    ).toThrow(BadRequestException);
  });

  it("requires the typed-in company details to be complete", () => {
    expect(() =>
      parseRegistrationRequest({
        ...valid,
        mode: "eu",
        ico: undefined,
        countryCode: "SK",
        vatNumber: "2023456789",
        manual: { name: "A", address: "" },
      }),
    ).toThrow(BadRequestException);
  });
});
