import {
  buildApprovalEmail,
  loadApprovalEmailConfig,
  sendApprovalEmail,
} from "./approval-email";

const customer = {
  contactName: "Eliška\nDvořáková",
  companyName: "Firma s.r.o.",
};

describe("approval e-mail", () => {
  afterEach(() => jest.restoreAllMocks());

  it("needs a key and a sender", () => {
    expect(
      loadApprovalEmailConfig({ resendApiKey: "", emailFrom: "a@b.cz" }),
    ).toBeNull();
    expect(
      loadApprovalEmailConfig({ resendApiKey: "k", emailFrom: "a@b.cz" }),
    ).toEqual({
      apiKey: "k",
      from: "a@b.cz",
    });
  });

  it("is plain text, keeps typed names on one line and adds the login link only when known", () => {
    const withLink = buildApprovalEmail(customer, "https://shop.cz/prihlaseni");
    expect(withLink.text).toContain("Eliška Dvořáková");
    expect(withLink.text).toContain("Přihlášení: https://shop.cz/prihlaseni");
    expect(buildApprovalEmail(customer, null).text).not.toContain(
      "Přihlášení:",
    );
  });

  it("sends to the customer through Resend and reports failures", async () => {
    const fetchMock = jest
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response("{}", { status: 200 }))
      .mockResolvedValueOnce(new Response("{}", { status: 422 }));
    const config = { apiKey: "k", from: "Obchod <o@b.cz>" };

    expect(
      await sendApprovalEmail(config, "nakup@firma.cz", customer, null),
    ).toBe(true);
    expect(JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body)).to).toEqual([
      "nakup@firma.cz",
    ]);
    expect(
      await sendApprovalEmail(config, "nakup@firma.cz", customer, null),
    ).toBe(false);
  });
});
