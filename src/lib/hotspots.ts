import hotspotsData from "../../data/hotspots.json";
import { haversineM } from "./geo";
import type { HotspotMatch } from "./types";

export interface Hotspot {
  name: string;
  lat: number;
  lng: number;
  radius_m: number;
  precision: string;
  status: "prone" | "flooded";
  authority: string;
  sources: string[];
  geocode?: string;
  note?: string;
}

export const hotspots: Hotspot[] = (hotspotsData as unknown as { hotspots: Hotspot[] }).hotspots;

/** Nearest hotspot whose radius contains the point (ties: higher status wins, then nearer). */
export function matchHotspot(lat: number, lng: number, list: Hotspot[] = hotspots): HotspotMatch | null {
  let best: { h: Hotspot; d: number } | null = null;
  for (const h of list) {
    const d = haversineM(lat, lng, h.lat, h.lng);
    if (d > h.radius_m) continue;
    if (
      !best ||
      (h.status === "flooded" && best.h.status !== "flooded") ||
      (h.status === best.h.status && d < best.d)
    ) {
      best = { h, d };
    }
  }
  if (!best) return null;
  return {
    name: best.h.name,
    status: best.h.status,
    authority: best.h.authority,
    sources: best.h.sources,
    distance_m: Math.round(best.d),
    radius_m: best.h.radius_m,
  };
}
