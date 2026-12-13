import { BULK_TIMEOUT_MS, FlexibeeClient } from "./flexibee.client";

describe("FlexibeeClient", () => {
  const config = {
    url: "https://flexibee.example",
    company: "firma",
    user: "u",
    password: "p",
  };

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("reads rows of a filtered path under the bare entity name", async () => {
    const fetchMock = jest.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          winstrom: { "skladova-karta": [{ id: "619" }] },
        }),
        { status: 200 },
      ),
    );

    const rows = await new FlexibeeClient().list(
      "skladova-karta/(sklad=38)",
      { detail: "full" },
      config,
    );

    expect(rows).toEqual([{ id: "619" }]);
    const requested = String(fetchMock.mock.calls[0]?.[0]);
    expect(requested).toContain("/c/firma/skladova-karta/(sklad=38).json");
  });

  it("gives a whole evidence more time than a single read", async () => {
    jest
      .spyOn(globalThis, "fetch")
      .mockImplementation(async () => new Response("{}", { status: 200 }));
    const timeout = jest.spyOn(AbortSignal, "timeout");

    await new FlexibeeClient().list("cenik", { limit: "0" }, config);
    await new FlexibeeClient().list("cenik", { limit: "1" }, config);

    expect(timeout.mock.calls).toEqual([[BULK_TIMEOUT_MS], [5_000]]);
  });

  it("creates a record with PUT and returns the new id", async () => {
    const fetchMock = jest.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          winstrom: { success: "true", results: [{ id: 4711 }] },
        }),
        { status: 201 },
      ),
    );

    const id = await new FlexibeeClient().create(
      "adresar",
      { nazev: "Firma" },
      config,
    );

    expect(id).toBe("4711");
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(String(url)).toBe("https://flexibee.example/c/firma/adresar.json");
    expect(init?.method).toBe("PUT");
    expect(JSON.parse(String(init?.body))).toEqual({
      winstrom: { "@version": "1.0", adresar: [{ nazev: "Firma" }] },
    });
  });

  it("fails when Flexibee does not accept the record", async () => {
    jest
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(
        new Response(
          JSON.stringify({ winstrom: { success: "false", results: [] } }),
          { status: 400 },
        ),
      );

    await expect(
      new FlexibeeClient().create("adresar", { nazev: "Firma" }, config),
    ).rejects.toThrow("Flexibee did not accept the record");
  });
});
