jest.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT ${url}`);
  },
}));
const storeAdminSession = jest.fn();
jest.mock("@/lib/admin-session", () => ({
  clearAdminSession: jest.fn(),
  currentOrigin: async () => "http://localhost:3001",
  isAdminRole: (user: { role?: string }) => user.role === "admin",
  isAllowedAdmin: (email: string) => email === "admin@firma.cz",
  storeAdminSession: (...args: unknown[]) => storeAdminSession(...args),
}));
const signInWithEmail = jest.fn();
jest.mock("@/lib/neon-auth", () => ({
  signInWithEmail: (...args: unknown[]) => signInWithEmail(...args),
}));

const checkCaptcha = jest.fn();
jest.mock("@/lib/captcha", () => ({
  checkCaptcha: (token: string) => checkCaptcha(token),
}));

import { signInAction } from "../admin/login/actions";

const form = (values: Record<string, string>): FormData => {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) {
    data.set(key, value);
  }
  return data;
};
const idle = { status: "idle" } as const;
const credentials = { email: "admin@firma.cz", password: "x" };

beforeEach(() => {
  signInWithEmail.mockReset();
  storeAdminSession.mockReset();
  checkCaptcha.mockReset();
  checkCaptcha.mockResolvedValue("ok");
  delete process.env.ADMIN_CAPTCHA_DISABLED;
});

describe("admin signInAction", () => {
  it("says that the e-mail must be verified first, and stores no session", async () => {
    signInWithEmail.mockResolvedValue({ status: "unverified" });
    const result = await signInAction(idle, form(credentials));
    expect(result.status).toBe("error");
    expect(result.message).toMatch(/není ověřen/);
    expect(result.message).toMatch(/overeni-emailu/);
    expect(storeAdminSession).not.toHaveBeenCalled();
  });

  it("gives one message for a wrong password", async () => {
    signInWithEmail.mockResolvedValue({ status: "invalid" });
    const result = await signInAction(idle, form(credentials));
    expect(result.message).toBe("Neplatné přihlašovací údaje.");
  });

  it("does not let a customer or an address that is not allowed into the admin", async () => {
    signInWithEmail.mockResolvedValue({
      status: "ok",
      cookie: "c=1",
      user: { email: "admin@firma.cz", role: "user" },
    });
    expect((await signInAction(idle, form(credentials))).message).toBe(
      "Neplatné přihlašovací údaje.",
    );
    signInWithEmail.mockResolvedValue({
      status: "ok",
      cookie: "c=1",
      user: { email: "jiny@firma.cz", role: "admin" },
    });
    expect((await signInAction(idle, form(credentials))).message).toBe(
      "Neplatné přihlašovací údaje.",
    );
    expect(storeAdminSession).not.toHaveBeenCalled();
  });

  it.each(["failed", "limited", "unavailable"])(
    "does not ask Neon when the captcha check ends with %s",
    async (outcome) => {
      checkCaptcha.mockResolvedValue(outcome);
      const result = await signInAction(idle, form(credentials));
      expect(result.status).toBe("error");
      expect(signInWithEmail).not.toHaveBeenCalled();
    },
  );

  it("skips the captcha when the emergency switch is on", async () => {
    process.env.ADMIN_CAPTCHA_DISABLED = "true";
    checkCaptcha.mockResolvedValue("unavailable");
    signInWithEmail.mockResolvedValue({ status: "invalid" });
    const result = await signInAction(idle, form(credentials));
    expect(result.message).toBe("Neplatné přihlašovací údaje.");
    expect(checkCaptcha).not.toHaveBeenCalled();
  });

  it("signs an allowed admin in", async () => {
    signInWithEmail.mockResolvedValue({
      status: "ok",
      cookie: "c=1",
      user: { email: "admin@firma.cz", role: "admin" },
    });
    await expect(signInAction(idle, form(credentials))).rejects.toThrow(
      "REDIRECT /admin",
    );
    expect(storeAdminSession).toHaveBeenCalledWith("c=1");
  });
});
