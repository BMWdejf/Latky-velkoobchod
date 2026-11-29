import { fireEvent, render, screen } from "@testing-library/react";

jest.mock("../admin/actions", () => ({ saveCheckoutAction: jest.fn() }));

import { CheckoutForm } from "../admin/doprava/checkout-form";

const forms = {
  shipping: [
    { code: "OSOBNE", name: "Osobně" },
    { code: "PPL", name: "PPL" },
    { code: "TEST", name: "Testujem" },
  ],
  payment: [
    { code: "PREVOD", name: "Převod" },
    { code: "TEST01", name: "TEST01" },
  ],
};

const settings = {
  shipping: [
    { code: "PPL", label: "PPL Firemní", description: "Do 48 hod.", price: 149 },
    { code: "STARY", label: "Zrušená", description: "", price: 10 },
  ],
  payment: [{ code: "PREVOD", label: "Převodem", description: "Faktura" }],
  freeShippingFrom: 5000,
};

const payload = (container: HTMLElement) =>
  JSON.parse(
    (container.querySelector('input[name="checkout"]') as HTMLInputElement).value,
  );

describe("CheckoutForm", () => {
  it("lists every Flexibee form and ticks what is already offered", () => {
    render(<CheckoutForm forms={forms} settings={settings} />);
    expect(screen.getByLabelText("Nabízet PPL")).toBeChecked();
    expect(screen.getByLabelText("Nabízet Osobně")).not.toBeChecked();
    expect(screen.getByLabelText("Nabízet Testujem")).not.toBeChecked();
    expect(screen.getByLabelText("Nabízet Převod")).toBeChecked();
    expect(screen.getByLabelText("Název pro zákazníka: PPL")).toHaveValue("PPL Firemní");
  });

  it("keeps a saved choice that Flexibee no longer has, marked, so it can be dropped", () => {
    render(<CheckoutForm forms={forms} settings={settings} />);
    expect(screen.getByText("už není ve Flexibee")).toBeTruthy();
    expect(screen.getByLabelText("Nabízet STARY")).toBeChecked();
  });

  it("sends only the ticked forms with the customer's name, text and price", () => {
    const { container } = render(<CheckoutForm forms={forms} settings={settings} />);
    fireEvent.click(screen.getByLabelText("Nabízet Osobně"));
    fireEvent.click(screen.getByLabelText("Nabízet STARY"));

    expect(payload(container)).toEqual({
      shipping: [
        { code: "OSOBNE", label: "Osobně", description: "", price: 0 },
        { code: "PPL", label: "PPL Firemní", description: "Do 48 hod.", price: 149 },
      ],
      payment: [{ code: "PREVOD", label: "Převodem", description: "Faktura" }],
      freeShippingFrom: 5000,
    });
  });

  it("changes the price and the free delivery limit; an empty limit means never free", () => {
    const { container } = render(<CheckoutForm forms={forms} settings={settings} />);
    fireEvent.change(screen.getByLabelText("Cena bez DPH: PPL"), {
      target: { value: "199" },
    });
    expect(payload(container).shipping[0].price).toBe(199);

    fireEvent.change(screen.getByLabelText(/Doprava zdarma od hodnoty/), {
      target: { value: "" },
    });
    expect(payload(container).freeShippingFrom).toBeNull();
  });

  it("starts with nothing offered when nothing was saved", () => {
    const { container } = render(
      <CheckoutForm
        forms={forms}
        settings={{ shipping: [], payment: [], freeShippingFrom: null }}
      />,
    );
    expect(payload(container)).toEqual({
      shipping: [],
      payment: [],
      freeShippingFrom: null,
    });
  });
});
