import { fireEvent, render, screen, waitFor } from "@testing-library/react";

jest.mock("../_product-templates/inquiry-actions", () => ({
  submitInquiryAction: jest.fn(),
}));
const addToCartAction = jest.fn();
jest.mock("../kosik/actions", () => ({
  addToCartAction: (...args: unknown[]) => addToCartAction(...args),
}));

import { SetConfigurator } from "../_product-templates/set-configurator";

const items = [
  {
    id: "1",
    name: "Standard",
    unit: "ks",
    stock: 35,
    moq: 10,
    unitPrice: 500,
    tiers: [],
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
];

const open = () =>
  render(
    <SetConfigurator
      items={items}
      productSlug="povleceni"
      productName="Povlečení"
      turnstileSiteKey={null}
      viewer="approved"
    />,
  );

describe("SetConfigurator add to cart", () => {
  beforeEach(() => addToCartAction.mockReset());

  it("is disabled until something is chosen", () => {
    open();
    expect(
      screen.getByRole("button", {
        name: /Přidat do velkoobchodní objednávky/,
      }),
    ).toBeDisabled();
  });

  it("sends only the rows with a quantity, with the MOQ as the step", async () => {
    addToCartAction.mockResolvedValue({ status: "ok" });
    open();
    fireEvent.click(screen.getByLabelText("Přidat Standard"));
    fireEvent.click(screen.getByLabelText("Přidat Standard"));
    fireEvent.click(
      screen.getByRole("button", {
        name: /Přidat do velkoobchodní objednávky/,
      }),
    );

    await waitFor(() => expect(addToCartAction).toHaveBeenCalled());
    expect(addToCartAction).toHaveBeenCalledWith([
      { productId: "1", quantity: 20, step: 10 },
    ]);
    expect(await screen.findByText(/Přidáno do košíku/)).toBeTruthy();
    expect(screen.getByRole("link", { name: "Zobrazit košík" })).toBeTruthy();
    // The rows are emptied after the products went to the cart.
    expect(screen.getAllByRole("status")[0]?.textContent).toBe("0");
  });

  it("keeps the choice and shows the reason when the cart refuses", async () => {
    addToCartAction.mockResolvedValue({
      status: "error",
      message: "Tento produkt už není v nabídce.",
    });
    open();
    fireEvent.click(screen.getByLabelText("Přidat Standard"));
    fireEvent.click(
      screen.getByRole("button", {
        name: /Přidat do velkoobchodní objednávky/,
      }),
    );

    expect(
      await screen.findByText("Tento produkt už není v nabídce."),
    ).toBeTruthy();
    expect(screen.getAllByRole("status")[0]?.textContent).toBe("10");
  });
});
