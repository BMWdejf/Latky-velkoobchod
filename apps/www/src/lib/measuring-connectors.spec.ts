import {
  parseAccessibleCustomers,
  parseClientAccounts,
  parseConversions,
} from "./google-ads";
import { buildMetaAuthUrl, metaCredentials, parseAdAccounts } from "./meta-ads";
import { parseSklikAccounts, parseSklikConversions } from "./sklik";

describe("Google Ads", () => {
  it("reads account ids", () => {
    expect(
      parseAccessibleCustomers({
        resourceNames: ["customers/123", "customers/x", 5],
      }),
    ).toEqual(["123"]);
    expect(parseAccessibleCustomers(null)).toEqual([]);
  });

  it("keeps enabled advertising accounts only", () => {
    const row = (id: string, manager: boolean, status = "ENABLED") => ({
      customerClient: { id, manager, status, descriptiveName: `Účet ${id}` },
    });
    expect(
      parseClientAccounts(
        {
          results: [row("1", true), row("2", false), row("3", false, "CLOSED")],
        },
        "1",
      ),
    ).toEqual([{ id: "2", loginId: "1", name: "Účet 2" }]);
  });

  it("takes the conversion ID and label from the event snippet", () => {
    const action = (name: string, eventSnippet: string) => ({
      conversionAction: { name, tagSnippets: [{ eventSnippet }] },
    });
    expect(
      parseConversions({
        results: [
          action(
            "Objednávka",
            "gtag('event', 'conversion', {'send_to': 'AW-987/AbC-d_1'});",
          ),
          action("Bez štítku", "<script></script>"),
        ],
      }),
    ).toEqual([
      { name: "Objednávka", conversionId: "AW-987", label: "AbC-d_1" },
    ]);
  });
});

describe("Meta", () => {
  it("needs both app values", () => {
    expect(metaCredentials({ META_APP_ID: "1" })).toBeNull();
    expect(metaCredentials({ META_APP_ID: "1", META_APP_SECRET: "s" })).toEqual(
      { appId: "1", appSecret: "s" },
    );
  });

  it("asks for read-only access", () => {
    const url = new URL(buildMetaAuthUrl("1", "https://x.test/cb", "s"));
    expect(url.searchParams.get("scope")).toBe("ads_read");
    expect(url.searchParams.get("redirect_uri")).toBe("https://x.test/cb");
  });

  it("lists accounts that have a pixel", () => {
    expect(
      parseAdAccounts({
        data: [
          {
            id: "act_1",
            name: "Látky",
            adspixels: { data: [{ id: "55", name: "Web" }] },
          },
          { id: "act_2", name: "Bez pixelu" },
        ],
      }),
    ).toEqual([
      { id: "act_1", name: "Látky", pixels: [{ id: "55", name: "Web" }] },
    ]);
  });
});

describe("Sklik", () => {
  it("lists the own account and live foreign ones", () => {
    expect(
      parseSklikAccounts({
        user: { username: "ja@seznam.cz" },
        foreignAccounts: [
          { userId: 7, username: "klient", relationStatus: "live" },
          { userId: 8, username: "cizí", relationStatus: "offer" },
        ],
      }),
    ).toEqual([
      { userId: "", name: "ja@seznam.cz" },
      { userId: "7", name: "klient" },
    ]);
  });

  it("skips removed conversions", () => {
    expect(
      parseSklikConversions({
        conversions: [
          { id: 100, name: "Objednávka", removed: false },
          { id: 101, name: "Stará", removed: true },
        ],
      }),
    ).toEqual([{ id: "100", name: "Objednávka" }]);
  });
});
