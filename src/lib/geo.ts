export const LAGOS_BBOX = { latMin: 6.35, latMax: 6.72, lngMin: 2.70, lngMax: 4.35 };

/**
 * Area the precomputed grid actually covers (see data/water-grid.json meta.bbox).
 * Pins outside it would get "Unavailable" water and density, so they are rejected.
 */
export const COVERAGE_BBOX = { latMin: 6.38, latMax: 6.70, lngMin: 3.15, lngMax: 3.80 };

export function inBbox(lat: number, lng: number, b: { latMin: number; latMax: number; lngMin: number; lngMax: number }): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= b.latMin &&
    lat <= b.latMax &&
    lng >= b.lngMin &&
    lng <= b.lngMax
  );
}

/** Inside Lagos State (used for hotspot sanity checks). */
export function inLagos(lat: number, lng: number): boolean {
  return inBbox(lat, lng, LAGOS_BBOX);
}

/** Inside the metropolitan-Lagos area Omi has grid data for. */
export function inCoverage(lat: number, lng: number): boolean {
  return inBbox(lat, lng, COVERAGE_BBOX);
}

export const COVERAGE_ERROR =
  "Omi currently covers metropolitan Lagos only. Drop the pin inside the covered area (lat 6.38–6.70, lng 3.15–3.80).";

export function formatCoords(lat: number, lng: number): string {
  return `${lat.toFixed(5)},${lng.toFixed(5)}`;
}

export function haversineM(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371000;
  const toRad = Math.PI / 180;
  const dLat = (lat2 - lat1) * toRad;
  const dLng = (lng2 - lng1) * toRad;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * toRad) * Math.cos(lat2 * toRad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}
