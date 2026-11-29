import { fireEvent, render, screen } from "@testing-library/react";
import { SetConfigurator } from "../_product-templates/set-configurator";

const items = [
  { id: "1", name: "Standard", unit: "ks", stock: 35, moq: 10, unitPrice: 690 },
  {
    id: "2",
    name: "Prodloužená",
    unit: "ks",
    stock: 4,
    moq: 5,
    unitPrice: 745,
  },
  {
    id: "3",
    name: "Předobjednávka",
    unit: "ks",
    stock: 0,
    moq: 3,
    unitPrice: 100,
  },
];

describe("SetConfigurator", () => {
  it("starts at the MOQ and changes by one MOQ without an upper limit", () => {
    render(<SetConfigurator items={items} />);
    const quantity = () => screen.getAllByRole("status")[0];

    expect(quantity()?.textContent).toBe("10");
    fireEvent.click(screen.getByLabelText("Přidat Standard"));
    expect(quantity()?.textContent).toBe("20");
    // More than the stock of 35 can be ordered (pre-orders).
    fireEvent.click(screen.getByLabelText("Přidat Standard"));
    fireEvent.click(screen.getByLabelText("Přidat Standard"));
    fireEvent.click(screen.getByLabelText("Přidat Standard"));
    expect(quantity()?.textContent).toBe("50");
    expect(screen.getByLabelText("Přidat Standard")).toBeEnabled();
    fireEvent.click(screen.getByLabelText("Ubrat Standard"));
    expect(quantity()?.textContent).toBe("40");
  });

  it("never goes below the MOQ", () => {
    render(<SetConfigurator items={items} />);
    expect(screen.getByLabelText("Ubrat Standard")).toBeDisabled();
  });

  it("can order an item with stock below the MOQ or with no stock", () => {
    render(<SetConfigurator items={items} />);
    const quantities = screen.getAllByRole("status");

    expect(quantities[1]?.textContent).toBe("5");
    expect(quantities[2]?.textContent).toBe("3");
    expect(screen.getByLabelText("Přidat Prodloužená")).toBeEnabled();
    fireEvent.click(screen.getByLabelText("Přidat Prodloužená"));
    expect(screen.getAllByRole("status")[1]?.textContent).toBe("10");
    fireEvent.click(screen.getByLabelText("Přidat Předobjednávka"));
    expect(screen.getAllByRole("status")[2]?.textContent).toBe("6");
  });
});
