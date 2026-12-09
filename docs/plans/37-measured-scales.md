# 37 · Measured difficulty and traffic, beside the editorial scales

**Status:** in progress · **Effort:** S–M · **Depends on:** 04 (profiles),
15 (the detail file) · **Unblocks:** a curator's look at the outliers

## Goal

Two of the four 1–5 scales are about things the data can measure: how hard
a road is and how busy. They stay editorial – principle 3 – but the panel
now shows, beside each, what the data says, labelled "abgeleitet":

- **Schwierigkeit:** "abgeleitet 4 · Fiets-Index 9,8" – the Fiets index of
  the hardest side, from `data/generated/profiles.json`.
- **Verkehr:** "abgeleitet 3 · Straßenklasse laut OSM" – the mean OSM road
  class under every side, from `data/generated/road-classes.json`.

## Why now

- Manuel chose it from five ideas (thread "Fünf Ideen für grundlegende
  Verbesserung", 2026-12-09: "Setze 1-3 um").
- `docs/scales.md` has promised it since the scales were written down ("For
  anyone wanting to make this objective …").

## Design

```
profiles.json ───────────────────────────┐
                                         ├─ detail file ─▶ measuredDifficulty / measuredTraffic (lib/measured.ts)
routes.json ─data:roadclass (OSM)─▶ road-classes.json ┘        └─▶ PassModel.sentences.measured ─▶ the rating block
```

- **Difficulty** is the Fiets index H²/(D·10) + max(0, (T − 1000)/1000) of
  the net rise, the measure climbbybike ranks by. Its four cuts
  `FIETS_LEVELS = [1, 3, 6, 10.5]` were fitted against the editorial scale
  (`bun run analyze:scales`): over 610 roads the two agree for 62 %, are one
  level apart for 36 % and two or more for 2 %. A floor from the steepest
  kilometre was tried and made it worse (42–54 % equal): `maxKmGradient`
  over the DEM is noisy, so the short walls (Mur de Huy, Muro di Sormano)
  stay the index's known blind spot – which is what the label says.
- **Traffic** samples every stored route at 30 points (8 on the OSM map API),
  takes the class of the nearest `highway` way within 25 m, and maps it
  (`CLASS_TRAFFIC`: trunk 5, primary 4, secondary 3, tertiary 2, the rest 1).
  A class says what a road is built for, not how many cars use it on a
  Sunday in July – another reason it stays "abgeleitet".
- Both travel in the detail file (`DetailData.roadClasses` beside the
  profiles), so the page payload does not grow.
- `bun run analyze:scales` prints the agreement, the confusion table and the
  roads two or more levels apart – for a curator to look at, not to change
  blindly.
- `data:check` fails on a road-classes key whose route is gone.

## Data

`bun run data:roadclass [--refresh] [--only <slug>] [--min-fame <n>]` asks
Overpass once per pass and, once Overpass has failed in a run, the OSM map
API once per point (`osmSource`, `scripts/lib/osm.ts`). On 2026-12-09
Overpass refused every connection, so the classes were read through the map
API at 30 calls a minute, the classics first.

## Not done

- The road classes of every road: a run on the map API takes hours; the
  rest follows with `bun run data:roadclass` (it resumes) – faster once
  Overpass answers again.
- A filter on either measured scale: the editorial ones stay the filters.
