import { NextResponse } from "next/server";
import { COVERAGE_BBOX, inCoverage } from "@/lib/geo";

const UA = "OmiFloodRisk/0.1 (Lagos flood-susceptibility buildathon project)";
const VIEWBOX = `${COVERAGE_BBOX.lngMin},${COVERAGE_BBOX.latMax},${COVERAGE_BBOX.lngMax},${COVERAGE_BBOX.latMin}`;

type CacheEntry = { at: number; results: GeocodeResult[] };
export interface GeocodeResult {
  lat: number;
  lng: number;
  displayName: string;
  type?: string;
}

const cache = new Map<string, CacheEntry>();
const TTL_MS = 24 * 60 * 60 * 1000;

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") ?? "").trim();
  if (q.length < 2) return NextResponse.json({ results: [] });
  if (q.length > 120) return NextResponse.json({ error: "Query too long" }, { status: 400 });

  const key = q.toLowerCase();
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) {
    return NextResponse.json({ results: hit.results, cached: true });
  }

  try {
    const url = new URL("https://nominatim.openstreetmap.org/search");
    url.searchParams.set("q", q);
    url.searchParams.set("format", "jsonv2");
    url.searchParams.set("limit", "5");
    url.searchParams.set("countrycodes", "ng");
    url.searchParams.set("viewbox", VIEWBOX);
    url.searchParams.set("bounded", "1");

    const res = await fetch(url, {
      headers: { "User-Agent": UA, Accept: "application/json" },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) {
      return NextResponse.json({ error: `Geocoder returned ${res.status}` }, { status: 502 });
    }
    const raw = (await res.json()) as { lat: string; lon: string; display_name: string; type?: string }[];
    const results: GeocodeResult[] = raw
      .map((r) => ({
        lat: Number(r.lat),
        lng: Number(r.lon),
        displayName: r.display_name,
        type: r.type,
      }))
      // Nominatim can still return edge results; only keep places inside the covered grid.
      .filter((r) => inCoverage(r.lat, r.lng));
    if (cache.size > 500) cache.clear();
    cache.set(key, { at: Date.now(), results });
    return NextResponse.json({ results });
  } catch (err) {
    console.error("geocode failed", err);
    return NextResponse.json({ error: "Geocoder unavailable" }, { status: 502 });
  }
}
