import { describe, expect, it } from "vitest";
import { parseLatLng } from "./params";

const p = (q: string) => parseLatLng(new URLSearchParams(q));

describe("parseLatLng", () => {
  it("parses valid coordinates", () => {
    expect(p("lat=6.4478&lng=3.4723")).toEqual({ ok: true, lat: 6.4478, lng: 3.4723 });
  });

  it("returns a clear error when lat or lng is missing", () => {
    for (const q of ["", "lat=6.4478", "lng=3.4723", "lat=&lng=3.4723", "lat=6.4478&lng="]) {
      const r = p(q);
      expect(r.ok, q).toBe(false);
      if (!r.ok) {
        expect(r.status).toBe(400);
        expect(r.error).toMatch(/Missing coordinates/);
        expect(r.error).toMatch(/lat and lng/);
      }
    }
  });

  it("returns a clear error when coordinates are not numbers", () => {
    const r = p("lat=abc&lng=3.4723");
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.status).toBe(400);
      expect(r.error).toMatch(/Invalid coordinates/);
    }
  });

  it("rejects out-of-range coordinates", () => {
    expect(p("lat=200&lng=3.4723").ok).toBe(false);
    expect(p("lat=6.4&lng=400").ok).toBe(false);
  });
});
