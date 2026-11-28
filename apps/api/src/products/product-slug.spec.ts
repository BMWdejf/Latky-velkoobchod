import { slugify, uniqueSlugs } from "./product-slug";

describe("slugify", () => {
  it("removes Czech diacritics and joins words with dashes", () => {
    expect(slugify("Teplákovina Hořčicová")).toBe("teplakovina-horcicova");
    expect(slugify("POVLEČENÍ LUČNÍ KVĚTY")).toBe("povleceni-lucni-kvety");
  });

  it("keeps digits and drops punctuation", () => {
    expect(slugify("obklad 19,8x19,8 (žlutý)")).toBe("obklad-19-8x19-8-zluty");
  });

  it("falls back for empty names", () => {
    expect(slugify("  --  ")).toBe("produkt");
  });
});

describe("uniqueSlugs", () => {
  it("keeps the plain slug when the name is unique", () => {
    const slugs = uniqueSlugs([{ id: "1", name: "Bavlna" }]);
    expect(slugs.get("1")).toBe("bavlna");
  });

  it("adds the id to duplicated names", () => {
    const slugs = uniqueSlugs([
      { id: "1", name: "Bavlna" },
      { id: "2", name: "Bavlna" },
      { id: "3", name: "Len" },
    ]);
    expect(slugs.get("1")).toBe("bavlna-1");
    expect(slugs.get("2")).toBe("bavlna-2");
    expect(slugs.get("3")).toBe("len");
  });

  it("adds the id when the slug would clash with a site route", () => {
    const slugs = uniqueSlugs([{ id: "9", name: "Admin" }]);
    expect(slugs.get("9")).toBe("admin-9");
  });
});
