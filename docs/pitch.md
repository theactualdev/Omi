# Omi — pitch

Draft, 17 Dec. Written outside Nexus (see nexus-log.md). Rewrite in your own voice before using.

## Project overview (submission field, limit 180 characters)

> For Lagos residents: type an address, get a transparent flood-risk score from elevation, water,
> density and known hotspots, explained in English or Pidgin with what to do.

(171 characters. The form asks for user, problem, approach.)

## Pitch paragraph

Lagos floods every year, and most people find out their street is at risk when the water is already
at the gate. Omi ("water" in Yoruba) answers one question in about ten seconds: how exposed is this
address? Type an address or drop a pin anywhere in Lagos and you get a score from 0 to 100, the four
things that produced it, and three things to do before the rains. The score is rule-based and open to
inspection: how low the ground is, how close the nearest water is, how built-up the surroundings are,
and whether the area is one that the state government has named as flood-prone. An open-weight model
on Fireworks then explains that result in plain English or Pidgin. The model explains the score; it
never sets it. I built it solo in three days as a Lagos CS student who did his statistics coursework
on this exact problem, with Fireworks Nexus routing my coding agent to open models throughout.

## Things the pitch must not claim

- It is a susceptibility screen, not a flood forecast and not a survey of a property.
- The hotspot list comes from government statements reported in the press, not from an official
  LASEMA or NIHSA dataset. Neither agency publishes a place-level list that I could find.
- "Throughout" in the last sentence is only true for the code. Planning and research on day one were
  done outside Nexus. Say it accurately in the video.
