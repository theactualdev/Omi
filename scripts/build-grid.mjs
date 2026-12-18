// Precompute the Lagos risk grid (data/water-grid.json) from OpenStreetMap via Overpass.
// Plan correction 6: do NOT query Overpass per cell. Download in large tiles, cache each
// tile to data/cache/, then compute distance-to-water and building counts locally.
//
// Usage:
//   node scripts/build-grid.mjs            # download missing tiles, then compute grid
//   node scripts/build-grid.mjs --compute  # recompute grid from cached tiles only
//   node scripts/build-grid.mjs --water    # only fetch water tiles
//   node scripts/build-grid.mjs --buildings# only fetch building tiles
//
// Data: © OpenStreetMap contributors, ODbL.

import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const CACHE = path.join(ROOT, "data", "cache");
const OUT = path.join(ROOT, "data", "water-grid.json");
const REPORT = path.join(ROOT, "data", "grid-build-report.json");
const UA = "OmiFloodRisk/0.1 (Lagos flood-susceptibility buildathon project; grid precompute)";
const MIRRORS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
];

const args = new Set(process.argv.slice(2));
const ONLY_WATER = args.has("--water");
const ONLY_BUILDINGS = args.has("--buildings");
const COMPUTE_ONLY = args.has("--compute");

// Central Lagos: covers every demo point and almost every hotspot (lng 3.16–3.73, lat 6.43–6.65).
export const BBOX = { latMin: 6.38, latMax: 6.70, lngMin: 3.15, lngMax: 3.80 };
export const CELL_DEG = 0.01; // ~1.11 km N-S, ~1.10 km E-W

const WATER_TILE = { dLat: 0.16, dLng: 0.1625 }; // 2 x 4 = 8 tiles
const BUILDING_TILE = { dLat: 0.08, dLng: 0.13 }; // 4 x 5 = 20 tiles

fs.mkdirSync(CACHE, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function tiles(dLat, dLng) {
  const out = [];
  for (let lat = BBOX_latMin(); lat < BBOX.latMax - 1e-9; lat += dLat) {
    for (let lng = BBOX.lngMin; lng < BBOX.lngMax - 1e-9; lng += dLng) {
      out.push({
        south: +lat.toFixed(5),
        west: +lng.toFixed(5),
        north: +Math.min(lat + dLat, BBOX.latMax).toFixed(5),
        east: +Math.min(lng + dLng, BBOX.lngMax).toFixed(5),
      });
    }
  }
  return out;
}
function BBOX_latMin() {
  return BBOX.latMin;
}

function waterQuery(t) {
  const b = `${t.south},${t.west},${t.north},${t.east}`;
  return `[out:json][timeout:180];
(
  way["natural"="water"](${b});
  relation["natural"="water"](${b});
  way["waterway"](${b});
  relation["waterway"](${b});
  way["natural"="coastline"](${b});
);
out geom;`;
}

function buildingQuery(t) {
  const b = `${t.south},${t.west},${t.north},${t.east}`;
  return `[out:json][timeout:180];
(
  way["building"](${b});
  relation["building"](${b});
);
out center;`;
}

async function fetchTile(file, query, label) {
  if (fs.existsSync(file)) {
    try {
      const j = JSON.parse(fs.readFileSync(file, "utf8"));
      if (Array.isArray(j.elements)) return { ok: true, cached: true, count: j.elements.length };
    } catch {
      // corrupt cache: refetch
    }
  }
  let lastErr = "";
  const maxAttempts = Number(process.env.ATTEMPTS || 8);
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const t0 = Date.now();
    const mirror = MIRRORS[(attempt - 1) % MIRRORS.length];
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 240_000);
      const res = await fetch(mirror, {
        method: "POST",
        headers: { "User-Agent": UA, "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ data: query }).toString(),
        signal: ctrl.signal,
      });
      clearTimeout(timer);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const text = await res.text();
      const json = JSON.parse(text);
      fs.writeFileSync(file, text);
      const secs = ((Date.now() - t0) / 1000).toFixed(1);
      console.log(`  ${label}: ${json.elements?.length ?? 0} elements in ${secs}s`);
      return { ok: true, cached: false, count: json.elements?.length ?? 0, secs: +secs };
    } catch (err) {
      lastErr = String(err);
      const waitS = Math.min(attempt * 15, 60);
      console.log(`  ${label}: attempt ${attempt} failed (${lastErr}); waiting ${waitS}s`);
      await sleep(waitS * 1000);
    }
  }
  return { ok: false, error: lastErr };
}

async function fetchAll(kind, tileSize, queryFn) {
  const list = tiles(tileSize.dLat, tileSize.dLng);
  const results = [];
  for (let i = 0; i < list.length; i++) {
    const file = path.join(CACHE, `${kind}-${i}.json`);
    const label = `${kind} tile ${i + 1}/${list.length}`;
    const r = await fetchTile(file, queryFn(list[i]), label);
    results.push({ index: i, tile: list[i], ...r });
    if (r.ok && !r.cached) await sleep(2000); // be polite to a shared public server
  }
  return results;
}

// ---------- geometry helpers ----------

function haversineM(lat1, lng1, lat2, lng2) {
  const R = 6371000;
  const toRad = Math.PI / 180;
  const dLat = (lat2 - lat1) * toRad;
  const dLng = (lng2 - lng1) * toRad;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * toRad) * Math.cos(lat2 * toRad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

function readWaterPoints() {
  const list = tiles(WATER_TILE.dLat, WATER_TILE.dLng);
  const lats = [];
  const lngs = [];
  let failed = 0;
  for (let i = 0; i < list.length; i++) {
    const file = path.join(CACHE, `water-${i}.json`);
    if (!fs.existsSync(file)) {
      failed++;
      continue;
    }
    let json;
    try {
      json = JSON.parse(fs.readFileSync(file, "utf8"));
    } catch {
      failed++;
      continue;
    }
    for (const el of json.elements ?? []) {
      if (Array.isArray(el.geometry)) {
        for (const p of el.geometry) {
          if (p && typeof p.lat === "number") {
            lats.push(p.lat);
            lngs.push(p.lon);
          }
        }
      }
      if (Array.isArray(el.members)) {
        for (const m of el.members) {
          for (const p of m.geometry ?? []) {
            if (p && typeof p.lat === "number") {
              lats.push(p.lat);
              lngs.push(p.lon);
            }
          }
        }
      }
      if (typeof el.lat === "number" && typeof el.lon === "number") {
        lats.push(el.lat);
        lngs.push(el.lon);
      }
    }
  }
  return { lats, lngs, failed };
}

function readBuildingPoints() {
  const list = tiles(BUILDING_TILE.dLat, BUILDING_TILE.dLng);
  const lats = [];
  const lngs = [];
  let failed = 0;
  let tilesOk = 0;
  const okTiles = new Set();
  for (let i = 0; i < list.length; i++) {
    const file = path.join(CACHE, `buildings-${i}.json`);
    if (!fs.existsSync(file)) {
      failed++;
      continue;
    }
    let json;
    try {
      json = JSON.parse(fs.readFileSync(file, "utf8"));
    } catch {
      failed++;
      continue;
    }
    tilesOk++;
    okTiles.add(i);
    for (const el of json.elements ?? []) {
      const lat = el.lat ?? el.center?.lat;
      const lon = el.lon ?? el.center?.lon;
      if (typeof lat === "number" && typeof lon === "number") {
        lats.push(lat);
        lngs.push(lon);
      }
    }
  }
  return { lats, lngs, failed, tilesOk, okTiles };
}

// Spatial hash with bin size in degrees.
function hashPoints(lats, lngs, binDeg) {
  const bins = new Map();
  const key = (i, j) => `${i},${j}`;
  for (let k = 0; k < lats.length; k++) {
    const i = Math.floor(lats[k] / binDeg);
    const j = Math.floor(lngs[k] / binDeg);
    const kk = key(i, j);
    let arr = bins.get(kk);
    if (!arr) {
      arr = [];
      bins.set(kk, arr);
    }
    arr.push(k);
  }
  return { bins, binDeg, key };
}

// ---------- main ----------

async function main() {
  const t0 = Date.now();
  const report = { started: new Date().toISOString() };

  if (!COMPUTE_ONLY && !ONLY_BUILDINGS) {
    console.log("Fetching water tiles…");
    report.water = await fetchAll("water", WATER_TILE, waterQuery);
  }
  if (!COMPUTE_ONLY && !ONLY_WATER) {
    console.log("Fetching building tiles…");
    report.buildings = await fetchAll("buildings", BUILDING_TILE, buildingQuery);
  }
  if (ONLY_WATER || ONLY_BUILDINGS) {
    fs.writeFileSync(REPORT, JSON.stringify(report, null, 2) + "\n");
    console.log("Fetch-only run finished.");
    return;
  }

  const rows = Math.round((BBOX.latMax - BBOX.latMin) / CELL_DEG);
  const cols = Math.round((BBOX.lngMax - BBOX.lngMin) / CELL_DEG);
  const water = readWaterPoints();
  const bld = readBuildingPoints();
  console.log(`Loaded ${water.lats.length} water points (${water.failed} missing tiles), ${bld.lats.length} buildings (${bld.failed} missing tiles).`);

  const waterHash = hashPoints(water.lats, water.lngs, 0.02); // ~2.2 km bins
  const bldHash = hashPoints(bld.lats, bld.lngs, 0.01); // ~1.1 km bins
  const R_WATER = 2000;
  const R_BLD = 300;
  const dLatDeg = R_WATER / 111_320;
  const dLngDeg = R_WATER / 111_320 / Math.cos((6.54 * Math.PI) / 180);

  const cells = new Array(rows * cols);
  const summary = { maxDist: 0, waterFound: 0, totalBuildings: 0 };

  for (let r = 0; r < rows; r++) {
    const lat = BBOX.latMin + (r + 0.5) * CELL_DEG;
    for (let c = 0; c < cols; c++) {
      const lng = BBOX.lngMin + (c + 0.5) * CELL_DEG;

      // nearest water within 2 km
      let best = Infinity;
      const wi0 = Math.floor((lat - dLatDeg) / waterHash.binDeg);
      const wi1 = Math.floor((lat + dLatDeg) / waterHash.binDeg);
      const wj0 = Math.floor((lng - dLngDeg) / waterHash.binDeg);
      const wj1 = Math.floor((lng + dLngDeg) / waterHash.binDeg);
      for (let i = wi0; i <= wi1; i++) {
        for (let j = wj0; j <= wj1; j++) {
          const arr = waterHash.bins.get(waterHash.key(i, j));
          if (!arr) continue;
          for (const k of arr) {
            const d = haversineM(lat, lng, water.lats[k], water.lngs[k]);
            if (d < best) best = d;
          }
        }
      }
      let dist = R_WATER + 1; // 2001 = "no water within 2 km"
      if (best <= R_WATER) {
        dist = Math.round(best);
        summary.waterFound++;
      } else {
        summary.maxDist++;
      }

      // buildings within 300 m
      let count = 0;
      const bi0 = Math.floor((lat - R_BLD / 111_320) / bldHash.binDeg);
      const bi1 = Math.floor((lat + R_BLD / 111_320) / bldHash.binDeg);
      const bj0 = Math.floor((lng - R_BLD / 111_320) / bldHash.binDeg);
      const bj1 = Math.floor((lng + R_BLD / 111_320) / bldHash.binDeg);
      for (let i = bi0; i <= bi1; i++) {
        for (let j = bj0; j <= bj1; j++) {
          const arr = bldHash.bins.get(bldHash.key(i, j));
          if (!arr) continue;
          for (const k of arr) {
            if (haversineM(lat, lng, bld.lats[k], bld.lngs[k]) <= R_BLD) count++;
          }
        }
      }
      summary.totalBuildings += count;

      // If this cell's building tile is missing, mark the count as -1 (unknown) rather than 0.
      const bTileCols = Math.ceil((BBOX.lngMax - BBOX.lngMin) / BUILDING_TILE.dLng - 1e-9);
      const bTileRows = Math.ceil((BBOX.latMax - BBOX.latMin) / BUILDING_TILE.dLat - 1e-9);
      const bTileRow = Math.min(Math.floor((lat - BBOX.latMin) / BUILDING_TILE.dLat), bTileRows - 1);
      const bTileCol = Math.min(Math.floor((lng - BBOX.lngMin) / BUILDING_TILE.dLng), bTileCols - 1);
      const bTileIdx = bTileRow * bTileCols + bTileCol;
      const cellHasBuildingData = bld.okTiles.has(bTileIdx);
      cells[r * cols + c] = [dist, cellHasBuildingData ? count : count > 0 ? count : -1];
    }
  }

  const grid = {
    meta: {
      generated: new Date().toISOString(),
      bbox: BBOX,
      cell_deg: CELL_DEG,
      rows,
      cols,
      index: "row-major, row 0 = southmost (latMin), col 0 = westmost (lngMin)",
      cell_format: "[distance_to_nearest_water_m (2001 = none within 2 km), building_count_within_300m (-1 = unknown)]",
      water_tiles_missing: water.failed,
      building_tiles_missing: bld.failed,
      water_points: water.lats.length,
      building_points: bld.lats.length,
      sources: "© OpenStreetMap contributors (ODbL), via Overpass API: natural=water, waterway=*, natural=coastline; building",
      caveats: [
        "Building coverage in OSM is uneven across Lagos; a low count can mean unmapped, not open land.",
        "Distance is to the nearest mapped water vertex, capped at 2 km.",
        "Coastline is included as water so the ocean counts.",
      ],
    },
    cells,
  };
  fs.writeFileSync(OUT, JSON.stringify(grid));
  report.summary = summary;
  report.finished = new Date().toISOString();
  report.seconds = Math.round((Date.now() - t0) / 1000);
  fs.writeFileSync(REPORT, JSON.stringify(report, null, 2) + "\n");
  console.log(`Wrote ${OUT}: ${rows}x${cols} = ${cells.length} cells in ${report.seconds}s. Water found in ${summary.waterFound} cells; ${summary.maxDist} cells have no water within 2 km.`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
