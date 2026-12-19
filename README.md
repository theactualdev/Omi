# Omi — Lagos flood susceptibility

Type a Lagos address or drop a pin → a 0–100 flood-susceptibility score with a plain-language
explanation of why, and what to do before rainy season. In English or Nigerian Pidgin.

Built for the Fireworks Ultra-fast Buildathon (Indie track, open-only models), December 2026.

**Live URL:** https://omi-phi-ten.vercel.app/ · **Video:** https://www.loom.com/share/de47291ab86541a29b1f3ff51f49b84f

## The problem

Lagos floods every year, and most people find out their street is at risk when the water is already
at the gate. Omi answers one question in about ten seconds: how exposed is this address, and why?

It is a **susceptibility screen**, not a flood forecast and not a survey of a property.

## How it works

1. **Find the place.** Search uses Nominatim (server-side, debounced, Lagos bounding box only) or a
   click / draggable pin on a MapLibre map (OpenFreeMap tiles).
2. **Score it — deterministic, rule-based, server-side.** Four factors, each mapped to 0–100 (higher
   = more risk), then a weighted sum:

   | Factor | Weight | 0 → 100 rule | Source |
   | --- | --- | --- | --- |
   | Elevation | 60% | 35 m → 0, 1 m or lower → 100 (linear) | Open-Meteo elevation API |
   | Distance to nearest water | 20% | 2 km → 0, 0 m → 100, quadratic decay `(1 − d/2 km)²` so water 1 km away counts much less than water at the doorstep | Precomputed OSM grid (`data/water-grid.json`) |
   | Known flood hotspot | 15% | inside radius: reported flooded = 100, named flood-prone = 80, else 0 | Curated `data/hotspots.json` |
   | Built-up density | 5% | 0 → 0, 300+ mapped buildings within 300 m → 100 | Precomputed OSM grid |

   The final score (0–100) maps to **Low** (<30), **Moderate** (<55), **High** (<75), **Severe** (≤100).
   Weights were calibrated on 18 Dec 2026: with elevation at 35% and density at 15%, low-lying
   Ajah and Sangotedo (5–7 m) scored the same as Ejigbo (29 m) because OSM maps little water nearby
   and building density partly reflects how well an area has been mapped, not only how built up it
   is. Elevation now carries 60%, density 5%, and Ajah is a district hotspot. All weights and
   thresholds live in [`config/weights.json`](config/weights.json) and are public.
   The scoring code is [`src/lib/scoring.ts`](src/lib/scoring.ts); Vitest covers the arithmetic
   ([`src/lib/scoring.test.ts`](src/lib/scoring.test.ts)) and the calibration list
   ([`src/lib/calibration.test.ts`](src/lib/calibration.test.ts)): Ajah, Lekki Phase 1, Victoria
   Island, Agungi, Ketu, Mile 12 and Makoko must be High or Severe; Ikeja GRA, Ogba, Egbeda, Ojodu
   Berger and Maryland must be Low or Moderate; Ajah must outrank Ejigbo.
3. **Explain it — AI layer.** Given the fixed factors and score, an open-weight model served by the
   Fireworks inference API writes a 3-sentence explanation and 3 preparedness actions, in English or
   Pidgin. **The model explains the score; it never sets it.** The prompt hands it the computed
   numbers and forbids recalculating them. If the model call fails, returns unusable JSON, or
   exceeds the hard timeout (10 s default, `EXPLAIN_TIMEOUT_MS`), a deterministic template is used
   instead and the UI says so. Model-written explanations are cached in memory per rounded location
   (~110 m) + language, keyed to the score, so repeat requests don't call the model again; template
   fallbacks are never cached. `/api/risk` is rate-limited per client IP (30 requests/minute default,
   `RISK_RATE_LIMIT`). In Pidgin mode the rain one-liner, card headings and factor labels are
   translated as well as the model-written explanation and actions.
4. **On-water pins.** Pins inside mapped water polygons (Lagos Lagoon, creeks, ponds) are detected
   and rejected with a message asking for a point on land, instead of being scored as if they were
   dry land.
5. **Rain context.** A deterministic one-liner from Open-Meteo's 7-day forecast for the area.
6. **Share.** Every result has a report card at `/r/<lat>,<lng>` (e.g. `/r/6.44780,3.47230`), with
   per-card title, description and a generated Open Graph image showing the score and band.

## Data sources and attribution

- **OpenStreetMap contributors (ODbL)** via the Overpass API: `natural=water`, `waterway=*`,
  `natural=coastline` and `building` features. Downloaded once in large tiles by
  [`scripts/build-grid.mjs`](scripts/build-grid.mjs) (never queried live per request) and reduced
  locally to a ~1 km grid over central Lagos (lat 6.38–6.70, lng 3.15–3.80; 32 × 65 cells). Cached
  tiles are in `data/cache/` (gitignored). The same cached tiles are reduced by
  [`scripts/build-water-polygons.mjs`](scripts/build-water-polygons.mjs) to
  `data/water-polygons.json` (126 closed `natural=water` polygons), used to detect on-water pins.
- **Nominatim** (© OpenStreetMap contributors) for search and for the hotspot geocoding, with a
  descriptive User-Agent, at most 1 request/second in the batch script.
- **Open-Meteo** for elevation and the 7-day forecast (no key).
- **Map tiles:** OpenFreeMap (OpenMapTiles / OpenStreetMap data), rendered with MapLibre GL.
- **Hotspots:** [`data/hotspots.json`](data/hotspots.json) — 44 places in Lagos State named as
  flood-prone or flooded by government officials or press reports, 2022–2026 (sources S1–S7 inside
  the file). **This is not an official LASEMA or NIHSA dataset** — neither agency publishes a
  place-level list that could be found. Most "authority" entries are statements by the Lagos
  Commissioner for the Environment as reported by news outlets.

## Limits — please read

- **Not a forecast.** The score describes how exposed a location is by terrain, water, built-up
  surroundings and official warnings. It does not predict whether a flood will happen.
- **Metropolitan Lagos only.** The precomputed grid covers lat 6.38–6.70, lng 3.15–3.80. Pins and
  search results outside that box (e.g. Badagry, Epe) are rejected with "Omi currently covers
  metropolitan Lagos only", and the map is clamped to the same box. The rest of Lagos State is not
  scored yet.
- **Partial data.** Where a factor is missing (currently only building density, for cells whose
  Overpass tile failed to download), the score is rescaled over the factors that are known rather
  than counting the missing factor as zero, and the card is labelled "Partial data".
- **~1 km grid cells.** Water distance and building counts come from the cell centre nearest the
  pin, so they are neighbourhood-level, not doorstep-level.
- **Distance to water** is straight-line to the nearest mapped water vertex, capped at 2 km
  (values above 2 km are reported as "no mapped water within 2 km"). Coastline is included, so the
  ocean counts.
- **OSM building coverage is uneven across Lagos.** It is dense on the Island and Lekki and patchy
  in outer areas. A low building count can mean "unmapped", not "open land"; the UI says so when the
  count is zero or unknown.
- **Two Overpass building tiles were still missing at build time** (the public server was at
  capacity; 18 of 20 tiles cached). Their 208 of 2,080 grid cells (about 10%, outer west and
  north-east edges; none of the demo points) are marked density-unknown rather than 0. Rerun
  `node scripts/build-grid.mjs --buildings && node scripts/build-grid.mjs --compute` when Overpass
  is quiet, then rebuild.
- **Hotspot list is curated and imperfect.** 44 of 58 named places are placed; 14 remain in
  `unplaced` in `data/hotspots.json` (mostly no reliable map match). 5 entries were geocoded on
  18 Dec and still need a human map check. "Isheri Olofin (downstream settlements)" was moved to
  `unplaced` on 19 Dec: the statement names settlements downstream of the town, not the town
  itself, which sits on high ground and scores Low. Some entries are district centre points (1.5 km radius)
  that are too coarse to flag a single street.
- **"Ajegunle" ambiguity.** Officials named Ajegunle on Ikorodu Road (Kosofe), which is in the
  hotspot list. The demo address "Ajegunle" is the different Ajegunle in Ajeromi-Ifelodun near
  Apapa; no source read names it, so it gets **no** hotspot flag — its score rests on elevation and
  distance to water.
- **Rain line is area-level.** Open-Meteo's forecast snaps the pin to a grid point several km away,
  so the copy says "around this area". December is dry season, so the demo's rain line is a dry-week
  sentence.
- **Elevation is whole metres**, so two low-lying pins can tie on elevation.
- **Score calibration is a judgement call, not a validated flood model.** The weights (elevation
  60%, water 20%, hotspot 15%, density 5%) were set against a small calibration list of Lagos
  places. Elevation dominates, so a high point near water or inside a hotspot can still score Low
  or Moderate (e.g. Maryland 24 m → Moderate), and OSM's missing water features near some
  low-lying areas are compensated for by elevation and the curated hotspot list rather than by
  mapped water. Building density is deliberately down-weighted because OSM building coverage
  tracks how well an area is mapped.
- **What we tried and rejected: natural drainage.** On 19 Dec 2026 we built and calibrated a
  fifth factor, terrain drainage (local relief and relative height from Open-Meteo elevation,
  17 samples per grid cell: the point plus rings at 300 m and 600 m), with weights elevation 45%,
  drainage 15%, water 20%, hotspot 15%, density 5%. It was removed rather than tuned to fit: the
  coarse whole-metre elevation data made measured relief 3–6 m even on flat coastal land and
  14–15 m on river floodplains, so the factor lowered scores for known flood areas — Mile 12
  61→53, Ketu 75→70, Sangotedo 53→48 — and Sangotedo and Mile 12 no longer reached High. The
  weights are back to elevation 60%, water 20%, hotspot 15%, density 5%.
- **On-water detection** covers closed mapped water polygons only (lagoon, creeks, ponds, lakes).
  Linear streams/drains and the open ocean coastline are not polygons, so a pin just offshore or
  on a bridge over the lagoon is not flagged as water.
- **Explanation cache and rate limit are in-memory per server instance.** On Vercel they are not
  shared across serverless instances and reset on cold start; they reduce repeat model calls and
  abuse but are not a global quota.
- **On mobile** the map is capped at 340 px tall and the page scrolls to the result once it loads.

## Fireworks Nexus usage and AI-assistance disclosure

The buildathon asks for meaningful work through Fireworks Nexus and disclosure of material AI
assistance. The full running log is [`docs/nexus-log.md`](docs/nexus-log.md).

- **Planning and research (Thu 17 Dec) — not through Nexus.** The plan, API hand-tests, pitch and
  video outline, the Nexus log itself, and the draft `data/hotspots.json` were produced in a Claude
  desktop session on an Anthropic model. No project code, scaffolding or dependencies were created
  in that session.
- **All project code (Fri 18 Dec onward) — through Nexus.** The terminal Claude Code CLI was
  connected to Fireworks Nexus (`nexus claude`, `nexus auto --providers fireworks`, `/model` =
  Nexus Auto). `nexus claude usage` shows the build session served 100% by
  `deepseek-v4p1-flash-1214-ultrafast` (Fireworks-hosted open model). The model's own answer to
  "which model are you?" says "Claude Fable 5" because of Claude Code's system prompt; the name in
  the log is taken from the usage log, not the model's self-report.
- **Runtime AI:** the explanation layer calls the Fireworks inference API with an open-weight model
  (`FIREWORKS_MODEL`). The model never computes the score.
- **Outside Nexus during the build:** `create-next-app` scaffold, `npm install`, the Overpass /
  Nominatim batch scripts and the Vitest/Next builds were run as ordinary shell commands from the
  Nexus-routed session; the commands were chosen by the Nexus-served model.

## Setup

Requirements: Node.js 22+.

```bash
npm install
cp .env.example .env.local   # add FIREWORKS_API_KEY; FIREWORKS_MODEL optional
npm run dev                  # http://localhost:3000
npm test                     # Vitest scoring fixtures
npm run build && npm start   # production build
```

Environment variables (server-side only — never prefixed `NEXT_PUBLIC_`):

| Variable | Purpose |
| --- | --- |
| `FIREWORKS_API_KEY` | Fireworks inference API key for the explanation layer. Without it, the template fallback is used. |
| `FIREWORKS_MODEL` | Open-weight model ID on Fireworks. Default `accounts/fireworks/models/deepseek-v4p1-flash-1214`. |
| `EXPLAIN_TIMEOUT_MS` | Hard timeout for the model explanation call in ms. Default `10000`; on timeout the template is returned. |
| `RISK_RATE_LIMIT` | Max `/api/risk` requests per client IP per minute. Default `30`. |
| `NEXT_PUBLIC_SITE_URL` | Optional canonical site URL for metadata/OG images. Falls back to Vercel's URL env vars, then `http://localhost:3000`. |

### Regenerating the data

```bash
node scripts/build-grid.mjs --water      # download OSM water tiles -> data/cache/
node scripts/build-grid.mjs --buildings  # download OSM building tiles -> data/cache/
node scripts/build-grid.mjs --compute    # rebuild data/water-grid.json from cached tiles
node scripts/build-water-polygons.mjs    # rebuild data/water-polygons.json (on-water detection)
node scripts/geocode-unplaced.mjs        # try to place unplaced hotspots (1 Nominatim req/s)
npm run sync:worker                      # copy the MapLibre worker into public/ (after upgrading maplibre-gl)
```

The Overpass downloads are resumable (each tile is cached to `data/cache/`) and retry across
public mirrors. `data/water-grid.json` is committed so deploys don't need Overpass.

## Project structure

```
config/weights.json        weights, thresholds, bands (public)
data/hotspots.json         curated hotspots + unplaced list + sources
data/water-grid.json       precomputed ~1 km grid (water distance, buildings within 300 m)
data/water-polygons.json   closed OSM water polygons for on-water pin detection
data/cache/                Overpass tile cache (gitignored)
scripts/build-grid.mjs     tile download + local grid computation
scripts/build-water-polygons.mjs
scripts/geocode-unplaced.mjs
src/lib/scoring.ts         deterministic score (pure functions)
src/lib/evaluate.ts        elevation + forecast + grid lookup -> score, rain line
src/lib/explain.ts         Fireworks explanation layer + hard timeout + template fallback
src/lib/cache.ts           explanation cache + rate limiter
src/lib/water.ts           on-water detection (point-in-polygon)
src/lib/params.ts          lat/lng query validation
src/lib/hotspots.ts        hotspot matching
src/lib/grid.ts            grid lookup
src/app/page.tsx           map + search + pin -> result
src/app/r/[coords]/page.tsx  shareable report card + per-card metadata
src/app/r/[coords]/opengraph-image.tsx  generated OG image (score + band)
src/app/api/geocode/route.ts Nominatim proxy (server-side, cached)
src/app/api/risk/route.ts  score + cached explanation + rain JSON, rate-limited
```

## License

MIT — see [LICENSE](LICENSE). Third-party data keeps its own terms: OpenStreetMap data is
© OpenStreetMap contributors under ODbL; Open-Meteo, Nominatim and OpenFreeMap have their own
usage policies, credited in the UI.
