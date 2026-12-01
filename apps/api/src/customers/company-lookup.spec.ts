import { isValidIco, parseAres, parseVies } from "./company-lookup";

describe("isValidIco", () => {
  it("accepts a number with a correct check digit", () => {
    expect(isValidIco("45274649")).toBe(true);
    expect(isValidIco("27082440")).toBe(true);
  });

  it("rejects a wrong check digit, wrong length and letters", () => {
    expect(isValidIco("45274640")).toBe(false);
    expect(isValidIco("4527464")).toBe(false);
    expect(isValidIco("4527464a")).toBe(false);
  });
});

describe("parseAres", () => {
  it("maps the name, seat and VAT number", () => {
    expect(
      parseAres({
        ico: "45274649",
        obchodniJmeno: "ČEZ, a. s.",
        dic: "CZ45274649",
        sidlo: { textovaAdresa: "Duhová 1444/2, Michle, 14000 Praha 4" },
      }),
    ).toEqual({
      name: "ČEZ, a. s.",
      address: "Duhová 1444/2, Michle, 14000 Praha 4",
      ico: "45274649",
      vatId: "CZ45274649",
    });
  });

  it("returns null without a name", () => {
    expect(parseAres({ ico: "1" })).toBeNull();
    expect(parseAres(null)).toBeNull();
  });
});

describe("parseVies", () => {
  it("maps a valid number and drops the placeholder dashes", () => {
    expect(
      parseVies(
        {
          isValid: true,
          name: "Nordic Studio",
          address: "Mlynské nivy 16\n82109 Bratislava",
        },
        "SK",
        "2023456789",
      ),
    ).toEqual({
      status: "ok",
      company: {
        name: "Nordic Studio",
        address: "Mlynské nivy 16, 82109 Bratislava",
        ico: null,
        vatId: "SK2023456789",
      },
    });
    expect(
      parseVies({ isValid: true, name: "---", address: "---" }, "SK", "1"),
    ).toMatchObject({ company: { name: "", address: "" } });
  });

  it("tells an invalid number from an unavailable service", () => {
    expect(
      parseVies({ isValid: false, userError: "INVALID" }, "SK", "999"),
    ).toEqual({ status: "not_found" });
    expect(
      parseVies({ isValid: false, userError: "MS_UNAVAILABLE" }, "SK", "999"),
    ).toEqual({ status: "unavailable" });
    expect(parseVies("nonsense", "SK", "999")).toEqual({
      status: "unavailable",
    });
  });
});
