import { buildSender, parseSender } from "@/lib/sender";

describe("sender", () => {
  it("splits a named and a bare address", () => {
    expect(parseSender("Látky <poptavky@firma.cz>")).toEqual({
      name: "Látky",
      local: "poptavky",
      domain: "firma.cz",
    });
    expect(parseSender("a@b.cz")).toEqual({
      name: "",
      local: "a",
      domain: "b.cz",
    });
    expect(parseSender("")).toEqual({ name: "", local: "", domain: "" });
  });

  it("joins the parts and clears an empty address", () => {
    expect(buildSender({ name: "Lá<tky>", local: "a", domain: "b.cz" })).toBe(
      "Látky <a@b.cz>",
    );
    expect(buildSender({ name: "", local: "a", domain: "b.cz" })).toBe(
      "a@b.cz",
    );
    expect(buildSender({ name: "Látky", local: "", domain: "b.cz" })).toBe("");
  });
});
