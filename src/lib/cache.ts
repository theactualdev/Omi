import type { Explanation } from "./types";

/** Round a coordinate to ~110 m so nearby pins share a cache entry. */
export function roundCoord(n: number): string {
  return n.toFixed(3);
}

export function explanationKey(lat: number, lng: number, lang: string): string {
  return `${roundCoord(lat)},${roundCoord(lng)}:${lang}`;
}

interface CacheEntry {
  score: number;
  explanation: Explanation;
  at: number;
}

/**
 * Small in-memory cache of AI explanations keyed by rounded location + language.
 * The cached explanation is only reused when the deterministic score is unchanged,
 * so a cache hit can never show text for a different score.
 */
export class ExplanationCache {
  private map = new Map<string, CacheEntry>();

  constructor(
    private maxEntries = 500,
    private ttlMs = 24 * 60 * 60 * 1000,
    private now: () => number = Date.now,
  ) {}

  get(lat: number, lng: number, lang: string, score: number): Explanation | null {
    const key = explanationKey(lat, lng, lang);
    const hit = this.map.get(key);
    if (!hit) return null;
    if (this.now() - hit.at > this.ttlMs || hit.score !== score) {
      this.map.delete(key);
      return null;
    }
    return hit.explanation;
  }

  set(lat: number, lng: number, lang: string, score: number, explanation: Explanation): void {
    const key = explanationKey(lat, lng, lang);
    if (this.map.size >= this.maxEntries && !this.map.has(key)) {
      const oldest = this.map.keys().next().value;
      if (oldest !== undefined) this.map.delete(oldest);
    }
    this.map.delete(key); // re-insert so the Map order stays roughly LRU
    this.map.set(key, { score, explanation, at: this.now() });
  }

  get size(): number {
    return this.map.size;
  }

  clear(): void {
    this.map.clear();
  }
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSec: number;
}

/** Sliding-window rate limiter keyed by client id (IP). */
export class RateLimiter {
  private hits = new Map<string, number[]>();

  constructor(
    private limit: number,
    private windowMs: number,
    private maxKeys = 10_000,
  ) {}

  check(key: string, now: number = Date.now()): RateLimitResult {
    const cutoff = now - this.windowMs;
    let arr = this.hits.get(key);
    if (!arr) {
      if (this.hits.size >= this.maxKeys) this.hits.clear();
      arr = [];
      this.hits.set(key, arr);
    }
    while (arr.length > 0 && arr[0] <= cutoff) arr.shift();
    if (arr.length >= this.limit) {
      const retryAfterMs = arr[0] + this.windowMs - now;
      return { allowed: false, remaining: 0, retryAfterSec: Math.max(1, Math.ceil(retryAfterMs / 1000)) };
    }
    arr.push(now);
    return { allowed: true, remaining: this.limit - arr.length, retryAfterSec: 0 };
  }
}

/** Best-effort client IP from proxy headers (Vercel sets x-forwarded-for). */
export function clientKey(headers: Headers): string {
  const xff = headers.get("x-forwarded-for");
  if (xff) {
    const first = xff.split(",")[0]?.trim();
    if (first) return first;
  }
  return headers.get("x-real-ip")?.trim() || "local";
}
