export const LAGOS_BBOX = { latMin: 6.35, latMax: 6.72, lngMin: 2.70, lngMax: 4.35 };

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

export function inLagos(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= LAGOS_BBOX.latMin &&
    lat <= LAGOS_BBOX.latMax &&
    lng >= LAGOS_BBOX.lngMin &&
    lng <= LAGOS_BBOX.lngMax
  );
}

export function formatCoords(lat: number, lng: number): string {
  return `${lat.toFixed(5)},${lng.toFixed(5)}`;
}
