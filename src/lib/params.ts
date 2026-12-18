export type LatLngParse =
  | { ok: true; lat: number; lng: number }
  | { ok: false; status: number; error: string };

/** Validate lat/lng query parameters with clear, specific error messages. */
export function parseLatLng(params: URLSearchParams): LatLngParse {
  const rawLat = params.get("lat");
  const rawLng = params.get("lng");
  if (rawLat === null || rawLng === null || rawLat.trim() === "" || rawLng.trim() === "") {
    return {
      ok: false,
      status: 400,
      error: "Missing coordinates: both lat and lng query parameters are required (example: /api/risk?lat=6.4478&lng=3.4723).",
    };
  }
  const lat = Number(rawLat);
  const lng = Number(rawLng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return {
      ok: false,
      status: 400,
      error: "Invalid coordinates: lat and lng must be decimal numbers (example: /api/risk?lat=6.4478&lng=3.4723).",
    };
  }
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    return { ok: false, status: 400, error: "Invalid coordinates: lat must be between -90 and 90 and lng between -180 and 180." };
  }
  return { ok: true, lat, lng };
}
