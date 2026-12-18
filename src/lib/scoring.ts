import weightsConfig from "../../config/weights.json";
import type { FactorKey, FactorResult, HotspotMatch, RiskResult } from "./types";

export interface WeightsConfig {
  weights: Record<FactorKey, number>;
  elevation: { low_m: number; high_m: number };
  water: { max_dist_m: number; curve?: "linear" | "quadratic" };
  density: { radius_m: number; max_buildings: number };
  hotspot: { flooded_score: number; prone_score: number };
  bands: { name: RiskResult["band"]; max: number }[];
}

export const config = weightsConfig as unknown as WeightsConfig;

export interface RawFactors {
  elevation_m: number | null;
  water_dist_m: number | null;
  buildings_300m: number | null;
  hotspot: HotspotMatch | null;
}

export function clamp(n: number, lo = 0, hi = 100): number {
  return Math.min(hi, Math.max(lo, n));
}

export function elevationScore(elevM: number, cfg: WeightsConfig = config): number {
  const { low_m, high_m } = cfg.elevation;
  return clamp(((high_m - elevM) / (high_m - low_m)) * 100);
}

export function waterScore(distM: number, cfg: WeightsConfig = config): number {
  const f = clamp(1 - distM / cfg.water.max_dist_m, 0, 1);
  return clamp((cfg.water.curve === "linear" ? f : f * f) * 100);
}

export function densityScore(count: number, cfg: WeightsConfig = config): number {
  return clamp((count / cfg.density.max_buildings) * 100);
}

export function hotspotScore(h: HotspotMatch | null, cfg: WeightsConfig = config): number {
  if (!h) return 0;
  return h.status === "flooded" ? cfg.hotspot.flooded_score : cfg.hotspot.prone_score;
}

export function bandFor(score: number, cfg: WeightsConfig = config): RiskResult["band"] {
  for (const b of cfg.bands) {
    if (score < b.max) return b.name;
  }
  return cfg.bands[cfg.bands.length - 1].name;
}

/**
 * Deterministic risk score. Pure function: same inputs -> same score, always.
 * Missing inputs (null) contribute 0 and are listed in `notes` so the UI can say so.
 */
export function scoreRisk(
  lat: number,
  lng: number,
  raw: RawFactors,
  cfg: WeightsConfig = config,
): RiskResult {
  const notes: string[] = [];
  const missing: FactorKey[] = [];

  const elev = raw.elevation_m;
  const elevS = elev === null ? 0 : elevationScore(elev, cfg);
  if (elev === null) {
    missing.push("elevation");
    notes.push("Elevation was unavailable for this point.");
  }

  const dist = raw.water_dist_m;
  const waterS = dist === null ? 0 : waterScore(Math.min(dist, cfg.water.max_dist_m), cfg);
  if (dist === null) {
    missing.push("water");
    notes.push("Distance to water is unavailable for this point.");
  }

  const bld = raw.buildings_300m;
  const densS = bld === null || bld < 0 ? 0 : densityScore(bld, cfg);
  if (bld === null || bld < 0) {
    missing.push("density");
    notes.push("Building density is unavailable here.");
  } else if (bld === 0) {
    notes.push("No mapped buildings within 300 m — OSM building coverage is patchy in some areas, so this may mean unmapped, not open land.");
  }

  const hotS = hotspotScore(raw.hotspot, cfg);

  const factors: FactorResult[] = [
    {
      key: "elevation",
      label: "Elevation",
      raw: elev ?? -1,
      score: round1(elevS),
      weight: cfg.weights.elevation,
      contribution: round1(elevS * cfg.weights.elevation),
      detail:
        elev === null
          ? "Unavailable"
          : `${elev} m above sea level (lower ground floods first; ${cfg.elevation.high_m} m scores 0)`,
    },
    {
      key: "water",
      label: "Distance to water",
      raw: dist ?? -1,
      score: round1(waterS),
      weight: cfg.weights.water,
      contribution: round1(waterS * cfg.weights.water),
      detail:
        dist === null
          ? "Unavailable"
          : dist > cfg.water.max_dist_m
            ? `No mapped water within ${cfg.water.max_dist_m / 1000} km`
            : `${dist} m from the nearest mapped water`,
    },
    {
      key: "density",
      label: "Built-up density",
      raw: bld ?? -1,
      score: round1(densS),
      weight: cfg.weights.density,
      contribution: round1(densS * cfg.weights.density),
      detail:
        bld === null || bld < 0
          ? "Unavailable"
          : `${bld} mapped building${bld === 1 ? "" : "s"} within ${cfg.density.radius_m} m (more roofs and concrete = more runoff)`,
    },
    {
      key: "hotspot",
      label: "Known hotspot",
      raw: raw.hotspot ? 1 : 0,
      score: round1(hotS),
      weight: cfg.weights.hotspot,
      contribution: round1(hotS * cfg.weights.hotspot),
      detail: raw.hotspot
        ? `${raw.hotspot.name} — reported ${raw.hotspot.status === "flooded" ? "flooded" : "flood-prone"} (${Math.round(raw.hotspot.distance_m)} m from centre, radius ${raw.hotspot.radius_m} m)`
        : "Not inside any curated flood hotspot radius",
    },
  ];

  const total = factors.reduce((s, f) => s + f.contribution, 0);
  // Missing factors are excluded from the denominator instead of counting as zero,
  // so partial data does not silently push the score down.
  const knownWeight = factors.filter((f) => !missing.includes(f.key)).reduce((s, f) => s + f.weight, 0);
  const score = knownWeight > 0 ? Math.round(clamp(total / knownWeight)) : 0;
  const partial = missing.length > 0;
  if (partial) {
    notes.push("Partial data: the score is rescaled over the factors that are known.");
  }

  return {
    lat,
    lng,
    score,
    band: bandFor(score, cfg),
    factors,
    hotspot: raw.hotspot,
    notes,
    partial,
    missing_factors: missing,
  };
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}
