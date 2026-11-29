import { BadRequestException } from "@nestjs/common";
import {
  DEFAULT_INQUIRY_SETTINGS,
  effectiveInquiryConfig,
  mergeInquirySettings,
  toInquiryView,
} from "./inquiry-settings";

const stored = {
  turnstileSiteKey: "site",
  turnstileSecretKey: "secret",
  resendApiKey: "re_key",
  emailFrom: "Látky <poptavky@firma.cz>",
  emailTo: "obchod@firma.cz",
};

describe("inquiry settings", () => {
  it("never shows the secrets, only whether they are set", () => {
    const view = toInquiryView(stored, true);
    expect(view).toEqual({
      turnstileSiteKey: "site",
      emailFrom: "Látky <poptavky@firma.cz>",
      emailTo: "obchod@firma.cz",
      turnstileSecretKeySet: true,
      resendApiKeySet: true,
      encryptionConfigured: true,
    });
    expect(JSON.stringify(view)).not.toContain("secret");
    expect(JSON.stringify(view)).not.toContain("re_key");
  });

  it("keeps a secret that is left empty and replaces one that is typed", () => {
    const kept = mergeInquirySettings(stored, {
      turnstileSiteKey: "site2",
      emailFrom: "a@b.cz",
      emailTo: "c@d.cz",
      turnstileSecretKey: "",
    });
    expect(kept.turnstileSecretKey).toBe("secret");
    expect(kept.resendApiKey).toBe("re_key");
    expect(kept.turnstileSiteKey).toBe("site2");

    const replaced = mergeInquirySettings(stored, {
      turnstileSiteKey: "site",
      emailFrom: "a@b.cz",
      emailTo: "c@d.cz",
      resendApiKey: "re_new",
    });
    expect(replaced.resendApiKey).toBe("re_new");
  });

  it("removes a secret only when it is listed in clearSecrets", () => {
    const cleared = mergeInquirySettings(stored, {
      turnstileSiteKey: "site",
      emailFrom: "a@b.cz",
      emailTo: "c@d.cz",
      clearSecrets: ["turnstileSecretKey"],
    });
    expect(cleared.turnstileSecretKey).toBe("");
    expect(cleared.resendApiKey).toBe("re_key");
  });

  it.each([
    { emailTo: "neni-email" },
    { emailFrom: "<<zle>>" },
    { turnstileSiteKey: "mezera v klíči" },
  ])("rejects an invalid value %p", (bad) => {
    expect(() =>
      mergeInquirySettings(DEFAULT_INQUIRY_SETTINGS, {
        turnstileSiteKey: "",
        emailFrom: "",
        emailTo: "",
        ...bad,
      }),
    ).toThrow(BadRequestException);
  });

  it("uses the environment only where the saved value is empty", () => {
    const config = effectiveInquiryConfig(
      { ...DEFAULT_INQUIRY_SETTINGS, emailTo: "uložený@firma.cz" },
      { TURNSTILE_SECRET_KEY: "env-secret", INQUIRY_EMAIL_TO: "env@firma.cz" },
    );
    expect(config.turnstileSecretKey).toBe("env-secret");
    expect(config.emailTo).toBe("uložený@firma.cz");
  });
});
