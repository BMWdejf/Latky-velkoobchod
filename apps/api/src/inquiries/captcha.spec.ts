import type { Request } from "express";
import type { SettingsService } from "../settings/settings.service";
import { CaptchaController } from "./captcha.controller";

const controller = (turnstileSiteKey: string, turnstileSecretKey: string) =>
  new CaptchaController({
    get: async () => ({
      inquiry: { turnstileSiteKey, turnstileSecretKey },
    }),
  } as unknown as SettingsService);

const request = (ip: string) => ({ ip, headers: {} }) as unknown as Request;

describe("CaptchaController", () => {
  const env = { ...process.env };
  beforeEach(() => {
    delete process.env.TURNSTILE_SITE_KEY;
    delete process.env.TURNSTILE_SECRET_KEY;
  });
  afterEach(() => {
    process.env = { ...env };
    jest.restoreAllMocks();
  });

  const cloudflare = (success: boolean) =>
    jest
      .spyOn(global, "fetch")
      .mockResolvedValue(new Response(JSON.stringify({ success })));

  it("passes without asking Cloudflare unless both keys are set", async () => {
    const fetch = cloudflare(false);
    const incomplete: [string, string][] = [
      ["", ""],
      ["site", ""],
      ["", "secret"],
    ];
    for (const [site, secret] of incomplete) {
      await expect(
        controller(site, secret).verify({}, request("10.0.0.1")),
      ).resolves.toEqual({ ok: true });
    }
    expect(fetch).not.toHaveBeenCalled();
  });

  it("accepts a token Cloudflare confirms", async () => {
    cloudflare(true);
    await expect(
      controller("site", "secret").verify({ token: "t" }, request("10.0.0.2")),
    ).resolves.toEqual({ ok: true });
  });

  it("rejects a missing or refused token", async () => {
    cloudflare(false);
    for (const body of [null, {}, { token: "" }, { token: "t" }]) {
      await expect(
        controller("site", "secret").verify(body, request("10.0.0.3")),
      ).rejects.toMatchObject({ status: 403 });
    }
  });

  it("limits the attempts from one address", async () => {
    const captcha = controller("", "");
    for (let i = 0; i < 30; i++) {
      await captcha.verify({}, request("10.0.0.4"));
    }
    await expect(captcha.verify({}, request("10.0.0.4"))).rejects.toMatchObject(
      { status: 429 },
    );
  });
});
