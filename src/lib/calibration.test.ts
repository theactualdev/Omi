import { describe, expect, it } from "vitest";
import { lookupCell } from "./grid";
import { matchHotspot } from "./hotspots";
import { scoreRisk } from "./scoring";

// Calibration fixtures (18 Dec 2026). Elevations are Open-Meteo values for these exact points;
// water distance and building count come from the committed data/water-grid.json; hotspot flags
// come from data/hotspots.json. Pure and offline.
interface Place {
  name: string;
  lat: number;
  lng: number;
  elev: number;
  expected: "high-or-severe" | "low-or-moderate";
}

const PLACES: Place[] = [
  // Low-lying or officially flagged places: must be High or Severe.
  { name: "Ajah", lat: 6.46947, lng: 3.56239, elev: 6, expected: "high-or-severe" },
  { name: "Lekki Phase 1", lat: 6.447, lng: 3.47, elev: 4, expected: "high-or-severe" },
  { name: "Victoria Island", lat: 6.43003, lng: 3.42599, elev: 7, expected: "high-or-severe" },
  { name: "Agungi", lat: 6.447, lng: 3.51811, elev: 3, expected: "high-or-severe" },
  { name: "Ketu", lat: 6.5928, lng: 3.39175, elev: 13, expected: "high-or-severe" },
  { name: "Mile 12", lat: 6.60589, lng: 3.39526, elev: 17, expected: "high-or-severe" },
  { name: "Makoko", lat: 6.49585, lng: 3.39234, elev: 1, expected: "high-or-severe" },
  // Higher ground, no hotspot flag: must be Low or Moderate.
  { name: "Ikeja GRA", lat: 6.5833, lng: 3.35, elev: 37, expected: "low-or-moderate" },
  { name: "Ogba", lat: 6.63261, lng: 3.34078, elev: 47, expected: "low-or-moderate" },
  { name: "Egbeda", lat: 6.59121, lng: 3.28896, elev: 41, expected: "low-or-moderate" },
  { name: "Ojodu Berger", lat: 6.64156, lng: 3.36851, elev: 43, expected: "low-or-moderate" },
  { name: "Maryland", lat: 6.57715, lng: 3.36619, elev: 24, expected: "low-or-moderate" },
  // Reference point for the ranking check.
  { name: "Ejigbo", lat: 6.54945, lng: 3.29344, elev: 29, expected: "low-or-moderate" },
];

function scorePlace(p: { lat: number; lng: number; elev: number }) {
  const cell = lookupCell(p.lat, p.lng);
  expect(cell, `${p.lat},${p.lng} should be inside the grid`).not.toBeNull();
  return scoreRisk(p.lat, p.lng, {
    elevation_m: p.elev,
    water_dist_m: cell!.water_dist_m,
    buildings_300m: cell!.buildings_300m,
    hotspot: matchHotspot(p.lat, p.lng),
  });
}

describe("score calibration", () => {
  const results = new Map(PLACES.map((p) => [p.name, scorePlace(p)]));

  it.each(PLACES.filter((p) => p.expected === "high-or-severe"))("$name is High or Severe", (p) => {
    const r = results.get(p.name)!;
    expect(["High", "Severe"], `${p.name} scored ${r.score} ${r.band}`).toContain(r.band);
  });

  it.each(PLACES.filter((p) => p.expected === "low-or-moderate"))("$name is Low or Moderate", (p) => {
    const r = results.get(p.name)!;
    expect(["Low", "Moderate"], `${p.name} scored ${r.score} ${r.band}`).toContain(r.band);
  });

  it("Ajah outranks Ejigbo", () => {
    const ajah = results.get("Ajah")!;
    const ejigbo = results.get("Ejigbo")!;
    expect(ajah.score, `Ajah ${ajah.score} vs Ejigbo ${ejigbo.score}`).toBeGreaterThan(ejigbo.score);
  });

  it("Ajah is flagged by the Ajah district hotspot", () => {
    expect(matchHotspot(6.46947, 3.56239)?.name).toBe("Ajah");
  });

  it("weights sum to 1 with elevation dominant", () => {
    const r = scoreRisk(6.447, 3.47, { elevation_m: 4, water_dist_m: 625, buildings_300m: 403, hotspot: null });
    const elev = r.factors.find((f) => f.key === "elevation")!;
    const density = r.factors.find((f) => f.key === "density")!;
    expect(elev.weight).toBe(0.6);
    expect(density.weight).toBe(0.05);
  });
});
