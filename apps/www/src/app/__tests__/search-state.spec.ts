import {
  buildHref,
  categoryHref,
  clearFilters,
  hasFilters,
  readSearchState,
  toApiParams,
  toggleValue,
} from "../hledat/search-state";

describe("search state", () => {
  it("reads repeated parameters and defaults the page to 1", () => {
    const state = readSearchState({
      q: "teplákovina",
      availability: ["in_stock", "low_stock"],
      strana: "abc",
    });

    expect(state.q).toBe("teplákovina");
    expect(state.availability).toEqual(["in_stock", "low_stock"]);
    expect(state.page).toBe(1);
  });

  it("builds the URL without empty values and keeps the page only when past 1", () => {
    const state = readSearchState({ q: "lem", strana: "3", category: "" });

    expect(buildHref(state)).toBe("/hledat?q=lem&strana=3");
    expect(buildHref(readSearchState({}))).toBe("/hledat");
  });

  it("toggles a filter value and resets the page", () => {
    const state = { ...readSearchState({ gsm: ["240"] }), page: 4 };

    const added = toggleValue(state, "gsm", "320");
    expect(added.gsm).toEqual(["240", "320"]);
    expect(added.page).toBe(1);

    expect(toggleValue(added, "gsm", "240").gsm).toEqual(["320"]);
  });

  it("converts the page into the API start offset", () => {
    const params = toApiParams({ ...readSearchState({}), page: 3 });

    expect(params.start).toBe("12");
    expect(params.limit).toBe("6");
  });

  it("keeps the chosen size in the URL and sends it to the API", () => {
    const state = readSearchState({ q: "povlečení", size: "140×200" });

    expect(state.size).toEqual(["140×200"]);
    expect(toApiParams(state).size).toEqual(["140×200"]);
    expect(buildHref(state)).toBe(
      `/hledat?q=${encodeURIComponent("povlečení")}&size=${encodeURIComponent("140×200")}`,
    );
  });

  it("keeps filters, paging and clearing on the page of a category", () => {
    expect(categoryHref({ key: "latky", parentKey: null })).toBe("/latky");
    const path = categoryHref({
      key: "latky-teplakoviny",
      parentKey: "latky",
    });
    expect(path).toBe("/latky/teplakoviny");

    const state = {
      ...readSearchState({ strana: "2" }),
      path,
      category: "latky-teplakoviny",
    };
    expect(buildHref(state)).toBe("/latky/teplakoviny?strana=2");
    expect(toApiParams(state).category).toBe("latky-teplakoviny");
    expect(hasFilters(state)).toBe(false);

    const filtered = toggleValue(state, "gsm", "240");
    expect(buildHref(filtered)).toBe("/latky/teplakoviny?gsm=240");
    expect(hasFilters(filtered)).toBe(true);
    expect(buildHref(clearFilters(filtered))).toBe("/latky/teplakoviny");
  });

  it("toggles a size, resets the page and counts it as a filter", () => {
    const state = { ...readSearchState({ q: "pov" }), page: 3 };
    expect(hasFilters(state)).toBe(false);

    const chosen = toggleValue(state, "size", "140×200");
    expect(chosen.size).toEqual(["140×200"]);
    expect(chosen.page).toBe(1);
    expect(hasFilters(chosen)).toBe(true);

    expect(toggleValue(chosen, "size", "140×200").size).toEqual([]);
  });
});
