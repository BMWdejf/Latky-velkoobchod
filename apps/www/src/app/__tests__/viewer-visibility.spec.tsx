import { fireEvent, render, screen } from "@testing-library/react";

jest.mock("../_product-templates/inquiry-actions", () => ({
  submitInquiryAction: jest.fn(),
}));

import type { Product, SetItem } from "@/lib/products";

jest.mock("../kosik/actions", () => ({
  addToCartAction: jest.fn(),
  setCartQuantityAction: jest.fn(),
  removeFromCartAction: jest.fn(),
}));
import { ProductCard } from "../_components/product-card";
import { SetConfigurator } from "../_product-templates/set-configurator";

const product: Product = {
  id: "1",
  sku: "POV-046",
  name: "Povlečení Luční květy",
  unitPrice: 690,
  currency: "CZK",
  unit: "ks",
  stock: 35,
  stockStatus: "in_stock",
  minOrder: null,
  width: null,
  weight: null,
  composition: null,
  imageUrl: null,
  notice: null,
  slug: "povleceni-luzni-kvety",
  hasVariants: false,
  fromPrice: null,
};

const hidden: Product = {
  ...product,
  unitPrice: null,
  stock: null,
  stockStatus: null,
};

const item: SetItem = {
  id: "1",
  name: "Standard",
  unit: "ks",
  stock: 35,
  moq: 10,
  unitPrice: 500,
  tiers: [],
};
const hiddenItem: SetItem = { ...item, stock: null, unitPrice: null };

const configurator = (
  items: SetItem[],
  viewer: "anonymous" | "pending" | "approved",
) =>
  render(
    <SetConfigurator
      items={items}
      productSlug="povleceni"
      productName="Povlečení"
      turnstileSiteKey={null}
      viewer={viewer}
    />,
  );

describe("ProductCard by viewer", () => {
  it("shows no price and no stock to an anonymous visitor", () => {
    const { container } = render(<ProductCard product={hidden} />);
    expect(container.textContent).not.toMatch(/Kč|Skladem|Vyprodáno/);
    expect(screen.getByRole("link", { name: "přihlášení" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "registraci" })).toBeTruthy();
  });

  it("shows the price and the stock once signed in", () => {
    const { container } = render(<ProductCard product={product} />);
    expect(container.textContent).toMatch(/690/);
    expect(container.textContent).toMatch(/Skladem/);
  });
});

describe("SetConfigurator by viewer", () => {
  it("shows an anonymous visitor the set without price, stock or ordering", () => {
    const { container } = configurator([hiddenItem], "anonymous");
    expect(screen.getByText("Standard")).toBeTruthy();
    expect(screen.getByText(/MOQ: 10 ks/)).toBeTruthy();
    expect(container.textContent).not.toMatch(/Kč|Skladem/);
    expect(screen.queryByLabelText("Přidat Standard")).toBeNull();
    expect(
      screen.queryByRole("button", { name: /Přidat do velkoobchodní/ }),
    ).toBeNull();
    expect(screen.getByRole("link", { name: "přihlášení" })).toBeTruthy();
  });

  it("shows a customer waiting for approval the price and stock, but no ordering", () => {
    const { container } = configurator([item], "pending");
    expect(container.textContent).toMatch(/500/);
    expect(container.textContent).toMatch(/Skladem: 35/);
    expect(screen.queryByLabelText("Přidat Standard")).toBeNull();
    expect(
      screen.queryByRole("button", { name: /Přidat do velkoobchodní/ }),
    ).toBeNull();
    expect(screen.getByText(/čeká na schválení/)).toBeTruthy();
  });

  it("lets an approved customer order", () => {
    configurator([item], "approved");
    fireEvent.click(screen.getByLabelText("Přidat Standard"));
    expect(screen.getAllByRole("status")[0]?.textContent).toBe("10");
    expect(
      screen.getByRole("button", { name: /Přidat do velkoobchodní/ }),
    ).toBeTruthy();
  });
});
