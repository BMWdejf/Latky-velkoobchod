jest.mock("@/lib/internal-api", () => ({
  apiBaseUrl: () => "http://api.test",
  internalHeaders: async () => ({ "x-admin-token": "t" }),
}));
jest.mock("@/lib/admin-session", () => ({
  currentOrigin: async () => "http://localhost:3001",
}));
const signUpWithEmail = jest.fn();
jest.mock("@/lib/neon-auth", () => ({
  signUpWithEmail: (...args: unknown[]) => signUpWithEmail(...args),
}));

import {
  type RegistrationPayload,
  registerCustomerAction,
} from "../registrace/actions";

const payload: RegistrationPayload = {
  mode: "cz",
  ico: "45274649",
  countryCode: "CZ",
  vatNumber: "",
  manual: null,
  deliveryAddress: "",
  contactName: "Eliška Dvořáková",
  position: "",
  email: "nakup@firma.cz",
  phone: "+420777456123",
  activity: "custom_tailoring",
  annualVolume: "500_2000",
  wantsSamples: true,
  marketingConsent: false,
  businessConsent: true,
  termsConsent: true,
  website: "",
  captchaToken: "",
  password: "Heslo12345!",
};

/** jsdom has no `Response`; the actions only read `ok`, `status` and `json()`. */
const reply = (status: number, body: unknown = {}) => ({
  ok: status < 300,
  status,
  json: async () => body,
});

const fetchMock = jest.fn();

beforeEach(() => {
  fetchMock.mockReset();
  signUpWithEmail.mockReset();
  global.fetch = fetchMock as unknown as typeof fetch;
});

const urls = () =>
  fetchMock.mock.calls.map((call) => `${call[1]?.method ?? "GET"} ${call[0]}`);

describe("registerCustomerAction", () => {
  it("rejects a short password before calling anything", async () => {
    const result = await registerCustomerAction({
      ...payload,
      password: "krátké",
    });
    expect(result.status).toBe("error");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("stores the registration, creates the account and links it", async () => {
    fetchMock
      .mockResolvedValueOnce(reply(201, { id: "7" }))
      .mockResolvedValueOnce(reply(201, { ok: true }));
    signUpWithEmail.mockResolvedValue({ status: "ok", userId: "u1" });

    expect(await registerCustomerAction(payload)).toEqual({ status: "ok" });
    expect(urls()).toEqual([
      "POST http://api.test/customers",
      "POST http://api.test/customers/7/link",
    ]);
    // The password goes to Neon Auth only, never to our API.
    expect(String(fetchMock.mock.calls[0]?.[1]?.body)).not.toContain(
      "Heslo12345",
    );
    expect(signUpWithEmail).toHaveBeenCalledWith(
      {
        name: "Eliška Dvořáková",
        email: "nakup@firma.cz",
        password: "Heslo12345!",
      },
      "http://localhost:3001",
    );
  });

  it("does not create an account for a company that is already registered", async () => {
    fetchMock.mockResolvedValueOnce(reply(409, { code: "exists" }));
    const result = await registerCustomerAction(payload);
    expect(result.status).toBe("error");
    expect(signUpWithEmail).not.toHaveBeenCalled();
  });

  it("drops the stored registration when the account cannot be created", async () => {
    fetchMock
      .mockResolvedValueOnce(reply(201, { id: "7" }))
      .mockResolvedValueOnce(reply(200, { ok: true }));
    signUpWithEmail.mockResolvedValue({ status: "exists" });

    const result = await registerCustomerAction(payload);
    expect(result).toMatchObject({ status: "error" });
    expect(urls()).toEqual([
      "POST http://api.test/customers",
      "DELETE http://api.test/customers/7",
    ]);
  });

  it("answers ok without an account when a robot filled the hidden field", async () => {
    fetchMock.mockResolvedValueOnce(reply(201, { ok: true }));
    expect(
      await registerCustomerAction({ ...payload, website: "spam" }),
    ).toEqual({
      status: "ok",
    });
    expect(signUpWithEmail).not.toHaveBeenCalled();
  });
});
