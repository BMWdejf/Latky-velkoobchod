// A plain function: the jest config resets the implementation of jest.fn() mocks.
jest.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT ${url}`);
  },
}));
jest.mock("@/lib/admin-session", () => ({
  currentOrigin: async () => "http://localhost:3001",
}));
const storeCustomerSession = jest.fn();
jest.mock("@/lib/customer-session", () => ({
  clearCustomerSession: jest.fn(),
  getCustomerSessionCookie: async () => null,
  storeCustomerSession: (...args: unknown[]) => storeCustomerSession(...args),
}));
const signInWithEmail = jest.fn();
const requestPasswordReset = jest.fn();
const resetPassword = jest.fn();
jest.mock("@/lib/neon-auth", () => ({
  signInWithEmail: (...args: unknown[]) => signInWithEmail(...args),
  requestPasswordReset: (...args: unknown[]) => requestPasswordReset(...args),
  resetPassword: (...args: unknown[]) => resetPassword(...args),
  signOutSession: jest.fn(),
}));

import {
  requestResetAction,
  resetPasswordAction,
  signInCustomerAction,
} from "../_auth/actions";

const form = (values: Record<string, string>): FormData => {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) {
    data.set(key, value);
  }
  return data;
};
const idle = { status: "idle" } as const;

beforeEach(() => jest.clearAllMocks());

describe("signInCustomerAction", () => {
  it("stores the session and opens the account page", async () => {
    signInWithEmail.mockResolvedValue({ status: "ok", cookie: "c=1", user: {} });
    await expect(
      signInCustomerAction(idle, form({ email: "a@firma.cz", password: "x" })),
    ).rejects.toThrow("REDIRECT /ucet");
    expect(storeCustomerSession).toHaveBeenCalledWith("c=1");
  });

  it("gives one message for a wrong password", async () => {
    signInWithEmail.mockResolvedValue({ status: "invalid" });
    const result = await signInCustomerAction(
      idle,
      form({ email: "a@firma.cz", password: "x" }),
    );
    expect(result.status).toBe("error");
    expect(storeCustomerSession).not.toHaveBeenCalled();
  });
});

describe("requestResetAction", () => {
  it("sends the link back to our own reset page and does not reveal the account", async () => {
    requestPasswordReset.mockResolvedValue({ status: "sent" });
    const result = await requestResetAction(idle, form({ email: "a@firma.cz" }));
    expect(result.status).toBe("sent");
    expect(requestPasswordReset).toHaveBeenCalledWith(
      "a@firma.cz",
      "http://localhost:3001/obnova-hesla",
      "http://localhost:3001",
    );
  });

  it("rejects something that is not an e-mail", async () => {
    expect((await requestResetAction(idle, form({ email: "nope" }))).status).toBe("error");
    expect(requestPasswordReset).not.toHaveBeenCalled();
  });
});

describe("resetPasswordAction", () => {
  const values = { token: "t", password: "Heslo12345!", passwordConfirm: "Heslo12345!" };

  it("sets the password and goes to the sign-in page", async () => {
    resetPassword.mockResolvedValue({ status: "ok" });
    await expect(resetPasswordAction(idle, form(values))).rejects.toThrow(
      "REDIRECT /prihlaseni?obnoveno=1",
    );
    expect(resetPassword).toHaveBeenCalledWith("t", "Heslo12345!", "http://localhost:3001");
  });

  it("checks that the passwords match and are long enough before calling Neon", async () => {
    expect((await resetPasswordAction(idle, form({ ...values, passwordConfirm: "jine" }))).status).toBe("error");
    expect((await resetPasswordAction(idle, form({ ...values, password: "krátké", passwordConfirm: "krátké" }))).status).toBe("error");
    expect(resetPassword).not.toHaveBeenCalled();
  });

  it("says when the link is no longer valid", async () => {
    resetPassword.mockResolvedValue({ status: "invalid_token" });
    const result = await resetPasswordAction(idle, form(values));
    expect(result).toMatchObject({ status: "error" });
  });
});
