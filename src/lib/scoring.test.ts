import { describe, expect, it } from "vitest";
import { config, scoreRisk, waterScore, type RawFactors } from "./scoring";
import { hotspots, matchHotspot } from "./hotspots";
import { inCoverage, inLagos } from "./geo";
import { uiText } from "./i18n";
import { templateExplanation } from "./explain";
import { rainContext } from "./evaluate";
import type { HotspotMatch } from "./types";

const hs = (name: string, status: "prone" | "flooded"): HotspotMatch => ({
  name,
  status,
  authority: "fixture",
  sources: ["S1"],
  distance_m: 100,
  radius_m: 700,
});

interface Fixture {
  name: string;
  lat: number;
  lng: number;
  raw: RawFactors;
  expectBand?: string;
}

// 10 fixture locations. Factor inputs are the values the grid/elevation layer supplies
// (elevation from Open-Meteo, water/density from the precomputed grid, hotspot from hotspots.json).
const fixtures: Fixture[] = [
  {
    name: "Lekki Phase 1",
    lat: 6.4335621,
    lng: 3.4491265,
    raw: { elevation_m: 5, water_dist_m: 350, buildings_300m: 260, hotspot: hs("Lekki Phase 1", "flooded") },
  },
  {
    name: "Ikeja GRA",
    lat: 6.5833,
    lng: 3.35,
    raw: { elevation_m: 37, water_dist_m: 2001, buildings_300m: 40, hotspot: null },
    expectBand: "Low",
  },
  {
    name: "Ajegunle (Apapa side)",
    lat: 6.45,
    lng: 3.333,
    raw: { elevation_m: 3, water_dist_m: 180, buildings_300m: 220, hotspot: null },
  },
  {
    name: "Victoria Island",
    lat: 6.4300279,
    lng: 3.4259904,
    raw: { elevation_m: 4, water_dist_m: 400, buildings_300m: 280, hotspot: hs("Victoria Island", "flooded") },
  },
  {
    name: "Gbagada",
    lat: 6.558073,
    lng: 3.3836208,
    raw: { elevation_m: 12, water_dist_m: 700, buildings_300m: 200, hotspot: hs("Gbagada", "flooded") },
  },
  {
    name: "Agege",
    lat: 6.6252516,
    lng: 3.3112096,
    raw: { elevation_m: 30, water_dist_m: 1600, buildings_300m: 150, hotspot: hs("Agege", "flooded") },
  },
  {
    name: "Ketu",
    lat: 6.5928001,
    lng: 3.3917483,
    raw: { elevation_m: 20, water_dist_m: 1100, buildings_300m: 150, hotspot: hs("Ketu", "prone") },
  },
  {
    name: "Majidun (Ikorodu)",
    lat: 6.6150503,
    lng: 3.467433,
    raw: { elevation_m: 10, water_dist_m: 300, buildings_300m: 100, hotspot: hs("Majidun", "prone") },
  },
  {
    name: "Allen Avenue, Ikeja",
    lat: 6.6014325,
    lng: 3.3520642,
    raw: { elevation_m: 36, water_dist_m: 2001, buildings_300m: 140, hotspot: hs("Allen Avenue, Ikeja", "prone") },
  },
  {
    name: "Outer Lagos (no grid cell)",
    lat: 6.70,
    lng: 2.75,
    raw: { elevation_m: 8, water_dist_m: null, buildings_300m: null, hotspot: null },
  },
];

describe("weights config", () => {
  it("weights sum to 1", () => {
    const sum = Object.values(config.weights).reduce((a, b) => a + b, 0);
    expect(sum).toBeCloseTo(1, 6);
  });

  it("bands cover 0-100 without gaps", () => {
    expect(config.bands[0].max).toBeGreaterThan(0);
    expect(config.bands[config.bands.length - 1].max).toBe(100);
  });
});

describe("water factor", () => {
  it("decays quadratically from 100 at 0 m to 0 at 2 km", () => {
    expect(waterScore(0)).toBe(100);
    expect(waterScore(1000)).toBeCloseTo(25, 5);
    expect(waterScore(2000)).toBe(0);
    expect(waterScore(2500)).toBe(0);
  });
});

describe("scoreRisk fixtures", () => {
  it("scores all 10 fixtures in 0-100 with a valid band", () => {
    for (const f of fixtures) {
      const r = scoreRisk(f.lat, f.lng, f.raw);
      expect(r.score, f.name).toBeGreaterThanOrEqual(0);
      expect(r.score, f.name).toBeLessThanOrEqual(100);
      expect(["Low", "Moderate", "High", "Severe"], f.name).toContain(r.band);
      if (f.expectBand) expect(r.band, f.name).toBe(f.expectBand);
    }
  });

  it("Lekki Phase 1 outranks Ikeja GRA", () => {
    const lekki = scoreRisk(fixtures[0].lat, fixtures[0].lng, fixtures[0].raw);
    const ikeja = scoreRisk(fixtures[1].lat, fixtures[1].lng, fixtures[1].raw);
    expect(lekki.score).toBeGreaterThan(ikeja.score);
    expect(lekki.band).not.toBe("Low");
  });

  it("is deterministic", () => {
    const a = scoreRisk(fixtures[0].lat, fixtures[0].lng, fixtures[0].raw);
    const b = scoreRisk(fixtures[0].lat, fixtures[0].lng, fixtures[0].raw);
    expect(a).toEqual(b);
  });

  it("contribution sum equals the final score for complete data (within rounding)", () => {
    for (const f of fixtures.filter((x) => x.raw.elevation_m !== null && x.raw.water_dist_m !== null && x.raw.buildings_300m !== null)) {
      const r = scoreRisk(f.lat, f.lng, f.raw);
      const sum = r.factors.reduce((s, x) => s + x.contribution, 0);
      expect(Math.round(sum), f.name).toBe(r.score);
      expect(r.partial, f.name).toBe(false);
    }
  });

  it("rescales over known factors when density is unknown (partial data)", () => {
    const full = scoreRisk(6.4478, 3.4723, { elevation_m: 5, water_dist_m: 625, buildings_300m: 403, hotspot: null });
    const partial = scoreRisk(6.4478, 3.4723, { elevation_m: 5, water_dist_m: 625, buildings_300m: -1, hotspot: null });
    expect(full.partial).toBe(false);
    expect(partial.partial).toBe(true);
    expect(partial.missing_factors).toEqual(["density"]);
    // Known weights are elevation .60 + water .20 + hotspot .15 = .95 (density .05 excluded):
    // (88.2*.60 + 47.3*.20 + 0*.15) / .95 = 65.7 -> 66, not 62 as if density scored zero.
    expect(partial.score).toBe(66);
    expect(partial.notes.join(" ")).toMatch(/Partial data/);
  });

  it("clamps extreme values instead of exceeding 0-100", () => {
    const r = scoreRisk(6.45, 3.4, {
      elevation_m: -5,
      water_dist_m: 0,
      buildings_300m: 99999,
      hotspot: hs("X", "flooded"),
    });
    expect(r.score).toBe(100);
    expect(r.band).toBe("Severe");
  });

  it("notes missing inputs rather than silently scoring them", () => {
    const r = scoreRisk(6.7, 2.75, fixtures[9].raw);
    expect(r.notes.join(" ")).toMatch(/Distance to water/);
    expect(r.notes.join(" ")).toMatch(/Building density/);
  });
});

describe("coverage area (metropolitan Lagos)", () => {
  it("accepts the demo points", () => {
    expect(inCoverage(6.4478, 3.4723)).toBe(true);
    expect(inCoverage(6.5833, 3.35)).toBe(true);
    expect(inCoverage(6.45, 3.333)).toBe(true);
  });

  it("rejects Badagry and Epe (outside the grid)", () => {
    expect(inCoverage(6.42, 2.89)).toBe(false);
    expect(inCoverage(6.58, 3.98)).toBe(false);
  });
});

describe("hotspot matching (real data/hotspots.json)", () => {
  it("flags Lekki Phase 1 (centre and Admiralty Way)", () => {
    expect(matchHotspot(6.447, 3.47)?.name).toBe("Lekki Phase 1");
    expect(matchHotspot(6.4478, 3.4723)?.name).toBe("Lekki Phase 1");
  });

  it("does NOT flag Ikeja GRA", () => {
    expect(matchHotspot(6.5833, 3.35)).toBeNull();
  });

  it("does NOT flag Ajegunle on the Apapa side (correction 8: no source names it)", () => {
    expect(matchHotspot(6.45, 3.333)).toBeNull();
  });

  it("flags Ajegunle on Ikorodu Road (Kosofe), which officials did name", () => {
    const m = matchHotspot(6.6046434, 3.4302311);
    expect(m?.name).toBe("Ajegunle (Ikorodu Road, Kosofe)");
  });

  it("every hotspot entry has coordinates inside Lagos and a positive radius", () => {
    expect(hotspots.length).toBeGreaterThanOrEqual(40);
    for (const h of hotspots) {
      expect(inLagos(h.lat, h.lng), h.name).toBe(true);
      expect(h.radius_m, h.name).toBeGreaterThan(0);
      expect(["prone", "flooded"], h.name).toContain(h.status);
    }
  });
});

describe("template explanation", () => {
  it("produces 3 sentences and 3 actions in English and Pidgin", () => {
    const r = scoreRisk(fixtures[0].lat, fixtures[0].lng, fixtures[0].raw);
    for (const lang of ["en", "pcm"] as const) {
      const e = templateExplanation(r, lang);
      expect(e.summary.split(/(?<=[.!?])\s+/).filter(Boolean).length).toBe(3);
      expect(e.actions).toHaveLength(3);
      expect(e.source).toBe("template");
    }
  });
});

describe("Pidgin UI text", () => {
  it("translates section headings and factor labels", () => {
    const t = uiText("pcm");
    expect(t.whyThisScore).toMatch(/Why e get dis score/);
    expect(t.beforeTheRains).toMatch(/Before rain start/);
    expect(t.next7Days).toMatch(/next 7 days/);
    expect(t.factorLabel.elevation).toMatch(/ground/);
    expect(t.partialData).not.toBe(uiText("en").partialData);
  });
});

describe("rainContext", () => {
  it("gives a dry-week sentence under 1 mm", () => {
    const r = rainContext([
      { date: "2026-12-18", precipMm: 0, prob: 5 },
      { date: "2026-12-19", precipMm: 0.2, prob: 10 },
    ]);
    expect(r?.line).toMatch(/dry/i);
    expect(r?.line).toMatch(/Around this area/);
  });

  it("gives the Pidgin rain line when lang is pcm", () => {
    const dry = rainContext(
      [
        { date: "2026-12-18", precipMm: 0, prob: 5 },
        { date: "2026-12-19", precipMm: 0.2, prob: 10 },
      ],
      "pcm",
    );
    expect(dry?.line).toMatch(/For dis area around/);
    expect(dry?.line).toMatch(/dry/);
    const wet = rainContext(
      [
        { date: "2026-12-18", precipMm: 2, prob: 40 },
        { date: "2026-12-20", precipMm: 18.5, prob: 85 },
      ],
      "pcm",
    );
    expect(wet?.line).toMatch(/rain dey forecast/);
    expect(wet?.line).toMatch(/plenti pass be Sun/);
  });

  it("names the wettest day when rain is forecast", () => {
    const r = rainContext([
      { date: "2026-12-18", precipMm: 2, prob: 40 },
      { date: "2026-12-20", precipMm: 18.5, prob: 85 },
    ]);
    expect(r?.totalMm).toBe(20.5);
    expect(r?.wettestDay).toBe("Sun");
    expect(r?.line).toMatch(/18.5 mm/);
  });
});
