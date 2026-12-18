// Geocode the `unplaced` entries in data/hotspots.json (plan correction 7).
// One Nominatim request per second, descriptive User-Agent, Lagos viewbox.
// Moves a place into `hotspots` only when a result plausibly matches its name;
// everything else stays in `unplaced` with the reason recorded.
//
// Usage: node scripts/geocode-unplaced.mjs [--dry]
// Review data/geocode-unplaced-report.json and the map before trusting the points.

import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const HOTSPOTS = path.join(ROOT, "data", "hotspots.json");
const REPORT = path.join(ROOT, "data", "geocode-unplaced-report.json");
const DRY = process.argv.includes("--dry");

const UA = "OmiFloodRisk/0.1 (Lagos flood-susceptibility buildathon project; hotspot geocoding)";
const VIEWBOX = "2.70,6.70,4.35,6.37"; // left,top,right,bottom
const LAGOS_BOX = { latMin: 6.35, latMax: 6.72, lngMin: 2.70, lngMax: 4.35 };

// Alternative queries per unplaced name. Ordered: most specific first.
const QUERIES = {
  "Oke-Ira Nla (Ajah)": ["Oke Ira Nla, Ajah, Lagos", "Oke Ira Nla, Lagos", "Oke Ira, Ajah, Lagos"],
  "Isheri North": ["Isheri North, Lagos", "Isheri North Estate, Lagos", "Isheri North, Ogun"],
  "Itowolo": ["Itowolo, Ikorodu, Lagos", "Itowolo, Lagos"],
  "Ilaje Waterfront Jetty": ["Ilaje Waterfront Jetty, Lagos", "Ilaje, Bariga, Lagos", "Ilaje Jetty, Lagos"],
  "Jetty Terminal B": ["Jetty Terminal B, Lagos"],
  "Isheri Olowora": ["Isheri Olowora, Lagos", "Olowora, Lagos", "Isheri-Olowora, Ogun"],
  "Maidan": ["Maidan, Lagos", "Maidan, Ikorodu, Lagos"],
  "Owode Elede": ["Owode Elede, Lagos", "Owode-Elede, Ikorodu, Lagos", "Owode Elede, Ogun"],
  "Odo Ogun": ["Odo Ogun, Lagos", "Odo Ogun, Ikorodu, Lagos"],
  "Araromi Otun Orisha": ["Araromi Otun Orisha, Lagos", "Araromi, Ikorodu, Lagos"],
  "Alagbole": ["Alagbole, Lagos", "Alagbole, Ogun", "Alagbole, Ogun State"],
  "Mehabond Estate": ["Mehabond Estate, Lagos", "Mehabond, Lagos"],
  "Gbetu": ["Gbetu, Lagos", "Gbetu, Ikorodu, Lagos"],
  "Aguda (Surulere)": ["Aguda, Surulere, Lagos", "Aguda, Lagos"],
  "Addo Road (Ajah)": ["Addo Road, Ajah, Lagos", "Addo Road, Lagos"],
  "Jakande (Lekki)": ["Jakande, Lekki, Lagos", "Jakande Estate, Lekki, Lagos", "Jakande, Eti-Osa, Lagos"],
  "Oke Arin (Lagos Island)": ["Oke Arin, Lagos Island", "Oke Arin Market, Lagos", "Oke Arin, Lagos"],
  "Apongbon": ["Apongbon, Lagos Island", "Apongbon Street, Lagos", "Apongbon, Lagos"],
};

// Matches rejected by hand on 18 Dec after reviewing the report: display_name contains -> reason.
const REJECT = {
  "Odo Ogun": ["Agbara", "Ado Odo", "Ogun, Nigeria"],
  "Aguda (Surulere)": ["Ikeja"],
  "Jakande (Lekki)": ["Crescent", "Phase I", "Phase 1"],
};

const norm = (s) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

// Core name tokens we expect to see in a matching display_name.
function nameTokens(placeName) {
  const base = placeName.replace(/\(.*?\)/g, " ");
  const stop = new Set(["road", "estate", "street", "waterfront", "jetty", "terminal", "b", "the", "of"]);
  return norm(base)
    .split(" ")
    .filter((t) => t.length > 1 && !stop.has(t));
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function search(q) {
  const url = new URL("https://nominatim.openstreetmap.org/search");
  url.searchParams.set("q", q);
  url.searchParams.set("format", "jsonv2");
  url.searchParams.set("limit", "3");
  url.searchParams.set("countrycodes", "ng");
  url.searchParams.set("viewbox", VIEWBOX);
  url.searchParams.set("bounded", "1");
  url.searchParams.set("addressdetails", "1");
  const res = await fetch(url, { headers: { "User-Agent": UA, Accept: "application/json" } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

function judge(tokens, hit, placeName) {
  const dn = norm(hit.display_name);
  const matched = tokens.filter((t) => dn.includes(t));
  const lat = Number(hit.lat);
  const lng = Number(hit.lon);
  const inBox =
    lat >= LAGOS_BOX.latMin && lat <= LAGOS_BOX.latMax && lng >= LAGOS_BOX.lngMin && lng <= LAGOS_BOX.lngMax;
  if (!inBox) return { ok: false, why: "result outside Lagos box" };
  if (tokens.length === 0) return { ok: false, why: "no usable name tokens" };
  const bad = (REJECT[placeName] ?? []).find((r) => hit.display_name.includes(r));
  if (bad) return { ok: false, why: `rejected match (${bad})` };
  const frac = matched.length / tokens.length;
  if (frac >= 0.5) return { ok: true, confidence: frac === 1 ? "good" : "medium", matched };
  return { ok: false, why: `weak name match (${matched.join(", ") || "none"})` };
}

async function main() {
  const data = JSON.parse(fs.readFileSync(HOTSPOTS, "utf8"));
  const report = [];
  let placed = 0;
  let requests = 0;

  for (const entry of [...data.unplaced]) {
    const queries = QUERIES[entry.name] ?? [entry.name + ", Lagos"];
    const tokens = nameTokens(entry.name);
    let outcome = null;
    const tried = [];

    for (const q of queries) {
      if (requests > 0) await sleep(1100);
      requests++;
      try {
        const hits = await search(q);
        tried.push({ q, hits: hits.map((h) => ({ name: h.display_name, lat: Number(h.lat), lon: Number(h.lon), type: h.type })) });
        for (const hit of hits) {
          const v = judge(tokens, hit, entry.name);
          if (v.ok) {
            outcome = { hit, verdict: v, q };
            break;
          }
        }
      } catch (err) {
        tried.push({ q, error: String(err) });
      }
      if (outcome) break;
    }

    if (outcome) {
      const { hit, verdict, q } = outcome;
      const placedEntry = {
        name: entry.name,
        lat: Number(Number(hit.lat).toFixed(7)),
        lng: Number(Number(hit.lon).toFixed(7)),
        radius_m: /road/i.test(entry.name) ? 400 : 700,
        precision: /road/i.test(entry.name) ? "road" : "community",
        status: "prone",
        authority: entry.authority,
        sources: entry.sources,
        geocode: verdict.confidence,
        note: `Geocoded 18 Dec from query "${q}" -> "${hit.display_name}". Needs map check.`,
      };
      report.push({ name: entry.name, placed: true, verdict, query: q, hit: placedEntry, tried });
      if (!DRY) {
        data.hotspots.push(placedEntry);
        data.unplaced = data.unplaced.filter((u) => u !== entry);
        placed++;
      }
      console.log(`PLACED  ${entry.name} -> ${placedEntry.lat}, ${placedEntry.lng} (${verdict.confidence}) ${hit.display_name}`);
    } else {
      const last = tried[tried.length - 1];
      const why = last?.error ? `lookup failed: ${last.error}` : "no plausible match in alternative lookups";
      report.push({ name: entry.name, placed: false, why, tried });
      if (!DRY) entry.why = why;
      console.log(`LEFT    ${entry.name} (${why})`);
    }
  }

  if (!DRY) {
    data._meta.last_geocoded = "2026-12-18";
    fs.writeFileSync(HOTSPOTS, JSON.stringify(data, null, 2) + "\n");
  }
  fs.writeFileSync(REPORT, JSON.stringify({ generated: new Date().toISOString(), dry: DRY, report }, null, 2) + "\n");
  console.log(`\n${placed} placed, ${data.unplaced.length} still unplaced, ${requests} requests. Report: data/geocode-unplaced-report.json`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
