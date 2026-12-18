import { describe, expect, it } from "vitest";
import { isOnWater, onWaterMessage, waterAt } from "./water";

describe("on-water detection", () => {
  it("detects a pin in Lagos Lagoon", () => {
    const w = waterAt(6.5, 3.45);
    expect(w).not.toBeNull();
    expect(w?.name).toBe("Lagos Lagoon");
    expect(isOnWater(6.5, 3.45)).toBe(true);
  });

  it("does not flag land points (demo addresses and hotspots)", () => {
    const land: [string, number, number][] = [
      ["Admiralty Way, Lekki", 6.4478, 3.4723],
      ["Ikeja GRA", 6.5833, 3.35],
      ["Ajegunle (Apapa side)", 6.45, 3.333],
      ["Victoria Island", 6.4300279, 3.4259904],
      ["Lekki Phase 1 centre", 6.447, 3.47],
      ["Ketu", 6.5928001, 3.3917483],
    ];
    for (const [name, lat, lng] of land) {
      expect(isOnWater(lat, lng), name).toBe(false);
    }
  });

  it("builds a clear message naming the water body", () => {
    expect(onWaterMessage({ name: "Lagos Lagoon" })).toMatch(/Lagos Lagoon/);
    expect(onWaterMessage({ name: "Lagos Lagoon" })).toMatch(/point on land/i);
    expect(onWaterMessage({ name: null })).toMatch(/on water/);
  });
});
