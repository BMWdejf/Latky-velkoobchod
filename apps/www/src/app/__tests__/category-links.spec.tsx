import { render, screen } from "@testing-library/react";
import { NavigationLinks } from "../_components/site-header";

jest.mock("@/lib/products", () => ({ fetchCategories: jest.fn() }));
jest.mock("../_components/cart-link", () => ({ CartLink: () => null }));

const hrefs = () =>
  screen
    .getAllByRole("link")
    .map((link) => [link.textContent, link.getAttribute("href")]);

describe("main menu", () => {
  it("links every category to its search results", () => {
    render(
      <NavigationLinks
        categories={[
          { key: "latky", label: "Látky", parentKey: null, count: 2 },
          {
            key: "latky-teplakoviny",
            label: "Teplákoviny",
            parentKey: "latky",
            count: 1,
          },
        ]}
      />,
    );

    expect(hrefs()).toEqual([
      ["Vše v katalogu", "/hledat"],
      ["Látky", "/hledat?category=latky"],
      ["Teplákoviny", "/hledat?category=latky-teplakoviny"],
    ]);
  });

  it("still offers the whole catalogue without categories", () => {
    render(<NavigationLinks categories={[]} />);

    expect(hrefs()).toEqual([["Vše v katalogu", "/hledat"]]);
  });
});
