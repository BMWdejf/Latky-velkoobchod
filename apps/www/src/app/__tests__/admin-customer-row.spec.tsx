import { render, screen } from "@testing-library/react";
import type { AdminCustomer } from "@/lib/admin-api";

jest.mock("../admin/zakaznici/actions", () => ({
  decideCustomerAction: jest.fn(),
}));

import { CustomerRow } from "../admin/zakaznici/customer-row";

const customer: AdminCustomer = {
  id: "1",
  createdAt: "2026-11-29T18:25:29Z",
  status: "pending",
  verification: "verified",
  companyName: "Auto Palace Butovice s.r.o.",
  companyAddress: "Bucharova 1186/16, Praha 5",
  ico: "25689401",
  vatId: "CZ25689401",
  countryCode: "CZ",
  deliveryAddress: "",
  contactName: "Eliška Dvořáková",
  position: "",
  email: "nakup@firma.cz",
  phone: "+420777456123",
  activity: "custom_tailoring",
  annualVolume: "500_2000",
  wantsSamples: true,
  flexibeeId: "13494",
  flexibeeMatch: "email_claimed",
  hasAccount: true,
  account: { email: "nakup@firma.cz", emailVerified: false },
  autoLinkSafe: false,
  approvedAt: null,
};

describe("CustomerRow", () => {
  it("offers both decisions for a waiting registration and shows the Flexibee id", () => {
    render(
      <ul>
        <CustomerRow customer={customer} />
      </ul>,
    );
    expect(
      screen.getByRole("button", {
        name: /Potvrdit propojení s Flexibee ID 13494/,
      }),
    ).toBeEnabled();
    expect(screen.getByRole("button", { name: "Zamítnout" })).toBeTruthy();
    expect(screen.getByText(/Flexibee ID: 13494/)).toBeTruthy();
    expect(screen.getByText(/nápovědu/)).toBeTruthy();
  });

  it("shows the portal account and whether its e-mail is verified", () => {
    const { rerender } = render(
      <ul>
        <CustomerRow customer={customer} />
      </ul>,
    );
    expect(screen.getByText(/Účet v portálu: vytvořen/)).toBeTruthy();
    expect(screen.getByText(/e-mail neověřen/)).toBeTruthy();

    rerender(
      <ul>
        <CustomerRow
          customer={{
            ...customer,
            account: { email: "nakup@firma.cz", emailVerified: true },
          }}
        />
      </ul>,
    );
    expect(screen.getByText(/e-mail ověřen\)/)).toBeTruthy();

    rerender(
      <ul>
        <CustomerRow
          customer={{ ...customer, hasAccount: false, account: null }}
        />
      </ul>,
    );
    expect(screen.getByText(/Účet v portálu: chybí/)).toBeTruthy();
  });

  it("warns when the company and the e-mail do not belong together", () => {
    render(
      <ul>
        <CustomerRow customer={{ ...customer, flexibeeMatch: "review" }} />
      </ul>,
    );
    expect(screen.getByText(/Zkontrolujte ručně/)).toBeTruthy();
  });

  it("approves in one click only when the link is safe", () => {
    render(
      <ul>
        <CustomerRow customer={{ ...customer, autoLinkSafe: true }} />
      </ul>,
    );
    expect(
      screen.getByRole("button", { name: "Schválit a propojit s Flexibee" }),
    ).toBeEnabled();
    expect(
      screen.queryByRole("button", { name: /Potvrdit propojení/ }),
    ).toBeNull();
  });

  it("offers a new Flexibee record next to the confirmation", () => {
    render(
      <ul>
        <CustomerRow customer={customer} />
      </ul>,
    );
    expect(
      screen.getByRole("button", { name: "Schválit a založit nový záznam" }),
    ).toBeEnabled();
  });

  it("cannot approve a customer without an account", () => {
    render(
      <ul>
        <CustomerRow customer={{ ...customer, hasAccount: false }} />
      </ul>,
    );
    expect(
      screen.getByRole("button", { name: /Potvrdit propojení/ }),
    ).toBeDisabled();
  });

  it("has no buttons once decided", () => {
    render(
      <ul>
        <CustomerRow customer={{ ...customer, status: "approved" }} />
      </ul>,
    );
    expect(
      screen.queryByRole("button", { name: /Schválit|Potvrdit/ }),
    ).toBeNull();
    expect(screen.getByText("Schváleno")).toBeTruthy();
  });
});
