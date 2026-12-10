# 35 · The opening days of past years, and the state today

**Status:** done ([#110](https://github.com/mdugue/alpen/pull/110)); the South Tyrol source is still open · **Effort:** M · **Depends on:** 04 (the window
rung), 15 (the year computed once), 02 (the entity route's slot) ·
**Unblocks:** roadmap §1 for the other countries

## Goal

"Oft gesperrt" is the strongest word the app says, and until now it rested on
a curated window nobody had measured. For the roads where the record exists,
the window becomes a count: of the days of each half-month, how many the road
was open in the last ten seasons. And for the same roads, the panel says what
the canton reported today.

## Why now

- Manuel chose it from five ideas (thread "Fünf Ideen für grundlegende
  Verbesserung", 2026-12-09: "Setze 1-3 um").
- The record exists in one place, clean: alpen-paesse.ch lists the opening
  and closing day of every Swiss pass with a winter closure since 1992, one
  table per pass, and the state of all of them on one overview page.
- The first comparison (below) showed the curated closings three weeks early
  on average: the app called a road "oft gesperrt" or "Randzeit" in 38
  half-months it was open.

## Design

```
alpen-paesse.ch pass pages ──data:openings──▶ data/generated/openings.json
                                                   │ openingSummary (lib/openings.ts)
                                                   ▼
                     24 shares + opens/closes spread per pass  (PageData.openings)
                                                   │
             passVerdict: share < 0.5 → oft gesperrt, < 0.9 → Randzeit,
             instead of the curated window and the altitude rungs
                                                   │
                         strip · badge · row · panel sentences · season line

alpen-paesse.ch overview ──liveClosures (30 min cache)──▶ the line over the forecast
```

- **Record.** `Pass.alpenPaesse` names the site's page (26 passes, 8 of them
  "ganzjährig offen"). `scripts/build-openings.ts` stores every year the
  table holds; `scripts/lib/openings.ts` parses it (an empty cell is a year
  not yet filled in, a single date is an opening before July and a closing
  from July on).
- **Reading.** `openingSummary` takes the last 10 complete seasons (at
  least 5), a closing day before the opening day running into January.
  `baseReasons` reads the share in place of the window and the altitude
  rungs; the reason ids stay `outside-window` and `window-edge`, so the
  ladder, the words and the grades are untouched, and the sentences say the
  share and the years instead of the curated window.
- **Check.** `bun run analyze:openings` prints the curated window against the
  record. `data:check` warns when a window drifts from the record or a road
  the site keeps open all year carries a window.
- **Today.** `lib/closures.ts` is the second server-only upstream call: the
  overview page, one request for every pass, cached for half an hour, a
  cooldown after a failure, an answer without a single card thrown rather
  than cached. `components/panel/closure.tsx` streams the line into the pass
  route's slot behind `connection()`; it renders nothing on failure.

## The comparison (December 2026)

18 passes × 24 half-months, curated window against the record, both read the
way the heuristic reads them, before the windows were corrected:

| measured ↓ / curated → | closed | edge | open |
| ---------------------- | -----: | ---: | ---: |
| closed                 |    222 |    4 |    0 |
| edge                   |     12 |   10 |    4 |
| open                   |     16 |   22 |  142 |

87 % agreed; the openings were right on average, the closings 1.3
half-months early. The Lukmanier is kept open all year. All 18 windows and
the Lukmanier are corrected to the record in the same change, so
`bun run analyze:openings` now prints 97 % – the rest is the edge
half-months a window of whole half-months cannot draw.

## Acceptance

- [x] `data:openings` writes the record for every pass with `alpenPaesse`;
      the parser is table-tested against excerpts of real pages.
- [x] The strip, the badge and the reason sentences of a pass with a record
      come from the shares; a pass without one is unchanged.
- [x] The season line names the median opening day, its spread and the years.
- [x] `analyze:openings` prints the comparison; `data:check` holds the
      curated windows to the record.
- [x] The live line shows the canton's state, its words, its time and the
      link, for the Swiss passes only, and nothing on failure.
- [x] The privacy page names the new server-side call.

## Risks and open questions

- **The source is a private site.** It publishes what the cantons report; the
  app reads it slowly, credits it in every sentence that uses it and links to
  it. If it objects, the record stays usable (it is the cantons' dates) and
  the live line goes.
- **The late-season bias beyond Switzerland.** The curated closings of the
  Swiss passes were three weeks early. Whether the same curator's habit runs
  through the 300 roads without a record is open; shifting them blindly would
  be a silent data change. Each further record (South Tyrol, Savoie) answers
  it for its own roads.
- **HTML changes.** Both parsers return nothing rather than something wrong;
  the build keeps the old record and the live line disappears.
