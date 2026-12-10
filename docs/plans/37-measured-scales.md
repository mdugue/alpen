# 37 · Measured difficulty and traffic, beside the editorial scales

**Status:** in progress ([#113](https://github.com/mdugue/alpen/pull/113)) · **Effort:** S–M · **Depends on:** 04 (profiles),
15 (the detail file) · **Unblocks:** a curator's look at the outliers

## Goal

Two of the four 1–5 scales are about things the data can measure: how hard
a road is and how busy. They stay editorial – principle 3 – but the panel
now shows, beside each, what the data says:

- **Schwierigkeit:** "abgeleitet 4 · Fiets-Index 9,8" – the Fiets index of
  the hardest side, from `data/generated/profiles.json`.
- **Verkehr:** "laut OSM meist Landstraße" – the kind of road OSM takes
  the ascents for, from `data/generated/road-classes.json`. Read, not
  derived: a level computed from it agreed too rarely with the editorial
  one to stand on the scale (below).

## Why now

- Manuel chose it from five ideas (thread "Fünf Ideen für grundlegende
  Verbesserung", 2026-12-09: "Setze 1-3 um").
- `docs/scales.md` has promised it since the scales were written down ("For
  anyone wanting to make this objective …").

## Design

```
profiles.json ─────────────────────────────▶ detail file (profiles) ─▶ measuredDifficulty ─┐
routes.json ─data:roadclass (OSM)─▶ road-classes.json ─roadKind─▶ detail file (roadKind) ──┤
                                         PassModel.sentences.measured ─▶ the rating block ◀┘
```

- **Difficulty** is the Fiets index H²/(D·10) + max(0, (T − 1000)/1000) of
  the net rise, the measure climbbybike ranks by. Its four cuts
  `FIETS_LEVELS = [1, 3, 6, 10.5]` were fitted against the editorial scale
  (`bun run analyze:scales`): over 610 roads the two agree for 63 %, are one
  level apart for 35 % and two or more for 2 %. A floor from the steepest
  kilometre was tried and made it worse (42–54 % equal): `maxKmGradient`
  over the DEM is noisy, so the short walls (Mur de Huy, Muro di Sormano)
  stay the index's known blind spot – which is what the label says.
- **Traffic** samples every stored route at 30 points on Overpass (8 on the
  OSM map API, which answers one point per request), asks for the ways
  within 150 m (`ASK_KM`: the map API returns a way only with a node in the
  box) and takes the class of the nearest within 25 m. The classes map to
  the scale (`CLASS_TRAFFIC`: motorway and trunk 5, primary 4, secondary 3,
  tertiary 2, the rest 1); the panel names the kind the road mostly is, so
  the raw value stays beside the derived one. A class says what a road is
  built for, not how many cars use it on a Sunday in July – another reason
  it stays "abgeleitet". Over the first 124 roads measured (every
  classic and part of fame 3) the level from the classes equals the
  editorial one for 44 %, is one level off for 49 % and two or more for 7 %: the Bonette is a French D road (secondary, 3) with almost no
  cars, the Großglockner a toll road OSM calls tertiary (2) with coaches all
  summer, the Tremola sits beside the Gotthard trunk road. So the panel
  shows the road kind, which is a fact, and keeps the level for
  `analyze:scales`.
- Each entry records a stamp of the route it was sampled from
  (`geometryHash`, the hash the profiles are held to): a re-routed ascent is measured again by the next run, and
  `data:check` warns until it is – the rule `meta.inputs` keeps for routes.
  A point on no road is a miss, not a measurement, and is asked again.
- Both travel in the detail file (`DetailData.roadClasses` beside the
  profiles), so the page payload does not grow.
- `bun run analyze:scales` prints the agreement, the confusion table and the
  roads two or more levels apart – for a curator to look at, not to change
  blindly.
- `data:check` fails on a road-classes key whose route is gone.

## Data

`bun run data:roadclass [--refresh] [--only <slug>] [--min-fame <n>]
[--no-overpass]` asks Overpass once per pass and, once Overpass has failed
in a run (or with `--no-overpass`), the OSM map API once per point
(`osmSource`, `scripts/lib/osm.ts`). On 2026-12-09 Overpass refused every
connection, so the classes were read through the map API at 30 calls a
minute: the classics (fame 4–5) first, then fame 3 as far as the session
lasted.

## Not done

- The road classes of every road: a run on the map API takes hours; the
  rest follows with `bun run data:roadclass` (it resumes) – minutes once
  Overpass answers again. Until then the panel shows the derived traffic
  only where it was measured.
- A filter on either measured scale: the editorial ones stay the filters.
