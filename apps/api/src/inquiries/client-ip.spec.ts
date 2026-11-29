import type { Request } from "express";
import { clientIp } from "./client-ip";

const request = (headers: Record<string, string>, ip = "10.0.0.5"): Request =>
  ({ headers, ip }) as unknown as Request;

describe("clientIp", () => {
  it("uses the visitor address only from our own web server", () => {
    expect(
      clientIp(
        request({ "x-admin-token": "secret", "x-client-ip": "203.0.113.7" }),
        "secret",
      ),
    ).toBe("203.0.113.7");
  });

  it("ignores the header without the right token", () => {
    expect(clientIp(request({ "x-client-ip": "203.0.113.7" }), "secret")).toBe(
      "10.0.0.5",
    );
    expect(
      clientIp(
        request({ "x-admin-token": "wrong", "x-client-ip": "203.0.113.7" }),
        "secret",
      ),
    ).toBe("10.0.0.5");
  });

  it("never reads x-forwarded-for", () => {
    expect(
      clientIp(request({ "x-forwarded-for": "203.0.113.7" }), "secret"),
    ).toBe("10.0.0.5");
  });

  it("ignores a header that is not an IP address", () => {
    expect(
      clientIp(
        request({ "x-admin-token": "secret", "x-client-ip": "not-an-ip" }),
        "secret",
      ),
    ).toBe("10.0.0.5");
  });
});
