import { matchFlexibee } from "./flexibee-match";

const none = { companies: [], contacts: [], byEmail: [] };

describe("matchFlexibee", () => {
  it("is none when neither the company nor the e-mail is known", () => {
    expect(matchFlexibee({ ...none, email: "a@firma.cz" })).toEqual({
      flexibeeId: null,
      match: "none",
    });
  });

  it("matches an e-mail kept on the company itself", () => {
    expect(
      matchFlexibee({
        ...none,
        companies: [{ id: "12", email: "Info@firma.cz, a@firma.cz" }],
        email: "A@firma.cz",
      }),
    ).toEqual({ flexibeeId: "12", match: "email_claimed" });
  });

  it("matches an e-mail of a contact of the same company", () => {
    expect(
      matchFlexibee({
        ...none,
        companies: [{ id: "12", email: "" }],
        contacts: [{ id: "5", "firma@ref": "/c/x/adresar/12.json" }],
        email: "a@firma.cz",
      }),
    ).toEqual({ flexibeeId: "12", match: "email_claimed" });
  });

  it("sends a known company with a foreign e-mail to a manual check", () => {
    expect(
      matchFlexibee({
        ...none,
        companies: [{ id: "12", email: "info@firma.cz" }],
        contacts: [{ id: "5", "firma@ref": "/c/x/adresar/99.json" }],
        email: "someone@gmail.com",
      }),
    ).toEqual({ flexibeeId: "12", match: "review" });
  });

  it("only reports the company when no e-mail is compared", () => {
    expect(
      matchFlexibee({ ...none, companies: [{ id: "12" }], email: null }),
    ).toEqual({ flexibeeId: "12", match: "none" });
  });

  it("sends an e-mail known under another company to a manual check", () => {
    expect(
      matchFlexibee({
        ...none,
        contacts: [{ id: "5", "firma@ref": "/c/x/adresar/99.json" }],
        email: "a@firma.cz",
      }),
    ).toEqual({ flexibeeId: "99", match: "review" });
    expect(
      matchFlexibee({ ...none, byEmail: [{ id: "7" }], email: "a@firma.cz" }),
    ).toEqual({ flexibeeId: "7", match: "review" });
  });
});
