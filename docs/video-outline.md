# Omi — video outline

Draft, 17 Dec. Target 3–4 minutes. The rules give no length limit (checked 17 Dec).

**Hard rules from the submission guide**

- A human must speak. An AI-generated voiceover makes the entry ineligible.
- You may speak in your own language.
- Four parts are expected: the problem, the walkthrough, a working demo with a real input and a real
  result, and your favourite Nexus feature.
- Say the sentence "My favorite feature about Fireworks Nexus is…" and finish it with an example from
  this build.

## 1. Problem and who it is for (0:00–0:35)

- Open on one sentence: Lagos floods every year; people learn their street is at risk when the water arrives.
- Who it is for: someone renting or buying, or a family deciding what to do before June.
- One line on you: Lagos CS student, did statistics coursework on this problem.
- On screen: the Omi home page, nothing typed yet.

## 2. What I built and how (0:35–1:35)

- The score is rule-based. Four inputs: ground elevation, distance to nearest water, how built-up the
  area is, and whether the government has named the area as flood-prone.
- Show `config/weights.json` for three seconds: the weights are public.
- The AI layer: an open-weight model on Fireworks writes the explanation and the actions. **Say it
  plainly: "The model explains the score. It never sets it."**
- Nexus: Claude Code connected to Nexus, open-weight models only. Play clip 1 (Nexus status line
  showing which model served a turn).
- Play clip 2: one real moment from `nexus-log.md` (to be chosen Saturday).

## 3. Live demo with a real address (1:35–2:50)

- Type a real Lekki Phase 1 address on the live URL. Show score, factor bars, explanation, actions.
- Toggle Pidgin.
- Drag the pin toward the lagoon: score changes.
- Type an Ikeja GRA address: lower score. Point at the elevation bar (about 37 m against about 5 m).
- Open the shareable report card link in a new tab.
- Read the rain line. In December it will say a dry week; say that this is the dry season.

## 4. Favourite Nexus feature (2:50–3:25)

- "My favorite feature about Fireworks Nexus is …" + the specific example from `nexus-log.md`.
- Do not write this line yet. It has to come from something that actually happened in the build.

## 5. Limits and close (3:25–3:45)

- It is a screening tool, not a forecast. Lagos only. Data: OpenStreetMap, Open-Meteo, state
  government statements.
- Repo and live URL on screen.

## Clips to capture while building

- [ ] Nexus status line naming the model that served a turn
- [ ] One turn where an open model got something right first try (note the model)
- [ ] One turn where it got something wrong and what fixed it
- [ ] Nexus Analytics → Usage page (also needed, redacted, as submission proof)
- [ ] Vitest run with the Lekki-outranks-Ikeja fixture passing
