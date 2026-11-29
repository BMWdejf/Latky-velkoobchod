import { render, screen } from "@testing-library/react";

jest.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT ${url}`);
  },
}));
let user: unknown = null;
jest.mock("@/lib/customer-session", () => ({
  getCustomerUser: async () => user,
}));
jest.mock("@/lib/internal-api", () => ({
  apiBaseUrl: () => "http://api.test",
  internalHeaders: async () => ({}),
}));
jest.mock("../_auth/actions", () => ({ signOutCustomerAction: jest.fn() }));

import AccountPage from "../ucet/page";

// The header's cart link is an async server component, which jest cannot render.
jest.mock("../_components/cart-link", () => ({ CartLink: () => null }));

const profile = {
  status: "approved",
  companyName: "Auto Palace Butovice s.r.o.",
  companyAddress: "Bucharova 1186/16, Praha 5",
  ico: "25689401",
  vatId: "CZ25689401",
  contactName: "Eliška Dvořáková",
  position: "",
  email: "nakup@firma.cz",
  phone: "+420777456123",
};

const respond = (body: unknown, ok = true) => {
  global.fetch = jest.fn(async () => ({
    ok,
    json: async () => body,
  })) as unknown as typeof fetch;
};

beforeEach(() => {
  user = { id: "u1", name: "Eliška Dvořáková", email: "nakup@firma.cz" };
});

describe("AccountPage", () => {
  it("sends a signed-out visitor to the sign-in page", async () => {
    user = null;
    await expect(AccountPage()).rejects.toThrow("REDIRECT /prihlaseni");
  });

  it("shows the company, its numbers and the empty order history", async () => {
    respond(profile);
    render(await AccountPage());
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      "Auto Palace Butovice s.r.o.",
    );
    expect(screen.getByText(/IČO: 25689401/)).toBeTruthy();
    expect(screen.getByText(/DIČ: CZ25689401/)).toBeTruthy();
    expect(screen.getByText("Schválený partner")).toBeTruthy();
    expect(screen.getByText(/Zatím nemáte žádné objednávky/)).toBeTruthy();
    expect(screen.queryByText(/čeká na schválení\./)).toBeNull();
    expect(screen.getByRole("button", { name: "Odhlásit se" })).toBeTruthy();
  });

  it("tells a waiting customer that the account is not approved yet", async () => {
    respond({ ...profile, status: "pending" });
    render(await AccountPage());
    expect(screen.getByText("Čeká na schválení")).toBeTruthy();
    expect(screen.getByText(/Váš účet čeká na schválení/)).toBeTruthy();
  });

  it("still shows the account when the profile cannot be loaded", async () => {
    respond({}, false);
    render(await AccountPage());
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      "Eliška Dvořáková",
    );
  });
});
