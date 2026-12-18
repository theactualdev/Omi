import { describe, expect, it } from "vitest";
import { clientKey, ExplanationCache, explanationKey, RateLimiter } from "./cache";
import type { Explanation } from "./types";

const exp = (summary: string): Explanation => ({
  summary,
  actions: ["a", "b", "c"],
  language: "en",
  source: "model",
  model: "m",
});

describe("ExplanationCache", () => {
  it("rounds coordinates so nearby pins share an entry", () => {
    expect(explanationKey(6.44781, 3.47232, "en")).toBe(explanationKey(6.44784, 3.47229, "en"));
    expect(explanationKey(6.4478, 3.4723, "en")).not.toBe(explanationKey(6.4478, 3.4723, "pcm"));
  });

  it("returns a cached explanation only when the score matches", () => {
    const cache = new ExplanationCache();
    cache.set(6.4478, 3.4723, "en", 80, exp("cached"));
    expect(cache.get(6.4478, 3.4723, "en", 80)?.summary).toBe("cached");
    expect(cache.get(6.4478, 3.4723, "en", 79)).toBeNull();
    expect(cache.get(6.4478, 3.4723, "pcm", 80)).toBeNull();
  });

  it("expires entries after the TTL", () => {
    let now = 1000;
    const cache = new ExplanationCache(10, 500, () => now);
    cache.set(6.4478, 3.4723, "en", 80, exp("old"));
    now += 501;
    expect(cache.get(6.4478, 3.4723, "en", 80)).toBeNull();
  });

  it("evicts old entries beyond maxEntries", () => {
    const cache = new ExplanationCache(2);
    cache.set(6.1, 3.1, "en", 1, exp("a"));
    cache.set(6.2, 3.2, "en", 1, exp("b"));
    cache.set(6.3, 3.3, "en", 1, exp("c"));
    expect(cache.size).toBe(2);
    expect(cache.get(6.1, 3.1, "en", 1)).toBeNull();
    expect(cache.get(6.3, 3.3, "en", 1)?.summary).toBe("c");
  });
});

describe("RateLimiter", () => {
  it("allows up to the limit per window and then denies with retryAfter", () => {
    const rl = new RateLimiter(3, 60_000);
    expect(rl.check("ip1", 0).allowed).toBe(true);
    expect(rl.check("ip1", 1000).allowed).toBe(true);
    expect(rl.check("ip1", 2000).allowed).toBe(true);
    const denied = rl.check("ip1", 3000);
    expect(denied.allowed).toBe(false);
    expect(denied.retryAfterSec).toBeGreaterThan(0);
    // another client is unaffected
    expect(rl.check("ip2", 3000).allowed).toBe(true);
  });

  it("allows again after the window slides past the oldest hit", () => {
    const rl = new RateLimiter(2, 1000);
    expect(rl.check("ip", 0).allowed).toBe(true);
    expect(rl.check("ip", 500).allowed).toBe(true);
    expect(rl.check("ip", 900).allowed).toBe(false);
    expect(rl.check("ip", 1001).allowed).toBe(true);
  });
});

describe("clientKey", () => {
  it("uses the first x-forwarded-for address, then x-real-ip", () => {
    expect(clientKey(new Headers({ "x-forwarded-for": "1.2.3.4, 5.6.7.8" }))).toBe("1.2.3.4");
    expect(clientKey(new Headers({ "x-real-ip": "9.9.9.9" }))).toBe("9.9.9.9");
    expect(clientKey(new Headers())).toBe("local");
  });
});
