import {
  MAX_BODY_CHARS,
  redactUrl,
  redactValue,
  serializeBody,
} from "./log-redact";

describe("log redaction", () => {
  it("hides sensitive keys at any depth", () => {
    expect(
      redactValue({ id: 1, password: "x", nested: { apiKey: "k" } }),
    ).toEqual({
      id: 1,
      password: "[skryto]",
      nested: { apiKey: "[skryto]" },
    });
  });

  it("hides personal data fields", () => {
    expect(
      redactValue({
        email: "a@b.cz",
        deliveryAddress: "x",
        companyName: "y",
        qty: 2,
      }),
    ).toEqual({
      email: "[skryto]",
      deliveryAddress: "[skryto]",
      companyName: "[skryto]",
      qty: 2,
    });
  });

  it("parses JSON strings and redacts them", () => {
    expect(serializeBody('{"token":"abc","a":1}')).toBe(
      '{"token":"[skryto]","a":1}',
    );
  });

  it("does not keep non-JSON bodies", () => {
    expect(serializeBody("password=abc")).toBe("[ne-JSON tělo, 12 znaků]");
  });

  it("cuts long JSON bodies", () => {
    const long = serializeBody({ a: "x".repeat(MAX_BODY_CHARS + 50) }) ?? "";
    expect(long).toContain("zkráceno");
  });

  it("returns null for an empty body", () => {
    expect(serializeBody(undefined)).toBeNull();
    expect(serializeBody("")).toBeNull();
  });

  it("hides secret query parameters", () => {
    expect(redactUrl("/x?a=1&token=abc&b=2")).toBe("/x?a=1&token=[skryto]&b=2");
  });
});
