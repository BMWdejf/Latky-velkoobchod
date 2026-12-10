import {
  DEFAULT_FOOTER_SETTINGS,
  parseFooterSettings,
  storedFooterSettings,
} from "./footer-settings";

describe("footer settings", () => {
  it("trims texts and drops empty lines", () => {
    const parsed = parseFooterSettings({
      ...DEFAULT_FOOTER_SETTINGS,
      columns: [
        { title: " Sortiment ", items: [" Len ", "", "  "] },
        ...DEFAULT_FOOTER_SETTINGS.columns.slice(1),
      ],
    });
    expect(parsed.columns[0]).toEqual({ title: "Sortiment", items: ["Len"] });
  });

  it("refuses a wrong number of columns and too long texts", () => {
    expect(() =>
      parseFooterSettings({ ...DEFAULT_FOOTER_SETTINGS, columns: [] }),
    ).toThrow();
    expect(() =>
      parseFooterSettings({
        ...DEFAULT_FOOTER_SETTINGS,
        helpdesk: {
          ...DEFAULT_FOOTER_SETTINGS.helpdesk,
          phone: "1".repeat(121),
        },
      }),
    ).toThrow();
  });

  it("falls back to the default footer when nothing is stored", () => {
    expect(storedFooterSettings(undefined)).toBe(DEFAULT_FOOTER_SETTINGS);
  });
});
