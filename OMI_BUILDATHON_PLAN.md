# Omi — Fireworks Ultra-fast Buildathon (Indie track, Open-only models)

## Corrections made 17 Dec (read first)

1. **Date slip fixed.** Submission day is **Sunday 20 Dec** (the original said "Sunday 21 Dec").
2. **The official deadline is earlier than the original plan said.** The rules page and the submission
   guide both give **Sun 20 Dec, 8:59 PM PST = Mon 21 Dec 04:59 UTC = 05:59 WAT**, and the rules page
   calls this an "updated submission deadline". The HackerSquad event page still shows 07:59 UTC.
   This plan uses the earlier time. To keep the "≥ 10 h before deadline" margin, submit by
   **Sunday 20 Dec, 19:30 WAT** (not 22:00).
3. **Nexus is launched from the terminal, not the desktop app.** Fireworks' docs say `nexus claude`
   does not configure Claude Desktop, and the separate desktop harness is macOS/Linux only. On this
   Windows machine the build sessions must be the Claude Code CLI in a terminal. See
   [docs/nexus-log.md](docs/nexus-log.md) for the setup steps.
4. **The rules ask for "meaningful work" through Nexus, not every session**, and they say to
   "disclose material AI assistance". The plan below keeps the stricter rule (all code through Nexus).
   Work done outside Nexus is listed in [docs/nexus-log.md](docs/nexus-log.md) so it can be disclosed.
5. **Proof of Nexus use is two screenshots at submission** (Analytics → Usage, then Savings) from the
   registered Nexus account. The daily log and clips are still worth keeping for the video, but the
   rules do not require them.
6. **Overpass is too slow for per-cell queries** (39 s per small query on 17 Dec). The grid precompute
   should download Lagos water and buildings in a few large bounding-box requests and compute the grid
   locally. See [docs/api-notes.md](docs/api-notes.md).

7. **Hotspots: 18 named areas still have no coordinates.** They are listed under `unplaced` in
   `data/hotspots.json`. The build session geocodes them (try alternative spellings and nearby
   landmarks, one Nominatim request per second), moves each one it can place into `hotspots`, and
   leaves the rest in `unplaced`. Olayinka checks the placed points on the map before they are used.
8. **"Ajegunle" in the demo means Ajegunle in Ajeromi-Ifelodun, near Apapa** (about 6.450, 3.333).
   The Ajegunle that officials named is a different place, on Ikorodu Road in Kosofe, and is already
   in the hotspots file. No source read so far names the Apapa-side one, so it gets no hotspot flag
   unless a source is found. Its score rests on elevation (3 m) and distance to water. Do not invent
   a hotspot entry for it.
9. **The build starts Fri 18, a day late.** Thursday's build tasks (scaffold, map, geocode, elevation,
   grid download) move to Friday morning, ahead of Friday's own list.

**First turn of every build session:** confirm which model answered and write it in
`docs/nexus-log.md` before writing any code.

Sources: https://ultra-fast-buildathon.fireworks.ai/rules ·
https://ultra-fast-buildathon.fireworks.ai/what-to-submit ·
https://hackersquad.io/events/fireworks-ultra-fast-buildathon ·
https://docs.fireworks.ai/nexus/harnesses/claude-code

---

**Deadline:** Mon 21 Dec 2026 04:59 UTC = 05:59 WAT (see correction 2). **Submit Sunday 20 Dec by
19:30 WAT.** Chevron stage-2 test is Monday 10:00 WAT — nothing from this build may touch Monday morning.

Every coding session runs through Fireworks Nexus (required for judging). Screen-record or screenshot
Nexus moments daily; keep `docs/nexus-log.md` with 1-line notes ("Thu 14:10 — Nexus routed the Overpass
parser to <model>, got it right first try"). The video needs a specific example for the line
"My favorite feature about Fireworks Nexus is…".

## One sentence

Type a Lagos address or drop a pin → a flood-susceptibility score with a plain-language AI explanation
of why, and what to do before rainy season.

Judged on (Indie): Nexus use, originality, ambition, works end to end. Scope accordingly: one path that
never breaks, on a live URL. (Final criteria and weights were still "pending" on the rules page on 17 Dec.)

## Scope — ship exactly this

1. **Map + input:** MapLibre (free tiles: OpenFreeMap or MapTiler free key) + Nominatim geocoding; Lagos
   bounding box only. Pin drag updates the result.
2. **Risk engine** (deterministic, server-side) for the pin:
   - elevation — Open-Meteo elevation API (fast, no key)
   - distance to nearest water — Overpass `natural=water | waterway=*` within 2 km; precompute for a
     Lagos grid (~1 km cells) on Thursday night into `data/water-grid.json` so requests never hit
     Overpass live
   - built-up density — Overpass building count in 300 m, same precomputed grid
   - hotspot flag — curated `data/hotspots.json` (~40 LASEMA/NIHSA-reported areas with lat/lng + radius)
   - weighted sum → 0–100 → Low / Moderate / High / Severe; weights in `config/weights.json`,
     documented in README
3. **AI layer** (Fireworks inference API → open-weight model, e.g. Llama/Qwen/DeepSeek): given the
   factors + score, write (a) 3-sentence explanation, (b) 3 preparedness actions, (c) Pidgin toggle.
   The model explains; it never sets the score. Say so in the video.
4. **Report card** at `/r/<lat>,<lng>`: score, factor bars, explanation, actions, "check another
   place". OG image for sharing.
5. **Rain context** one-liner from Open-Meteo 7-day forecast for the pin.

Not in scope: ML training, satellite data, accounts, alerts, Nigeria beyond Lagos, mobile app.

## Stack

Next.js (whatever Nexus scaffolds cleanly — 15/16), TypeScript, Tailwind, MapLibre GL, Open-Meteo,
Nominatim, Overpass (precompute only), Fireworks inference API for the explanation (open-weight model;
key server-side), Vercel. Vitest for the scoring engine (10 fixture locations; Lekki Phase 1 must
outrank Ikeja GRA).

## Schedule

**Thu 17 (today, after registration + Nexus setup)**

- Scaffold via Nexus; map + geocode + pin → lat/lng; elevation call working.
- Start the grid precompute script running overnight (bulk bounding-box downloads, cache to JSON).
- Curate hotspots.json (research task — 40 areas, lat/lng, source note each). *Draft done; needs your review.*
- Write the pitch paragraph and the video outline before sleeping. *Drafts done.*

**Fri 18**

- Scoring engine + weights + Vitest fixtures. Report card page. Pidgin/English explanation via Fireworks API.
- Deploy to Vercel by end of day (even ugly). Live URL exists from here on.

**Sat 19**

- Polish: factor bars, OG image, loading/error states, mobile layout, rain one-liner.
- Feature freeze 20:00. Record 2–3 Nexus screen clips for the walkthrough.
- Dry-run the full demo path on three addresses (Lekki Phase 1, Ikeja GRA, Ajegunle). If anything
  breaks, fix only that.

**Sun 20**

- Morning: README (problem, how the score works, data sources, limits, Nexus usage, AI-assistance
  disclosure, setup).
- Afternoon: record the video in your own voice (3–4 min): problem & who it's for → walkthrough +
  Nexus clips → live demo with a real address → "My favorite feature about Fireworks Nexus is…" with
  the example from nexus-log.md.
- Take the two Nexus proof screenshots (Analytics → Usage, then Savings), redact, keep with the entry.
- Submit from the buildathon dashboard by **19:30 WAT**. Keep a timestamped copy of the entry. Confirm
  the confirmation email. Then close the laptop — Chevron is at 10:00.

## Kill switch

Saturday 12:00: if pin → score → explanation doesn't work end to end on the live URL, cut the AI layer
to a templated explanation (no model) and ship the deterministic tool. A working small thing beats a
broken ambitious one under "works end to end".

## Video spine (write before coding)

Lagos floods every year; people learn their street is at risk when the water arrives. Omi answers "how
exposed is this address?" in ten seconds, explains why in plain English or Pidgin, and says what to do
before the rains. The score is transparent and rule-based — elevation, distance to water, built-up
density, known hotspots — and the AI makes it understandable rather than deciding it. Built solo in
three days by a Lagos CS student who did his statistics coursework on exactly this problem, with
Fireworks Nexus driving the coding agent throughout.

## Checklist

- [ ] Registered (Indie, Open-only) with the Nexus email; access email received
- [ ] Nexus running in the coding agent (terminal CLI, open-only routing); nexus-log.md started
- [ ] `.env*` gitignored; Fireworks key server-side only
- [ ] Attribution: © OpenStreetMap contributors, Open-Meteo, Nominatim, map tiles provider
- [ ] Live URL + public repo + video with human voice (AI voiceover = ineligible)
- [ ] Project overview written, ≤ 180 characters
- [ ] Two Nexus proof screenshots (Usage, Savings)
- [ ] AI assistance and non-Nexus work disclosed in README
- [ ] Submitted ≥ 10 h before deadline (by 19:30 WAT Sunday)
