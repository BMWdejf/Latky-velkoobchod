import {
  buildAuthUrl,
  exchangeCode,
  GA_SCOPE,
  gaCredentials,
  listWebStreams,
  parseAccountSummaries,
  parseWebStreams,
} from "./google-analytics";

describe("gaCredentials", () => {
  it("needs both the client id and the secret", () => {
    expect(gaCredentials({ GOOGLE_OAUTH_CLIENT_ID: "id" })).toBeNull();
    expect(
      gaCredentials({
        GOOGLE_OAUTH_CLIENT_ID: " id ",
        GOOGLE_OAUTH_CLIENT_SECRET: "secret",
      }),
    ).toEqual({ clientId: "id", clientSecret: "secret" });
  });
});

describe("buildAuthUrl", () => {
  it("asks only for read-only access", () => {
    const url = new URL(buildAuthUrl("id", "https://x.cz/cb", "state-1"));
    expect(url.searchParams.get("scope")).toBe(GA_SCOPE);
    expect(GA_SCOPE).toContain("analytics.readonly");
    expect(url.searchParams.get("state")).toBe("state-1");
    expect(url.searchParams.get("redirect_uri")).toBe("https://x.cz/cb");
  });
});

describe("parseAccountSummaries", () => {
  it("reads accounts and their properties", () => {
    expect(
      parseAccountSummaries({
        accountSummaries: [
          {
            account: "accounts/100",
            displayName: "Látky",
            propertySummaries: [
              { property: "properties/200", displayName: "Web" },
              { property: "nonsense" },
            ],
          },
          { account: "x" },
        ],
      }),
    ).toEqual([
      { id: "100", name: "Látky", properties: [{ id: "200", name: "Web" }] },
    ]);
  });

  it("returns an empty list for an unexpected answer", () => {
    expect(parseAccountSummaries(null)).toEqual([]);
    expect(parseAccountSummaries({})).toEqual([]);
  });
});

describe("parseWebStreams", () => {
  it("keeps only web streams with a valid measurement id", () => {
    expect(
      parseWebStreams({
        dataStreams: [
          {
            displayName: "Web",
            webStreamData: {
              measurementId: "G-ABC123",
              defaultUri: "https://x.cz",
            },
          },
          { displayName: "App", androidAppStreamData: {} },
          { webStreamData: { measurementId: "bad" } },
        ],
      }),
    ).toEqual([
      { measurementId: "G-ABC123", name: "Web", url: "https://x.cz" },
    ]);
  });
});

describe("calls to Google", () => {
  const original = global.fetch;
  afterEach(() => {
    global.fetch = original;
  });

  it("returns the token from the code exchange", async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ access_token: "tok", expires_in: 3599 }),
    });
    await expect(
      exchangeCode(
        { clientId: "a", clientSecret: "b" },
        "code",
        "https://x/cb",
      ),
    ).resolves.toEqual({ accessToken: "tok", expiresIn: 3599 });
  });

  it("gives null when Google rejects the code", async () => {
    global.fetch = jest.fn().mockResolvedValue({ ok: false });
    await expect(
      exchangeCode(
        { clientId: "a", clientSecret: "b" },
        "code",
        "https://x/cb",
      ),
    ).resolves.toBeNull();
  });

  it("reports an expired token and explains a 403", async () => {
    global.fetch = jest.fn().mockResolvedValue({ ok: false, status: 401 });
    await expect(listWebStreams("t", "200")).resolves.toEqual({
      status: "expired",
    });
    global.fetch = jest.fn().mockResolvedValue({ ok: false, status: 403 });
    const denied = await listWebStreams("t", "200");
    expect(denied.status).toBe("error");
  });

  it("does not call Google for a malformed property id", async () => {
    global.fetch = jest.fn();
    await expect(listWebStreams("t", "../x")).resolves.toMatchObject({
      status: "error",
    });
    expect(global.fetch).not.toHaveBeenCalled();
  });
});
