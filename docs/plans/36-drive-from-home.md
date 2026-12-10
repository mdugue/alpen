# 36 · The drive from home

**Status:** in progress ([#113](https://github.com/mdugue/alpen/pull/113)) · **Effort:** M · **Depends on:** 22 (the filter
bar), 30 (the areas' base towns) · **Unblocks:** sorting areas by distance

## Goal

"Which regions are good in early October" has a second half nobody says out
loud: _that we can reach_. The app knew where every road is, but not how far
it is from the visitor. Now a visitor names where they start – one of forty
cities – and asks for what lies within so many hours by car; every panel
then says how long the drive is.

## Why now

- Manuel chose it from five ideas (thread "Fünf Ideen für grundlegende
  Verbesserung", 2026-12-09: "Setze 1-3 um").
- ORS, already the router for every ascent, answers a whole matrix in one
  request on the same key: forty origins × ~1,150 points is about twenty
  requests of the 500 a day.

## Design

```
data/origins.json (40 cities) ──data:drive (ORS matrix, car)──▶ data/generated/drive-times.json
                                                                   │ one row per origin, minutes per entity key
                          build-detail-assets ─────────────────────▼
                             public/drive/<origin>.<hash>.json   (git-ignored, a year in the cache)
                                                                   │ fetched once an origin is chosen
                     Filters.origin + Filters.maxDrive (hash an, az) ── withinDrive ──▶ every list, the map
                     homeOrigin (localStorage) ── driveText ──▶ the line under the panel's head
```

- **What a time is measured to.** A road at the foot of the nearest of its
  ascents (where the car is parked, and a point the car graph reaches, which
  a car-free top is not), a loop at its start, a town at its centre, an area
  at its nearest base town (`areaDrive`); an area without a base town at its
  centre. Rounded to minutes, shown in steps of five.
- **Honesty.** ORS's car graph without traffic, breaks or waiting at a
  ferry; ferries count. The chip's heading and the panel line say
  "abgeleitet" and "ohne Stau". Hours, not minutes, are what the chip asks
  in.
- **Not part of the page.** Forty rows of ~950 times would ride on every
  prerendered route (principle "what stays a prop travels packed"); one file
  per origin is ~25 KB, asked for when chosen – the map geometry's rule, a
  content-hashed file under `public/`.
- **The chip.** Criterion "Anreise" in the bar's "Wo" group: the cities as
  chips, then the hours (3, 4, 5, 6, 8, 10) with the count each leaves.
  A city chip filters nothing by itself and carries no count; the hours do.
  The token reads "bis 4 h ab München". A link's `an` names one of the forty
  or nothing. It reaches roads, loops, towns and areas alike. While the file is
  on its way the chip filters nothing rather than empty the lists.
- **The origin outlives the chip.** "Standard" and the reset keep it, and
  the last city pressed is remembered (`homeOrigin`), so the panel keeps
  saying how far a place is after the chip is lifted. Only a press writes
  it: an origin a shared link carries is the sender's home.

## Not done

- Sorting the areas by drive time: the areas are ranked by what is rideable
  in the half-month, and a second order needs a place in the list's toolbar.
- The header's sentence names a chosen range but not the drive.
- While an origin's file is on its way (~25 KB) the token already stands
  and the hours chips count without it.
- Any origin but the forty: a free address would need a geocoder and a
  routing call at runtime.

## Acceptance

- [x] `bun run data:drive` writes a row per origin; `data:check` warns about
      a target a row lacks.
- [x] The chip filters all four lists and the map, with counts.
- [x] The panel line names the origin and says "abgeleitet, ohne Stau".
- [x] Unit tests for `lib/drive.ts`, the town list and the hash keys.

## Documentation

`docs/data-pipeline.md` (command, source, file), `docs/architecture.md`
(the third directory of derived files), README, `AGENTS.md`, the German
guide (`how-it-works.md`, glossary).
