/**
 * In-memory limit of requests per key (e.g. an IP address) in a time window.
 * It resets when the API restarts, which is enough against simple abuse. The
 * number of remembered keys is bounded, so a flood of different addresses
 * cannot use up the memory.
 */
export class RateLimiter {
  private readonly hits = new Map<string, number[]>();

  constructor(
    private readonly max: number,
    private readonly windowMs: number,
    private readonly maxKeys: number = 10_000,
  ) {}

  /** Records a request. Returns false when the key is over the limit. */
  allow(key: string, now: number = Date.now()): boolean {
    const recent = (this.hits.get(key) ?? []).filter(
      (time) => now - time < this.windowMs,
    );
    if (recent.length >= this.max) {
      this.hits.set(key, recent);
      return false;
    }
    recent.push(now);
    // Re-inserting moves the key to the end, so the oldest keys come first.
    this.hits.delete(key);
    this.hits.set(key, recent);
    this.prune(now);
    return true;
  }

  /** Drops keys with no request in the window, then the oldest keys above the limit. */
  private prune(now: number): void {
    if (this.hits.size <= this.maxKeys) {
      return;
    }
    for (const [key, times] of this.hits) {
      if (times.every((time) => now - time >= this.windowMs)) {
        this.hits.delete(key);
      }
    }
    for (const key of this.hits.keys()) {
      if (this.hits.size <= this.maxKeys) {
        break;
      }
      this.hits.delete(key);
    }
  }
}
