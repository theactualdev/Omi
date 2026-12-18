import type { FactorKey, RiskResult } from "./types";

export type UiLang = "en" | "pcm";

export interface UiText {
  floodSusceptibility: string;
  bandRisk: (band: RiskResult["band"]) => string;
  knownHotspot: string;
  hotspotReportedFlooded: string;
  hotspotReportedProne: string;
  whyThisScore: string;
  factorLabel: Record<FactorKey, string>;
  partialData: string;
  partialNote: string;
  whatThisMeans: string;
  beforeTheRains: string;
  modelNote: (model: string) => string;
  templateNote: string;
  next7Days: string;
  pointsSuffix: string;
}

const EN: UiText = {
  floodSusceptibility: "Flood susceptibility",
  bandRisk: (band) => `${band} risk`,
  knownHotspot: "Known hotspot",
  hotspotReportedFlooded: "reported flooded",
  hotspotReportedProne: "named flood-prone",
  whyThisScore: "Why this score",
  factorLabel: {
    elevation: "Elevation",
    water: "Distance to water",
    density: "Built-up density",
    hotspot: "Known hotspot",
  },
  partialData: "Partial data",
  partialNote: "Some factor data is unavailable here, so the score is rescaled over the factors that are known.",
  whatThisMeans: "What this means",
  beforeTheRains: "Before the rains",
  modelNote: (model) =>
    `Explanation written by an open-weight model (${model}) from the fixed score above. The model explains the score; it never sets it.`,
  templateNote: "Explanation generated from a fixed template (AI layer unavailable). The score is rule-based.",
  next7Days: "Next 7 days",
  pointsSuffix: "pts",
};

const PCM: UiText = {
  floodSusceptibility: "Flood risk",
  bandRisk: (band) => `${band} risk`,
  knownHotspot: "Known flood area",
  hotspotReportedFlooded: "dem report say e flood",
  hotspotReportedProne: "dem name am say e fit flood",
  whyThisScore: "Why e get dis score",
  factorLabel: {
    elevation: "How high di ground be",
    water: "How far water dey",
    density: "Plenty buildings",
    hotspot: "Known flood area",
  },
  partialData: "Some data no dey",
  partialNote: "Some factor data no dey for dis place, so we score am only with di factors wey we sabi.",
  whatThisMeans: "Wetin dis mean",
  beforeTheRains: "Before rain start",
  modelNote: (model) =>
    `Open-weight model (${model}) write dis explanation from di fixed score wey dey above. Na di model dey explain di score; e no dey set am.`,
  templateNote: "Fixed template generate dis explanation (AI layer no available). Na rule-based rule set di score.",
  next7Days: "Di next 7 days",
  pointsSuffix: "pts",
};

export function uiText(lang: UiLang): UiText {
  return lang === "pcm" ? PCM : EN;
}
