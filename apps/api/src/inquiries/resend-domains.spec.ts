import { listResendDomains } from "./resend-domains";

const respond = (status: number, body: unknown) =>
  jest
    .spyOn(global, "fetch")
    .mockResolvedValue(new Response(JSON.stringify(body), { status }));

describe("listResendDomains", () => {
  afterEach(() => jest.restoreAllMocks());

  it("does not call Resend without a key", async () => {
    const fetchSpy = jest.spyOn(global, "fetch");
    expect(await listResendDomains("")).toEqual({ status: "not_set" });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("returns only verified domains", async () => {
    respond(200, {
      data: [
        { name: "a.cz", status: "verified" },
        { name: "b.cz", status: "pending" },
      ],
    });
    expect(await listResendDomains("re_key")).toEqual({
      status: "ok",
      domains: ["a.cz"],
    });
  });

  it("tells a sending-only key apart from other failures", async () => {
    respond(401, { name: "restricted_api_key" });
    expect(await listResendDomains("re_key")).toEqual({ status: "restricted" });
    respond(403, { name: "invalid_api_key" });
    expect(await listResendDomains("re_key")).toEqual({ status: "error" });
  });
});
