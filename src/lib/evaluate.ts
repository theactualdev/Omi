import { lookupCell } from "./grid";
import { matchHotspot } from "./hotspots";
import { scoreRisk } from "./scoring";
import type { RainContext, RiskResult } from "./types";

const UA = "OmiFloodRisk/0.1 (Lagos flood-susceptibility buildathon project)";

export async function fetchElevation(lat: number, lng: number): Promise<number | null> {
  try {
    const url = `https://api.open-meteo.com/v1/elevation?latitude=${lat}&longitude=${lng}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(6000), next: { revalidate: 86400 } });
    if (!res.ok) return null;
    const json = (await res.json()) as { elevation?: number[] };
    const v = json.elevation?.[0];
    return typeof v === "number" && Number.isFinite(v) ? v : null;
  } catch {
    return null;
  }
}

export interface ForecastDay {
  date: string;
  precipMm: number;
  prob: number | null;
}

export async function fetchForecast(lat: number, lng: number): Promise<ForecastDay[] | null> {
  try {
    const url =
      `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}` +
      `&daily=precipitation_sum,precipitation_probability_max&forecast_days=7&timezone=Africa%2FLagos`;
    const res = await fetch(url, { signal: AbortSignal.timeout(6000), next: { revalidate: 1800 } });
    if (!res.ok) return null;
    const json = (await res.json()) as {
      daily?: { time?: string[]; precipitation_sum?: (number | null)[]; precipitation_probability_max?: (number | null)[] };
    };
    const d = json.daily;
    if (!d?.time || !d.precipitation_sum) return null;
    return d.time.map((date, i) => ({
      date,
      precipMm: d.precipitation_sum![i] ?? 0,
      prob: d.precipitation_probability_max?.[i] ?? null,
    }));
  } catch {
    return null;
  }
}

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** Deterministic one-liner from the 7-day forecast. Area-level, not street-level. */
export function rainContext(days: ForecastDay[] | null, lang: "en" | "pcm" = "en"): RainContext | null {
  if (!days || days.length === 0) return null;
  const totalMm = Math.round(days.reduce((s, d) => s + d.precipMm, 0) * 10) / 10;
  let wettest = days[0];
  for (const d of days) if (d.precipMm > wettest.precipMm) wettest = d;
  const wettestDay = wettest.precipMm > 0 ? DAY_NAMES[new Date(wettest.date + "T12:00:00Z").getUTCDay()] : null;
  const wettestMm = Math.round(wettest.precipMm * 10) / 10;
  const wettestProb = wettest.prob;

  let line: string;
  if (totalMm < 1) {
    line =
      lang === "pcm"
        ? `For dis area around, di next 7 days dry (rain under 1 mm forecast). ` +
          `Na dry season for December, but low ground still dey flood when rain come back for June.`
        : `Around this area, the next 7 days look dry (under 1 mm forecast). ` +
          `It is dry season in December, but low ground still floods when the rains return in June.`;
  } else {
    const dayPart =
      lang === "pcm"
        ? wettestDay
          ? ` Di day wey rain go plenti pass be ${wettestDay} (${wettestMm} mm${wettestProb !== null ? `, ${wettestProb}% chance` : ""}).`
          : ""
        : wettestDay
          ? ` The wettest day looks like ${wettestDay} (${wettestMm} mm${wettestProb !== null ? `, ${wettestProb}% chance` : ""}).`
          : "";
    line =
      lang === "pcm"
        ? `For dis area around, about ${totalMm} mm rain dey forecast for di next 7 days.${dayPart}`
        : `Around this area, about ${totalMm} mm of rain is forecast over the next 7 days.${dayPart}`;
  }
  return { totalMm, wettestDay, wettestMm, wettestProb, line };
}

/** The deterministic core: inputs -> risk score. No AI involved. */
export async function evaluateRisk(lat: number, lng: number): Promise<RiskResult> {
  const [elevation, cell] = await Promise.all([fetchElevation(lat, lng), Promise.resolve(lookupCell(lat, lng))]);
  const hotspot = matchHotspot(lat, lng);
  return scoreRisk(lat, lng, {
    elevation_m: elevation,
    water_dist_m: cell ? cell.water_dist_m : null,
    buildings_300m: cell ? cell.buildings_300m : null,
    hotspot,
  });
}

export { UA };
