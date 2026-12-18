// Build data/water-polygons.json from the cached Overpass water tiles (data/cache/water-*.json).
// Used to detect pins that land on open water (Lagos Lagoon, creeks, ponds).
//
// Usage: node scripts/build-water-polygons.mjs
// Data: © OpenStreetMap contributors, ODbL.

import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const CACHE = path.join(ROOT, "data", "cache");
const OUT = path.join(ROOT, "data", "water-polygons.json");

const TILE_COUNT = 8;
const COORD_DECIMALS = 5;

const key = (p) => `${p.lat.toFixed(6)},${p.lon.toFixed(6)}`;

function dedupe(pts) {
  const out = [];
  for (const p of pts) {
    if (!p || typeof p.lat !== "number" || typeof p.lon !== "number") continue;
    const last = out[out.length - 1];
    if (!last || last.lat !== p.lat || last.lon !== p.lon) out.push({ lat: p.lat, lon: p.lon });
  }
  return out;
}

/** Join open member ways end-to-end into closed rings. */
function stitch(ways) {
  const pool = ways.map(dedupe).filter((w) => w.length >= 2);
  const used = new Array(pool.length).fill(false);
  const rings = [];
  for (let i = 0; i < pool.length; i++) {
    if (used[i]) continue;
    used[i] = true;
    let chain = pool[i].slice();
    let guard = 0;
    while (key(chain[0]) !== key(chain[chain.length - 1]) && guard++ < pool.length * 2) {
      const endKey = key(chain[chain.length - 1]);
      let found = -1;
      let reverse = false;
      for (let j = 0; j < pool.length; j++) {
        if (used[j]) continue;
        if (key(pool[j][0]) === endKey) {
          found = j;
          reverse = false;
          break;
        }
        if (key(pool[j][pool[j].length - 1]) === endKey) {
          found = j;
          reverse = true;
          break;
        }
      }
      if (found < 0) break;
      used[found] = true;
      const seg = reverse ? pool[found].slice().reverse() : pool[found];
      chain = chain.concat(seg.slice(1));
    }
    if (key(chain[0]) === key(chain[chain.length - 1]) && chain.length >= 4) rings.push(chain);
  }
  return rings;
}

function bboxOf(ring) {
  let minLat = Infinity,
    maxLat = -Infinity,
    minLng = Infinity,
    maxLng = -Infinity;
  for (const p of ring) {
    if (p.lat < minLat) minLat = p.lat;
    if (p.lat > maxLat) maxLat = p.lat;
    if (p.lon < minLng) minLng = p.lon;
    if (p.lon > maxLng) maxLng = p.lon;
  }
  return { minLat, maxLat, minLng, maxLng };
}

function pointInRing(lat, lng, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const yi = ring[i].lat;
    const xi = ring[i].lon;
    const yj = ring[j].lat;
    const xj = ring[j].lon;
    const intersect = yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function round(ring) {
  return ring.map((p) => [Number(p.lat.toFixed(COORD_DECIMALS)), Number(p.lon.toFixed(COORD_DECIMALS))]);
}

const relations = new Map();
const memberWayIds = new Set();
const standaloneWays = [];

for (let i = 0; i < TILE_COUNT; i++) {
  const file = path.join(CACHE, `water-${i}.json`);
  if (!fs.existsSync(file)) continue;
  const json = JSON.parse(fs.readFileSync(file, "utf8"));
  for (const el of json.elements ?? []) {
    if (el.type === "relation") {
      const tags = el.tags ?? {};
      if (tags.natural !== "water" || tags.type !== "multipolygon") continue;
      if (!relations.has(el.id)) relations.set(el.id, el);
    } else if (el.type === "way") {
      const tags = el.tags ?? {};
      if (tags.natural !== "water") continue;
      const g = dedupe(el.geometry ?? []);
      if (g.length >= 4 && key(g[0]) === key(g[g.length - 1])) standaloneWays.push({ id: el.id, ring: g, tags });
    }
  }
}

for (const rel of relations.values()) {
  for (const m of rel.members ?? []) if (m.type === "way" && typeof m.ref === "number") memberWayIds.add(m.ref);
}

const polygons = [];
const skipped = { relationsNoRing: 0, holesUnassigned: 0 };

for (const rel of relations.values()) {
  const outers = stitch((rel.members ?? []).filter((m) => m.role === "outer" && m.geometry).map((m) => m.geometry));
  const inners = stitch((rel.members ?? []).filter((m) => m.role === "inner" && m.geometry).map((m) => m.geometry));
  if (outers.length === 0) {
    skipped.relationsNoRing++;
    continue;
  }
  const outersMeta = outers.map((ring) => ({ ring, bbox: bboxOf(ring), holes: [] }));
  for (const hole of inners) {
    const p = hole[0];
    let best = null;
    let bestArea = Infinity;
    for (const o of outersMeta) {
      const b = o.bbox;
      if (p.lat < b.minLat || p.lat > b.maxLat || p.lon < b.minLng || p.lon > b.maxLng) continue;
      if (!pointInRing(p.lat, p.lon, o.ring)) continue;
      const area = (b.maxLat - b.minLat) * (b.maxLng - b.minLng);
      if (area < bestArea) {
        bestArea = area;
        best = o;
      }
    }
    if (best) best.holes.push(hole);
    else skipped.holesUnassigned++;
  }
  for (const o of outersMeta) {
    polygons.push({ name: rel.tags?.name ?? null, outer: round(o.ring), holes: o.holes.map(round) });
  }
}

for (const w of standaloneWays) {
  if (memberWayIds.has(w.id)) continue;
  polygons.push({ name: w.tags?.name ?? null, outer: round(w.ring), holes: [] });
}

const out = {
  meta: {
    generated: new Date().toISOString(),
    source: "© OpenStreetMap contributors (ODbL), Overpass API: natural=water polygons (ways + multipolygon relations)",
    note: "Only closed water polygons are stored. Linear waterways (streams, drains, canals) and the coastline are not polygons and do not trigger the on-water check.",
    polygon_count: polygons.length,
    vertex_count: polygons.reduce((s, p) => s + p.outer.length + p.holes.reduce((h, r) => h + r.length, 0), 0),
    format: "outer/holes rings are [lat, lng] pairs, 5 decimal places",
    skipped,
  },
  polygons,
};
fs.writeFileSync(OUT, JSON.stringify(out));
const size = (fs.statSync(OUT).size / 1024).toFixed(0);
console.log(`Wrote ${OUT}: ${polygons.length} polygons, ${out.meta.vertex_count} vertices, ${size} KB. Skipped: ${JSON.stringify(skipped)}`);
