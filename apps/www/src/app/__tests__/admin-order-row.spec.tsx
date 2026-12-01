import { render, screen } from "@testing-library/react";

const resendOrderAction = jest.fn();
jest.mock("../admin/objednavky/actions", () => ({
  resendOrderAction: (...args: unknown[]) => resendOrderAction(...args),
}));

import type { AdminOrder } from "@/lib/admin-api";
import { OrderRow } from "../admin/objednavky/order-row";

const order: AdminOrder = {
  id: "7",
  number: "VO-2026-0007",
  customerId: "1",
  createdAt: "2026-11-29T18:00:00.000Z",
  net: 3700,
  shippingNet: 149,
  vat: 808.29,
  gross: 4657.29,
  vatRate: 21,
  shippingLabel: "PPL Firemní",
  paymentLabel: "Převodem",
  note: "",
  companyName: "Auto Palace Butovice s.r.o.",
  contactName: "Eliška Dvořáková",
  email: "nakup@firma.cz",
  phone: "+420",
  deliveryAddress: "Praha",
  flexibeeStatus: "sent",
  flexibeeId: "9001",
  flexibeeError: null,
};

const render1 = (value: AdminOrder) =>
  render(
    <ul>
      <OrderRow order={value} />
    </ul>,
  );

describe("OrderRow", () => {
  it("shows an order written to Flexibee with its id and no resend", () => {
    const { container } = render1(order);
    expect(screen.getByText("Zapsáno do Flexibee")).toBeTruthy();
    expect(container.textContent).toMatch(/Flexibee ID 9001/);
    expect(screen.queryByRole("button", { name: /Odeslat znovu/ })).toBeNull();
  });

  it("shows why the write failed and offers to send it again", () => {
    render1({
      ...order,
      flexibeeStatus: "failed",
      flexibeeId: null,
      flexibeeError: "neexistuje skladová karta",
    });
    expect(screen.getByText("Nezapsáno do Flexibee")).toBeTruthy();
    expect(screen.getByRole("alert").textContent).toMatch(/skladová karta/);
    expect(
      screen.getByRole("button", { name: "Odeslat znovu do Flexibee" }),
    ).toBeEnabled();
  });
});
