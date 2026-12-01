import { fireEvent, render, screen } from "@testing-library/react";

const verifyCompanyAction = jest.fn();
jest.mock("../registrace/actions", () => ({
  verifyCompanyAction: (...args: unknown[]) => verifyCompanyAction(...args),
  registerCustomerAction: jest.fn(),
}));

import { RegistrationForm } from "../registrace/registration-form";

const company = {
  name: "Auto Palace Butovice s.r.o.",
  address: "Bucharova 1186/16, Praha 5",
  ico: "25689401",
  vatId: "CZ25689401",
};

const checkIco = async () => {
  render(<RegistrationForm siteKey={null} />);
  fireEvent.change(screen.getByPlaceholderText("12345678"), {
    target: { value: "25689401" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Ověřit v ARES" }));
  await screen.findByRole("status");
};

describe("RegistrationForm", () => {
  beforeEach(() => verifyCompanyAction.mockReset());

  it("hides the rest of the form and offers sign-in for a known company", async () => {
    verifyCompanyAction.mockResolvedValue({
      status: "ok",
      company,
      registered: true,
      inFlexibee: true,
    });
    await checkIco();

    expect(screen.getByRole("link", { name: "Přihlásit se" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Zapomenuté heslo" })).toBeTruthy();
    expect(screen.queryByLabelText(/Jméno a příjmení/)).toBeNull();
    expect(
      screen.queryByRole("button", { name: /Dokončit registraci/ }),
    ).toBeNull();
  });

  it("keeps the form for a company known to Flexibee and says it will be linked", async () => {
    verifyCompanyAction.mockResolvedValue({
      status: "ok",
      company,
      registered: false,
      inFlexibee: true,
    });
    await checkIco();

    expect(screen.getByText(/propojí s vaší firmou/)).toBeTruthy();
    expect(screen.getByRole("link", { name: "Přihlásit se" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Zapomenuté heslo" })).toBeTruthy();
    expect(screen.getByLabelText(/Jméno a příjmení/)).toBeTruthy();
  });

  it("shows the rest of the form for a new company", async () => {
    verifyCompanyAction.mockResolvedValue({
      status: "ok",
      company,
      registered: false,
      inFlexibee: false,
    });
    await checkIco();

    expect(screen.queryByRole("link", { name: "Přihlásit se" })).toBeNull();
    expect(screen.getByLabelText(/Jméno a příjmení/)).toBeTruthy();
    expect(
      screen.getByRole("button", { name: /Dokončit registraci/ }),
    ).toBeTruthy();
  });
});
