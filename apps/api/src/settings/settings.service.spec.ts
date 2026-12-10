import { randomBytes } from "node:crypto";
import type { Pool } from "pg";
import { DEFAULT_CHECKOUT_SETTINGS } from "../checkout/checkout-settings";
import { DEFAULT_FOOTER_SETTINGS } from "../footer/footer-settings";
import { DEFAULT_INQUIRY_SETTINGS } from "../inquiries/inquiry-settings";
import { DEFAULT_PRODUCT_TEMPLATE_SETTINGS } from "../products/product-templates";
import { SettingsService } from "./settings.service";

describe("SettingsService (Postgres)", () => {
  const originalUrl = process.env.DATABASE_URL;
  let query: jest.Mock;
  let service: SettingsService;

  beforeEach(() => {
    process.env.DATABASE_URL = "postgresql://test";
    query = jest.fn().mockResolvedValue({ rows: [] });
    service = new SettingsService({ query } as unknown as Pool);
  });

  afterEach(() => {
    if (originalUrl === undefined) {
      delete process.env.DATABASE_URL;
    } else {
      process.env.DATABASE_URL = originalUrl;
    }
  });

  it("returns the global stock default when no row exists", async () => {
    await expect(service.get()).resolves.toEqual({
      warehouseId: null,
      rules: [],
      productTemplates: DEFAULT_PRODUCT_TEMPLATE_SETTINGS,
      inquiry: DEFAULT_INQUIRY_SETTINGS,
      checkout: DEFAULT_CHECKOUT_SETTINGS,
      footer: DEFAULT_FOOTER_SETTINGS,
    });
  });

  it("creates the table on first use", async () => {
    await service.get();

    expect(query.mock.calls[0]?.[0]).toMatch(
      /CREATE TABLE IF NOT EXISTS app_settings/,
    );
  });

  it("stores the footer texts and keeps them when another setting changes", async () => {
    let value: unknown;
    query.mockImplementation(async (sql: string, params?: string[]) => {
      if (sql.startsWith("INSERT")) {
        value = JSON.parse(params?.[1] ?? "null");
      }
      return { rows: sql.startsWith("SELECT") && value ? [{ value }] : [] };
    });
    const footer = {
      ...DEFAULT_FOOTER_SETTINGS,
      helpdesk: { ...DEFAULT_FOOTER_SETTINGS.helpdesk, phone: "+420 1" },
    };

    await service.update({ footer });
    await service.update({ warehouseId: "9" });

    await expect(service.get()).resolves.toMatchObject({ footer });
  });

  it("upserts the warehouse id", async () => {
    query.mockImplementation(async (sql: string) =>
      sql.startsWith("SELECT")
        ? { rows: [{ value: { warehouseId: "7", rules: [] } }] }
        : { rows: [] },
    );

    await expect(
      service.update({ warehouseId: "9", rules: [] }),
    ).resolves.toEqual({
      warehouseId: "9",
      rules: [],
      productTemplates: DEFAULT_PRODUCT_TEMPLATE_SETTINGS,
      inquiry: DEFAULT_INQUIRY_SETTINGS,
      checkout: DEFAULT_CHECKOUT_SETTINGS,
      footer: DEFAULT_FOOTER_SETTINGS,
    });

    const upsert = query.mock.calls.find(([sql]) =>
      String(sql).startsWith("INSERT"),
    );
    expect(upsert?.[1]).toEqual([
      "app",
      JSON.stringify({
        warehouseId: "9",
        rules: [],
        productTemplates: DEFAULT_PRODUCT_TEMPLATE_SETTINGS,
        inquiry: DEFAULT_INQUIRY_SETTINGS,
        checkout: DEFAULT_CHECKOUT_SETTINGS,
        footer: DEFAULT_FOOTER_SETTINGS,
      }),
    ]);
  });

  it("stores the rules with the warehouse", async () => {
    await service.update({
      rules: [{ field: "stock", op: "gt", value: 0 }],
    });

    const upsert = query.mock.calls.find(([sql]) =>
      String(sql).startsWith("INSERT"),
    );
    expect(JSON.parse(upsert?.[1][1] as string)).toEqual({
      warehouseId: null,
      rules: [{ field: "stock", op: "gt", value: 0 }],
      productTemplates: DEFAULT_PRODUCT_TEMPLATE_SETTINGS,
      inquiry: DEFAULT_INQUIRY_SETTINGS,
      checkout: DEFAULT_CHECKOUT_SETTINGS,
      footer: DEFAULT_FOOTER_SETTINGS,
    });
  });

  it("clears the warehouse when set to null", async () => {
    await expect(
      service.update({ warehouseId: null, rules: [] }),
    ).resolves.toEqual({
      warehouseId: null,
      rules: [],
      productTemplates: DEFAULT_PRODUCT_TEMPLATE_SETTINGS,
      inquiry: DEFAULT_INQUIRY_SETTINGS,
      checkout: DEFAULT_CHECKOUT_SETTINGS,
      footer: DEFAULT_FOOTER_SETTINGS,
    });
  });

  it("treats a blank stored warehouse id as unset", async () => {
    query.mockResolvedValue({
      rows: [{ value: { warehouseId: "   ", rules: [] } }],
    });

    await expect(service.get()).resolves.toEqual({
      warehouseId: null,
      rules: [],
      productTemplates: DEFAULT_PRODUCT_TEMPLATE_SETTINGS,
      inquiry: DEFAULT_INQUIRY_SETTINGS,
      checkout: DEFAULT_CHECKOUT_SETTINGS,
      footer: DEFAULT_FOOTER_SETTINGS,
    });
  });

  it("fails clearly when DATABASE_URL is missing", async () => {
    delete process.env.DATABASE_URL;

    await expect(service.get()).rejects.toThrow("Database is not configured");
    expect(query).not.toHaveBeenCalled();
  });
});

describe("SettingsService inquiry secrets", () => {
  const key = randomBytes(32);
  const originalUrl = process.env.DATABASE_URL;
  const originalKey = process.env.SETTINGS_ENCRYPTION_KEY;
  let stored: unknown;
  let service: SettingsService;

  const inquiry = {
    turnstileSiteKey: "site",
    turnstileSecretKey: "turnstile-secret",
    resendApiKey: "re_secret",
    emailFrom: "a@b.cz",
    emailTo: "c@d.cz",
  };

  beforeEach(() => {
    process.env.DATABASE_URL = "postgresql://test";
    process.env.SETTINGS_ENCRYPTION_KEY = key.toString("base64");
    stored = undefined;
    const query = jest.fn(async (sql: string, params?: unknown[]) => {
      if (sql.startsWith("INSERT")) {
        stored = JSON.parse(params?.[1] as string);
        return { rows: [] };
      }
      return {
        rows: sql.startsWith("SELECT") && stored ? [{ value: stored }] : [],
      };
    });
    service = new SettingsService({ query } as unknown as Pool);
  });

  afterEach(() => {
    process.env.DATABASE_URL = originalUrl;
    if (originalKey === undefined) {
      delete process.env.SETTINGS_ENCRYPTION_KEY;
    } else {
      process.env.SETTINGS_ENCRYPTION_KEY = originalKey;
    }
  });

  it("stores the secrets encrypted and reads them back in plain text", async () => {
    await service.update({ inquiry });

    const text = JSON.stringify(stored);
    expect(text).not.toContain("turnstile-secret");
    expect(text).not.toContain("re_secret");
    expect((await service.get()).inquiry).toEqual(inquiry);
  });

  it("keeps the encrypted secrets when another setting is saved", async () => {
    await service.update({ inquiry });
    const before = JSON.stringify((stored as { inquiry: unknown }).inquiry);

    await service.update({ warehouseId: "9" });

    expect(JSON.stringify((stored as { inquiry: unknown }).inquiry)).toBe(
      before,
    );
    expect((await service.get()).inquiry.resendApiKey).toBe("re_secret");
  });

  it("refuses to save a new secret without a master key", async () => {
    delete process.env.SETTINGS_ENCRYPTION_KEY;
    await expect(service.update({ inquiry })).rejects.toThrow(
      /SETTINGS_ENCRYPTION_KEY/,
    );
  });

  it("does not lose stored secrets when another setting is saved without the key", async () => {
    await service.update({ inquiry });
    const before = JSON.stringify((stored as { inquiry: unknown }).inquiry);
    delete process.env.SETTINGS_ENCRYPTION_KEY;

    await service.update({ warehouseId: "9" });

    expect(JSON.stringify((stored as { inquiry: unknown }).inquiry)).toBe(
      before,
    );
  });
});
