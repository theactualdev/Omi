# API hand-tests — Thu 17 Dec 2026

Run by hand with curl. No project code involved. Timings are single calls from this machine.

## Open-Meteo elevation — works, no key

`GET https://api.open-meteo.com/v1/elevation?latitude=6.4478,6.5833,6.4500&longitude=3.4723,3.3500,3.3333`

- 200 in 1.6 s. Returns `{"elevation":[5.0, 37.0, 3.0]}`.
- Several points in one call work (comma-separated lists).
- Lekki Phase 1 = 5 m, Ikeja GRA = 37 m, Ajegunle (Apapa side) = 3 m. The spread is wide enough to
  carry the "Lekki Phase 1 must outrank Ikeja GRA" fixture on elevation alone.
- Values are whole metres. Two low-lying pins can tie, so elevation should not be the only signal there.

## Open-Meteo forecast — works, no key

`GET https://api.open-meteo.com/v1/forecast?latitude=6.4478&longitude=3.4723&daily=precipitation_sum,precipitation_probability_max&forecast_days=7&timezone=Africa/Lagos`

- 200 in 0.6 s. Returns 7 daily values of `precipitation_sum` (mm) and `precipitation_probability_max` (%).
- The response snapped the pin to a grid point at 6.4323, 3.3948 — about 9 km west of the pin. The rain
  one-liner is area-level, not street-level. Word it that way ("around this area").
- December is dry season: this week's totals are 0–0.9 mm. The demo's rain line will be unexciting in
  December; the copy needs a sensible dry-week sentence.

## Nominatim search — works, needs a client name

`GET https://nominatim.openstreetmap.org/search?q=Admiralty+Way+Lekki&format=jsonv2&limit=2&countrycodes=ng&viewbox=2.70,6.70,4.35,6.37&bounded=1`

- 200 in 1.9 s with a descriptive `User-Agent`. Returns `lat`, `lon`, `display_name`, `boundingbox`.
- `viewbox` + `bounded=1` keeps results inside Lagos.
- A long street returns several segments ("Admiralty Way" came back twice, 2 km apart). Show the
  `display_name` and let the pin drag settle the exact spot.
- Usage policy: at most 1 request per second, identify the app in `User-Agent`, show attribution.
  Call it from the server, debounce the search box, and cache results.
- Place names are uneven. See the geocoding notes in `data/hotspots.json`: several Lagos communities
  did not resolve by name.

## Overpass — works, but slow; needs a client name

`POST https://overpass-api.de/api/interpreter` with `data=<query>`

- Without a `User-Agent` header: **406 Not Acceptable**. With one: 200.
- Water within 2 km of the Lekki pin (`way[natural=water]`, `way[waterway]`, `relation[natural=water]`,
  `out count`): 46 features. **39 s.**
- Buildings within 300 m of the same pin (`way[building]`, `out count`): 380. **39 s.**

**What this means for the grid precompute.** A ~1 km grid over the Lagos box is several thousand cells.
Two `around:` queries per cell at ~40 s each would take days, and would hammer a shared public server.
Do this instead:

1. Download water features for the whole Lagos box once (`out geom`), in a handful of tiles.
2. Download building centres (`out center`) tile by tile, with a pause between tiles, saving each tile
   to disk so a failed run resumes.
3. Compute distance-to-water and building counts per grid cell locally from those files.

Building coverage in OSM is uneven across Lagos (dense on the Island and Lekki, patchy in outer areas).
A low count can mean "unmapped", not "open land". Say so in the README limits section.

The 39 s may be server load at that moment rather than query cost. Re-time once before the overnight run.
