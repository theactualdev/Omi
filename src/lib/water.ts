import polygonsData from "../../data/water-polygons.json";

interface RawPolygon {
  name: string | null;
  outer: [number, number][];
  holes: [number, number][][];
}

interface Bbox {
  minLat: number;
  maxLat: number;
  minLng: number;
  maxLng: number;
}

interface PreparedPolygon extends RawPolygon {
  bbox: Bbox;
  holeBoxes: Bbox[];
}

function bboxOf(ring: [number, number][]): Bbox {
  let minLat = Infinity,
    maxLat = -Infinity,
    minLng = Infinity,
    maxLng = -Infinity;
  for (const [lat, lng] of ring) {
    if (lat < minLat) minLat = lat;
    if (lat > maxLat) maxLat = lat;
    if (lng < minLng) minLng = lng;
    if (lng > maxLng) maxLng = lng;
  }
  return { minLat, maxLat, minLng, maxLng };
}

let prepared: PreparedPolygon[] | null = null;

function getPolygons(): PreparedPolygon[] {
  if (!prepared) {
    prepared = (polygonsData as unknown as { polygons: RawPolygon[] }).polygons.map((p) => ({
      ...p,
      bbox: bboxOf(p.outer),
      holeBoxes: p.holes.map(bboxOf),
    }));
  }
  return prepared;
}

function inRing(lat: number, lng: number, ring: [number, number][]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const yi = ring[i][0];
    const xi = ring[i][1];
    const yj = ring[j][0];
    const xj = ring[j][1];
    const intersect = yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function inBox(lat: number, lng: number, b: Bbox): boolean {
  return lat >= b.minLat && lat <= b.maxLat && lng >= b.minLng && lng <= b.maxLng;
}

/**
 * Returns the name of the mapped water body if (lat, lng) falls inside one
 * (null name for unnamed water), or null if the point is not on mapped water.
 * Covers closed natural=water polygons (lagoons, creeks, ponds, lakes); linear
 * streams/drains and the open coastline are not polygons and return null.
 */
export function waterAt(lat: number, lng: number): { name: string | null } | null {
  for (const p of getPolygons()) {
    if (!inBox(lat, lng, p.bbox)) continue;
    if (!inRing(lat, lng, p.outer)) continue;
    let inHole = false;
    for (let i = 0; i < p.holes.length; i++) {
      if (inBox(lat, lng, p.holeBoxes[i]) && inRing(lat, lng, p.holes[i])) {
        inHole = true;
        break;
      }
    }
    if (!inHole) return { name: p.name };
  }
  return null;
}

export function isOnWater(lat: number, lng: number): boolean {
  return waterAt(lat, lng) !== null;
}

export function onWaterMessage(water: { name: string | null }): string {
  const where = water.name ? ` (${water.name})` : "";
  return `This pin is on water${where}, not land. Pick a point on land to check flood susceptibility.`;
}
