import { render, screen } from "@testing-library/react";
import { SearchFilters } from "../hledat/search-filters";
import { readSearchState } from "../hledat/search-state";

const facets = {
  availability: [],
  fabricType: [],
  gsm: [],
  widthCm: [],
  certification: [],
  size: [
    { value: "140×200", count: 1 },
    { value: "140×220", count: 1 },
    { value: "200×220", count: 2 },
  ],
  price: null,
};

describe("SearchFilters size", () => {
  it("offers the sizes of the variants", () => {
    render(
      <SearchFilters
        state={readSearchState({ q: "povlečení" })}
        facets={facets}
        showPrices
      />,
    );

    expect(screen.getByText("Rozměr")).toBeTruthy();
    expect(screen.getByRole("link", { name: /140×200 cm/ })).toBeTruthy();
    expect(screen.getByRole("link", { name: /200×220 cm \(2\)/ })).toBeTruthy();
  });

  it("links a size to the search for it, keeping the query", () => {
    render(
      <SearchFilters
        state={readSearchState({ q: "povlečení" })}
        facets={facets}
        showPrices
      />,
    );

    const href = screen
      .getByRole("link", { name: /140×200 cm/ })
      .getAttribute("href");
    expect(href).toContain(`q=${encodeURIComponent("povlečení")}`);
    expect(href).toContain(`size=${encodeURIComponent("140×200")}`);
  });

  it("marks the chosen size and offers to clear it", () => {
    render(
      <SearchFilters
        state={readSearchState({ q: "pov", size: "140×200" })}
        facets={facets}
        showPrices
      />,
    );

    expect(
      screen
        .getByRole("link", { name: /140×200 cm/ })
        .getAttribute("aria-current"),
    ).toBe("true");
    expect(screen.getByRole("link", { name: "Zrušit filtry" })).toBeTruthy();
  });

  it("is also offered to a visitor who is not signed in, since a size is no price", () => {
    render(
      <SearchFilters
        state={readSearchState({})}
        facets={facets}
        showPrices={false}
      />,
    );

    expect(screen.getByText("Rozměr")).toBeTruthy();
  });

  it("is left out when there are no variants", () => {
    render(
      <SearchFilters
        state={readSearchState({})}
        facets={{ ...facets, size: [] }}
        showPrices
      />,
    );

    expect(screen.queryByText("Rozměr")).toBeNull();
  });
});
