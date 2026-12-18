export type FactorKey = "elevation" | "water" | "density" | "hotspot";

export interface FactorResult {
  key: FactorKey;
  label: string;
  /** Raw measured value for display (metres, metres, building count, or 0/1). */
  raw: number;
  /** Factor sub-score 0-100, higher = more risk. */
  score: number;
  weight: number;
  /** Points this factor contributed to the final score (score * weight). */
  contribution: number;
  /** Plain-language description of the raw value. */
  detail: string;
}

export interface HotspotMatch {
  name: string;
  status: "prone" | "flooded";
  authority: string;
  sources: string[];
  distance_m: number;
  radius_m: number;
}

export interface RiskResult {
  lat: number;
  lng: number;
  score: number;
  band: "Low" | "Moderate" | "High" | "Severe";
  factors: FactorResult[];
  hotspot: HotspotMatch | null;
  notes: string[];
  /** True when one or more factors were unavailable; the score is rescaled over the known factors. */
  partial: boolean;
  missing_factors: FactorKey[];
}

export interface Explanation {
  summary: string;
  actions: string[];
  language: "en" | "pcm";
  source: "model" | "template";
  model?: string;
}

export interface RainContext {
  totalMm: number;
  wettestDay: string | null;
  wettestMm: number;
  wettestProb: number | null;
  line: string;
}

export interface RiskResponse {
  risk: RiskResult;
  explanation: Explanation;
  /** True when the explanation came from the per-location cache (no model call). */
  explanationCached?: boolean;
  rain: RainContext | null;
  place?: string;
}
