# Nexus log

One line per moment: `Day HH:MM — what Nexus did, which model served it, what happened.`
Only write what actually happened. The video's "favorite feature" example comes from here.

## Before Nexus was connected (disclosure)

- Thu 17 Dec — Planning and research session in the Claude desktop app on an Anthropic model, **not**
  through Nexus. No project code, no scaffolding, no dependencies. It produced: `OMI_BUILDATHON_PLAN.md`,
  `docs/api-notes.md`, `docs/pitch.md`, `docs/video-outline.md`, this file, and a draft
  `data/hotspots.json`. The rules say to "disclose material AI assistance", so list this in the README.

## Setup, from Fireworks' docs (read 17 Dec — follow the access email if it differs)

Run these in **Git Bash**, not PowerShell (the docs say PowerShell breaks the install script).
The docs say `nexus claude` does not configure the Claude desktop app, so build sessions are the
Claude Code CLI in a terminal.

0. Claim the Nexus Pass: open the "Claim your Nexus Pass" link in the email "Your Fireworks Ultra-fast
   Buildathon Nexus Pass is ready" (received Thu 17 Dec, 23:57 WAT) and sign in with the registered
   email. It starts 7 free days of Nexus Pro. The email has no setup instructions of its own, so the
   steps below come from Fireworks' docs.
1. Install the Nexus CLI with the install command from
   https://docs.fireworks.ai/nexus/harnesses/claude-code. Needs Node.js 22+.
2. `nexus login` — sign in with the email used to register for the buildathon.
3. `nexus auto --providers fireworks` — restricts routing to Fireworks-hosted open models (Open-only).
4. `nexus claude` — points Claude Code at Nexus. It edits `~/.claude/settings.json`.
5. `nexus claude status` — confirm provider and model.
6. Start a new `claude` session in this folder and pick Nexus Auto in `/model`.
   Needs Claude Code 2.1.242 or later (`claude update`).

To go back to normal Claude Code afterwards: `nexus claude off`.

Things the docs warn about: connectors from claude.ai may not be available in a Nexus session; pasting
an image into a text-only model can break the session (`/rewind` recovers it).

## First turn of every build session

- [ ] Check the status line (it names the model that served the last turn) or run `nexus claude usage`.
- [ ] Write the model name here before any code is written.

## Log

- Fri 18 10:40 — Nexus CLI v0.12.9 installed (from the Claude desktop session, not through Nexus).
  The installer failed once on Windows with `mkdir: cannot change permissions of ~/.nexus` and once on
  a GitHub timeout; rerunning it twice got it through.

- Fri 18 10:45 — Signed in to Nexus, restricted routing to Fireworks-hosted models
  (`nexus auto --providers fireworks`), connected Claude Code (`nexus claude`), and pinned the opus,
  sonnet, haiku, fable and subagent slots to `auto` so no call falls back to an Anthropic model.
- Fri 18 10:53 — First Nexus turn in the terminal build session. Status line: DeepSeek V4.1 Flash 1214
  (ultrafast), 630 TPS, $0.0063. The model called itself "Claude Fable 5" because Claude Code's system
  prompt says so; the session log records `deepseek-v4p1-flash-1214-ultrafast`. Rule from here on:
  take the model name from the status line or the log, never from the model's own answer.

- Fri 18 10:56 — Friday build session started in the terminal (Claude Code CLI via Nexus, `nexus claude
  status`: Connection on, Provider Fireworks, Model auto). `nexus claude usage` shows the session
  `bfb74233` served 100% by `deepseek-v4p1-flash-1214-ultrafast` (5 calls, 51.7K in / 985 out, $0.0088).
  The model again answered "Claude Fable 5" when asked, as the log predicted; per the rule the name
  above is taken from the usage log. Also noted: the session's claude.ai connectors are unavailable
  here, as the Nexus docs warned.

- Fri 18 10:59 — Scaffolded Next.js 16.5.3 (TypeScript, Tailwind 4, App Router) with `create-next-app` into
  `scaffold-omi` then moved it into the project root, because npm rejects the capitalised folder name
  `Omi` (and a leading underscore). Installed `maplibre-gl`, `vitest`, `vite`.
- Fri 18 11:00–11:04 — Friday-morning tasks (moved from Thursday): geocode script for the 18 unplaced
  hotspots, grid precompute script (`scripts/build-grid.mjs`), scoring engine + weights + Vitest
  fixtures, API routes, map page and `/r/<lat>,<lng>` report card written. Overpass water tiles running
  in the background (~45–60 s per tile, one HTTP 502 that retried cleanly).
- Fri 18 11:03 — Geocoding the `unplaced` hotspots (Nominatim, 1 req/s, 36 requests): 8 matches came
  back, 3 were rejected by hand as wrong places (Odo Ogun → Agbara in Ogun State; Aguda (Surulere) →
  Aguda in Ikeja; Jakande (Lekki) → Jakande Crescent in Phase 1, the same wrong match as 17 Dec) and
  returned to `unplaced`. 5 placed: Oke-Ira Nla, Ilaje Waterfront Jetty, Isheri Olowora (medium), Gbetu,
  Addo Road. 44 hotspots placed, 13 unplaced. Report in `data/geocode-unplaced-report.json`; all 5
  new points still need Olayinka's map check.

- Fri 18 11:15 — Overpass water download for the grid: 8 tiles, 45–60 s each, several HTTP 502/504s
  and one `fetch failed` that all recovered on retry; 4 tiles needed a second run. 62,193 water
  vertices cached; preliminary grid computed in under a second (1,492 of 2,080 cells have mapped
  water within 2 km). Building tiles (20 tiles, ~50k elements each) started 11:19 in the background.
- Fri 18 11:16 — First `npm run build` (Next 16.5.3, Turbopack) passed after one fix: maplibre-gl v6
  has no default export, so `MapView` uses named imports. Vitest: 16/16 passing, including
  "Lekki Phase 1 outranks Ikeja GRA" and "Ajegunle (Apapa side) gets no hotspot flag".
- Fri 18 11:18 — Smoke test on the production build (template explanation, no Fireworks key yet):
  Admiralty Way Lekki 6.4478,3.4723 = 52 Moderate (elevation 5 m, water 625 m, density pending,
  no hotspot — the pin is ~3 km from the "Lekki Phase 1" hotspot point, worth a look); Ikeja GRA =
  20 Low (elevation 37 m; water 66.8 because OSM maps a ditch/stream ~1 km away); Ajegunle (Apapa
  side) 6.45,3.333 = 60 High, hotspot null as intended (elevation 3 m, water 228 m). `/api/geocode`
  returned 3 Admiralty Way segments; `/r/6.4478,3.4723` renders 200; a non-Lagos report link shows
  the "not in Lagos" message.

- Fri 18 11:42 — Capture (screenshot `captures/fri18-1142-nexus-terminal-only.png`, taken from the
  desktop session). 46 minutes into the build session the status line reads DeepSeek V4.1 Flash 1214,
  1.4k TPS, 93% cache, session cost $0.1261. The session log has 169 replies from
  `deepseek-v4p1-flash-1214-ultrafast` and none from an Anthropic model. In that time: app scaffolded,
  water tiles downloaded, 16/16 Vitest passing, production build smoke-tested. Candidate for the
  "favorite feature" line: speed and cost of the open-model routing (whole first build pass for 13 cents).

- Fri 18 11:20–12:25 — Overpass building download: 20 tiles; the server was at capacity for much of
  the hour (HTTP 502/504, one mirror returning HTML, retried with backoff across two mirrors). 18 of
  20 tiles cached in the end (1.30 M building centres; tile 20 arrived at 12:29 on the retry run).
  Tiles 6 and 18 (indices 5, 17) still missing after 12 attempts; their 208 grid cells (10%) are
  stored as density "unknown" (-1) rather than 0, and the UI notes it. None of the three demo
  points is in a missing tile.
- Fri 18 12:05 — Calibration change: with the linear water decay, Ikeja GRA scored 31 (Moderate)
  because OSM maps a ditch/stream ~665 m away. Switched the water factor to quadratic decay
  `(1 - d/2 km)^2` in `config/weights.json` + `src/lib/scoring.ts` (and README). Real-data results
  now: Admiralty Way, Lekki 6.4478,3.4723 = 60 High; Ikeja GRA 6.5833,3.35 = 25 Low; Ajegunle (Apapa
  side) 6.45,3.333 = 71 High with no hotspot; Lekki Phase 1 hotspot centre = 80 Severe; VI = 78
  Severe; Allen Avenue = 46 Moderate; Ketu = 83 Severe. Vitest 17/17, `next build` clean.
- Fri 18 12:28 — Note for Olayinka's map check: the Admiralty Way demo pin (6.4478, 3.4723) is
  ~3 km from the "Lekki Phase 1" hotspot point (6.4336, 3.4491, radius 1500 m), so it does not get
  the hotspot flag — its High score comes from elevation, water and density. The hotspot point
  itself scores 80 Severe. Decide whether the district radius should cover Admiralty Way.

- Fri 18 14:24 — Fireworks key added to `.env.local` by Olayinka; dev server restarted. Real AI
  explanation tested on the three demo addresses in English and Pidgin (6 calls): all returned
  `source: model` from `accounts/fireworks/models/deepseek-v4p1-flash-1214`, 3-sentence summaries
  and 3 actions, with factor numbers matching the deterministic breakdown. Fallback confirmed with
  a production server started with an invalid key: Fireworks returned 401, `/api/risk` returned
  `source: template` and 3 actions. Added `src/lib/explain.test.ts` (mocked fetch: no key, 401,
  unusable JSON, valid JSON); Vitest 21/21.
- Fri 18 14:28 — Lekki Phase 1 hotspot moved from the school at 6.4336, 3.4491 to the middle of
  Phase 1 at 6.447, 3.470 (radius unchanged at 1500 m, note updated). Admiralty Way demo pin
  6.4478, 3.4723 is now 269 m from the hotspot point: score 60 High → 80 Severe. Ikeja GRA 25 Low
  and Ajegunle (Apapa side) 71 High unchanged, both hotspot null. `nexus claude usage`: session
  `bfb74233` still 100% `deepseek-v4p1-flash-1214-ultrafast` (139 calls, $0.2414).

- Fri 18 14:35 — Capture (`captures/fri18-1432-report-card-lekki.png`, taken from the desktop session):
  first end-to-end run seen in a browser. "Admiralty Way, Lekki" → search result → 79/100 Severe, four
  factor bars, hotspot flag, explanation and three actions written by
  `accounts/fireworks/models/deepseek-v4p1-flash-1214`, rain line. Found while capturing, not yet fixed:
  (1) the map is blank — MapLibre's worker script fails to load in dev ("Worker failed to load", the
  worker URL returns HTML); (2) several labels are near-invisible on the dark background (factor names,
  "Report card" heading, typed search text); (3) the search dropdown stays open after picking a result.

- Fri 18 18:26–18:34 — Fixed the three issues from the 14:35 capture: (1) blank map — copied
  `maplibre-gl-worker.mjs` into `public/` (`scripts/sync-worker.mjs`, `npm run sync:worker`) and
  called `setWorkerUrl("/maplibre-gl-worker.mjs")` so the worker loads as a static file in dev and
  prod; (2) dark-mode labels — removed the `prefers-color-scheme: dark` override from
  `globals.css` and set `color-scheme: light` (the UI is designed light-only); (3) search dropdown
  re-opening after a pick — `justPickedRef` guard in `HomeClient`. Checked in real Chrome (OS dark
  mode on): dev server and production build both show map tiles + worker request to
  `/maplibre-gl-worker.mjs`, white background with dark labels, and after picking "Admiralty Way,
  Chisco" the dropdown is closed and the card shows 79/100 Severe with the model explanation.
  Vitest 21/21, `tsc` and `next build` clean.

- Fri 18 18:46 — First Vercel deploy failed at `npm install`: vitest 5.1.2 needs `@types/node` ^22 or
  >=24, but the scaffold pinned `@types/node` ^20 (we had installed vitest locally with
  `--legacy-peer-deps`, which hid it). Bumped `@types/node` to ^22 in `package.json` and refreshed
  the lockfile; `npm ci` now installs cleanly with no flags. `tsc`, Vitest 21/21 and `next build`
  all clean.

- Fri 18 18:59 — Live URL checked from the desktop session: https://omi-phi-ten.vercel.app/ . Home,
  `/api/geocode`, `/api/risk` and `/r/<lat>,<lng>` all return 200. Lekki Admiralty Way 80 Severe, Ikeja
  GRA 25 Low, Ajegunle (Apapa side) 71 High. Explanations come back from the model in English and
  Pidgin (about 3–4 s per request). In Chrome the map renders, labels are readable and the dropdown
  closes after a pick, so the three 14:35 bugs are fixed on the live build. Captures:
  `captures/fri18-live-app-lekki-map.jpg`, `captures/fri18-live-report-card-lekki.png`.

- Fri 18 19:00–19:27 — Fixed the live-site bugs list. (1) `/api/risk` now caches model explanations
  in memory per rounded location (~110 m) + language, keyed to the score (template fallbacks are not
  cached), and rate-limits per IP at 30 req/min (429 + Retry-After). (2) Report cards get per-card
  title/description and an Open Graph + Twitter image generated by `opengraph-image.tsx` (1200×630,
  score, band, hotspot, factor bars). (3) On-water pins: `scripts/build-water-polygons.mjs` built
  `data/water-polygons.json` (126 polygons, 324 KB) from the cached tiles; 6.50, 3.45 now returns
  422 "This pin is on water (Lagos Lagoon)…". (4) Mobile: map capped at 340 px and the page scrolls
  to the result on load. Plus a hard timeout on the model call (`EXPLAIN_TIMEOUT_MS`, default 10 s)
  that falls back to the template, and specific 400 messages for missing/invalid lat/lng. Verified on
  the production build in Chrome: OG tags + image 200 image/png, on-water click shows the message,
  mobile 390 px iframe shows map 340 px and scrolls 0→600 to the card; curl showed cache hit in
  0.02 s, 429 after 30 requests, and 1 ms timeout → template. Vitest 36/36, `tsc` and `next build`
  clean.

- Fri 18 19:55–20:03 — Second live-site sweep fixes. (1) Coverage: added `COVERAGE_BBOX` (lat
  6.38–6.70, lng 3.15–3.80) in `src/lib/geo.ts`; `/api/risk`, `/api/geocode` (viewbox + result
  filter), the report card, OG image and map bounds all use it. Badagry 6.42,2.89 and Epe 6.58,3.98
  now return 400 "Omi currently covers metropolitan Lagos only…"; UI, README and OG text say
  metropolitan Lagos. (2) Partial data: `scoreRisk` excludes missing factors from the denominator
  instead of scoring them zero and sets `partial` / `missing_factors`; card and OG image show a
  "Partial data" label. 6.65,3.45 (density tile missing) now scores 37 Moderate over known weights
  (.35+.30+.20) instead of being dragged down. (3) Pidgin: `src/lib/i18n.ts` translates card
  headings, factor labels, notes and the rain line (`rainContext(days, lang)`). (4) README live URL
  https://omi-phi-ten.vercel.app/ added and MIT LICENSE added. Verified on the production build in
  Chrome: partial card 37/100 with badge, Badagry report link shows the coverage message, Pidgin
  card shows "Why e get dis score" / "Wetin dis mean" / "Before rain start" / "Di next 7 days" and
  the Pidgin dry-week rain line; OG images 200 for out-of-coverage and partial cards. Vitest 41/41,
  `tsc` and `next build` clean.

- Fri 18 20:50–20:57 — Score recalibration. Weights changed to elevation 0.60, water 0.20,
  hotspot 0.15, density 0.05 (density tracks OSM mapping coverage, so it was cut). Added "Ajah"
  district hotspot (prone, 1500 m, 6.46947, 3.56239, sources S3/S5, Commissioner Wahab); hotspots
  now 45. Added `src/lib/calibration.test.ts` using the committed grid + hotspots + Open-Meteo
  elevations. Before → after: Ajah 45 Moderate → 73 High; Lekki Phase 1 80 → 84 Severe; Victoria
  Island 78 → 82 Severe; Agungi 92 → 92 Severe; Ketu 83 → 75 Severe; Mile 12 68 → 61 High; Makoko
  80 → 85 Severe; Ikeja GRA 25 → 13 Low; Ogba 24 → 12 Low; Egbeda 31 Moderate → 16 Low; Ojodu
  Berger 26 → 13 Low; Maryland 34 → 31 Moderate; Ejigbo 30 → 22 Low; Isolo 69 → 69 High; Surulere
  57 → 67 High. All calibration assertions pass without further tuning. Verified Ajah 73 High,
  Ejigbo 22 Low, Ikeja GRA 13 Low, Lekki Phase 1 84 Severe, Makoko 85 Severe on the production
  build. Vitest 57/57, `tsc` and `next build` clean.

- Sat 19 00:50 — Olayinka's map-check corrections applied to `data/hotspots.json` (geocode "good", note
  "placed by hand, 19 Dec"): Isheri Olofin 6.57547, 3.28274; Isashi (Iba) 6.48536, 3.17313; Ajiran
  6.45289, 3.52000; Monastery Road, Sangotedo 6.45357, 3.62749. Ajegunle (Ikorodu Road, Kosofe) left
  as is. Vitest 57/57 including calibration, `tsc` clean. Only band change is at the old (wrong)
  Monastery Road point 6.44744, 3.64339, which loses the hotspot: 80 Severe → 65 High; the corrected
  point goes 59 High → 74 High. At the corrected points: Ajiran 94 Severe (now flagged Ajiran, was
  Agungi), Isashi 73 High (was 58 High), Isheri Olofin 25 Low unchanged. No calibration place changed.

- Sat 19 13:37 — Natural drainage factor built, calibrated and rejected. A fifth terrain-only factor
  (local relief and relative height from Open-Meteo elevation, 17 samples per grid cell: point plus
  rings at 300 m and 600 m) was implemented with weights elevation 0.45, drainage 0.15, water 0.20,
  hotspot 0.15, density 0.05 and calibrated on 19 Dec. It lowered scores for known flood areas
  (Mile 12 61→53, Ketu 75→70, Sangotedo 53→48) because measured relief was 3–6 m even on flat
  coastal land and 14–15 m on river floodplains, so it was removed rather than tuned to fit. Reset
  to the `pre-drainage` tag; tests 57/57; README limits note added.

<!-- Fri 18 HH:MM — … -->
