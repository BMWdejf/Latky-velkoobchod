import {
  CatalogWarmup,
  WARMUP_ATTEMPTS,
  WARMUP_RETRY_DELAY_MS,
} from "./catalog-warmup";
import type { ProductsService } from "./products.service";

describe("CatalogWarmup", () => {
  const warmupWith = (list: jest.Mock) =>
    new CatalogWarmup({ list } as unknown as ProductsService);

  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it("loads the catalogue at start without holding the start back", () => {
    const list = jest.fn().mockReturnValue(new Promise(() => undefined));

    expect(warmupWith(list).onApplicationBootstrap()).toBeUndefined();
    expect(list).toHaveBeenCalledTimes(1);
  });

  it("tries again after a failed load and stops once it succeeds", async () => {
    const list = jest
      .fn()
      .mockRejectedValueOnce(new Error("timeout"))
      .mockResolvedValue({});

    const done = warmupWith(list).warmUp();
    await jest.advanceTimersByTimeAsync(WARMUP_RETRY_DELAY_MS);
    await done;

    expect(list).toHaveBeenCalledTimes(2);
  });

  it("gives up quietly when Flexibee stays unreachable", async () => {
    const list = jest.fn().mockRejectedValue(new Error("down"));

    const done = warmupWith(list).warmUp();
    await jest.advanceTimersByTimeAsync(
      WARMUP_ATTEMPTS * WARMUP_RETRY_DELAY_MS,
    );

    await expect(done).resolves.toBeUndefined();
    expect(list).toHaveBeenCalledTimes(WARMUP_ATTEMPTS);
  });
});
