import { fireEvent, render, screen } from "@testing-library/react";

jest.mock("../_product-templates/inquiry-actions", () => ({
  submitInquiryAction: jest.fn(),
}));

import { SetConfigurator } from "../_product-templates/set-configurator";

jest.mock("../kosik/actions", () => ({
  addToCartAction: jest.fn(),
  setCartQuantityAction: jest.fn(),
  removeFromCartAction: jest.fn(),
}));

const items = [
  {
    id: "1",
    name: "Standard",
    unit: "ks",
    stock: 35,
    moq: 10,
    unitPrice: 500,
    tiers: [
      { from: 11, price: 475 },
      { from: 21, price: 450 },
      { from: 51, price: 400 },
    ],
  },
  {
    id: "2",
    name: "Prodloužená",
    unit: "ks",
    stock: 4,
    moq: 5,
    unitPrice: 745,
    tiers: [],
  },
  {
    id: "3",
    name: "Předobjednávka",
    unit: "ks",
    stock: 0,
    moq: 3,
    unitPrice: 100,
    tiers: [],
  },
];

describe("SetConfigurator", () => {
  it("starts every row at 0", () => {
    render(
      <SetConfigurator
        items={items}
        productSlug="povleceni"
        productName="Povlečení"
        turnstileSiteKey={null}
        viewer="approved"
      />,
    );
    for (const quantity of screen.getAllByRole("status")) {
      expect(quantity.textContent).toBe("0");
    }
    expect(screen.getByLabelText("Ubrat Standard")).toBeDisabled();
  });

  it("jumps to the MOQ from 0, then changes by one MOQ without an upper limit", () => {
    render(
      <SetConfigurator
        items={items}
        productSlug="povleceni"
        productName="Povlečení"
        turnstileSiteKey={null}
        viewer="approved"
      />,
    );
    const quantity = () => screen.getAllByRole("status")[0];

    fireEvent.click(screen.getByLabelText("Přidat Standard"));
    expect(quantity()?.textContent).toBe("10");
    fireEvent.click(screen.getByLabelText("Přidat Standard"));
    expect(quantity()?.textContent).toBe("20");
    // More than the stock of 35 can be ordered (pre-orders).
    fireEvent.click(screen.getByLabelText("Přidat Standard"));
    fireEvent.click(screen.getByLabelText("Přidat Standard"));
    expect(quantity()?.textContent).toBe("40");
    expect(screen.getByLabelText("Přidat Standard")).toBeEnabled();
    fireEvent.click(screen.getByLabelText("Ubrat Standard"));
    expect(quantity()?.textContent).toBe("30");
  });

  it("goes back to 0 from the MOQ", () => {
    render(
      <SetConfigurator
        items={items}
        productSlug="povleceni"
        productName="Povlečení"
        turnstileSiteKey={null}
        viewer="approved"
      />,
    );
    fireEvent.click(screen.getByLabelText("Přidat Standard"));
    fireEvent.click(screen.getByLabelText("Ubrat Standard"));
    expect(screen.getAllByRole("status")[0]?.textContent).toBe("0");
  });

  it("can order an item with stock below the MOQ or with no stock", () => {
    render(
      <SetConfigurator
        items={items}
        productSlug="povleceni"
        productName="Povlečení"
        turnstileSiteKey={null}
        viewer="approved"
      />,
    );
    expect(screen.getByLabelText("Přidat Prodloužená")).toBeEnabled();
    fireEvent.click(screen.getByLabelText("Přidat Prodloužená"));
    expect(screen.getAllByRole("status")[1]?.textContent).toBe("5");
    fireEvent.click(screen.getByLabelText("Přidat Předobjednávka"));
    expect(screen.getAllByRole("status")[2]?.textContent).toBe("3");
  });

  it("lowers the price once a quantity tier is reached", () => {
    render(
      <SetConfigurator
        items={items}
        productSlug="povleceni"
        productName="Povlečení"
        turnstileSiteKey={null}
        viewer="approved"
      />,
    );
    const add = () => screen.getByLabelText("Přidat Standard");

    // 10 ks is below the first tier (from 11 ks): base price.
    fireEvent.click(add());
    expect(screen.queryByText(/−5 %/)).toBeNull();
    // 20 ks reaches the tier from 11 ks: 475 Kč, 5 % less.
    fireEvent.click(add());
    expect(screen.getAllByText(/475/).length).toBeGreaterThan(0);
    expect(screen.getByText(/−5 %/)).toBeTruthy();
    // 30 ks reaches the tier from 21 ks: 450 Kč, 10 % less.
    fireEvent.click(add());
    expect(screen.getByText(/−10 %/)).toBeTruthy();
  });

  it('offers an inquiry: "Poslat dotaz" with stock, "Nezávazně poptat" without', () => {
    const { unmount } = render(
      <SetConfigurator
        items={items}
        productSlug="povleceni"
        productName="Povlečení"
        turnstileSiteKey={null}
        viewer="approved"
      />,
    );
    expect(screen.getByRole("button", { name: "Poslat dotaz" })).toBeTruthy();
    unmount();

    const outOfStock = items.map((item) => ({ ...item, stock: 0 }));
    render(
      <SetConfigurator
        items={outOfStock}
        productSlug="povleceni"
        productName="Povlečení"
        turnstileSiteKey={null}
        viewer="approved"
      />,
    );
    expect(
      screen.getByRole("button", { name: "Nezávazně poptat" }),
    ).toBeTruthy();
  });
});
