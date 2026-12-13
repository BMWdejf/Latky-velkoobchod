import { type CachePolicy, CatalogCache } from "./catalog-cache";

const policy: CachePolicy = {
  ttlMs: 1_000,
  staleWhileRevalidateMs: 5_000,
  staleIfErrorMs: 60_000,
};

describe("CatalogCache", () => {
  let cache: CatalogCache;
  let value: string;
  let down: boolean;
  let loads: number;

  // A plain function: the jest config resets the implementation of jest.fn() mocks.
  const load = async () => {
    loads += 1;
    if (down) {
      throw new Error("Flexibee down");
    }
    return value;
  };
  const read = (options?: { fresh?: boolean }) =>
    cache.get("key", policy, load, options);

  beforeEach(() => {
    jest.useFakeTimers();
    cache = new CatalogCache();
    value = "first";
    down = false;
    loads = 0;
  });

  afterEach(() => jest.useRealTimers());

  it("shares one load between concurrent reads", async () => {
    await expect(Promise.all([read(), read(), read()])).resolves.toEqual([
      "first",
      "first",
      "first",
    ]);
    expect(loads).toBe(1);
  });

  it("serves the old value at once and reloads it in the background", async () => {
    await read();
    value = "second";
    jest.advanceTimersByTime(2_000);

    await expect(read()).resolves.toBe("first");
    await expect(read()).resolves.toBe("second");
    expect(loads).toBe(2);
  });

  it("waits for new data when the old value is too old to show", async () => {
    await read();
    value = "second";
    jest.advanceTimersByTime(10_000);

    await expect(read()).resolves.toBe("second");
  });

  it("keeps the old value while the source is down, without hammering it", async () => {
    await read();
    down = true;
    jest.advanceTimersByTime(10_000);

    await expect(read()).resolves.toBe("first");
    await expect(read()).resolves.toBe("first");
    expect(loads).toBe(2);
  });

  it("gives up on a value older than the limit", async () => {
    await read();
    down = true;
    jest.advanceTimersByTime(61_000);

    await expect(read()).rejects.toThrow("Flexibee down");
  });

  it("never gives old data to a fresh read", async () => {
    await read();
    down = true;
    jest.advanceTimersByTime(2_000);

    await expect(read({ fresh: true })).rejects.toThrow("Flexibee down");
  });

  it("reloads after invalidate, and keeps the old value if that fails", async () => {
    await read();
    value = "second";
    cache.invalidate();
    await expect(read()).resolves.toBe("second");

    down = true;
    cache.invalidate();
    await expect(read()).resolves.toBe("second");
  });

  it("does not store what was requested before invalidate", async () => {
    const early = read();
    cache.invalidate();
    value = "second";
    await early;

    await expect(read()).resolves.toBe("second");
  });
});
