import {
  MAX_BODY_CHARS,
  redactUrl,
  redactValue,
  serializeBody,
} from "./log-redact";

describe("log redaction", () => {
  it("hides sensitive keys at any depth", () => {
    expect(
      redactValue({ email: "a@b.cz", password: "x", nested: { apiKey: "k" } }),
    ).toEqual({
      email: "a@b.cz",
      password: "[skryto]",
      nested: { apiKey: "[skryto]" },
    });
  });

  it("parses JSON strings and redacts them", () => {
    expect(serializeBody('{"token":"abc","a":1}')).toBe(
      '{"token":"[skryto]","a":1}',
    );
  });

  it("keeps plain text and cuts long bodies", () => {
    expect(serializeBody("hello")).toBe("hello");
    const long = serializeBody("x".repeat(MAX_BODY_CHARS + 50)) ?? "";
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
