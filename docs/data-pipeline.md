# The data pipeline: where every number comes from

Almost nothing in this app is fetched while somebody looks at it. A handful of
scripts ask a handful of hosts once, judge what comes back, and commit the
answers; the site is then built out of files that are already in the
repository. This document is the map of that journey: which host answers which
question, what its answer is called on disk, and which state a single ascent is
in between "somebody typed a coordinate" and "a line is drawn on the map".

Adjacent documents: [`data-model.md`](./data-model.md) says what the fields
_mean_ and how they are validated, [`architecture.md`](./architecture.md) how
the finished files reach the browser, and [`scales.md`](./scales.md) how the
numbers become a verdict. The `curate-data` skill in `.agents/skills/` is the
hands-on procedure for changing source data.

## The whole pipeline in one picture

```mermaid
flowchart TB
  subgraph hand["1 · Curated by hand"]
    P["data/passes.json<br/>tours.json · towns.json · destinations.json<br/>i18n/en/*.json – the English prose"]
  end

  subgraph net["2 · Asked once, by a script"]
    direction LR
    OSM["Overpass / OSM map API<br/>pass nodes · drivable ways"]
    RT["OpenRouteService → OSRM<br/>road geometry"]
    OM["Open-Meteo<br/>elevation DEM · climate archive"]
    WC["Wikimedia Commons<br/>photo metadata"]
  end

  subgraph repo["3 · Committed to the repo"]
    G["data/generated/<br/>summits · routes · routes-meta<br/>rejected · profiles · climate · photos"]
  end

  subgraph build["4 · Built, never committed"]
    MA["public/map/*.geojson<br/>simplified, content-hashed"]
    DA["public/detail/&lt;entity&gt;.&lt;hash&gt;.json<br/>profiles + photos, per entity"]
    PR["prerendered page<br/>lib/data.ts · use cache"]
  end

  subgraph run["5 · Runtime"]
    B["Browser"]
    W["the pass route's forecast<br/>lib/weather.ts · the only live call"]
  end

  P -->|"data:locate<br/>proposes a better point"| P
  P --> OSM --> |"summits.json"| G
  P --> RT -->|"the gate judges<br/>scripts/lib/validate.ts"| G
  G --> OM --> |"profiles · climate"| G
  P --> WC --> |"photos.json"| G
  G --> MA --> B
  G --> DA --> B
  G --> PR --> B
  B --> W -->|"7-day forecast,<br/>cached six hours per point"| B
```

Read it as five holding places. Stage 1 is editorial and the only place a human
writes. Stage 2 is the network, and every request in it is made by a script,
never by a browser. Stage 3 is what the repository carries, which is why a
clone builds the whole app offline. Stage 4 is derived on every `dev` and
`build` and git-ignored, because it is a pure function of stage 3. Stage 5 is
the single exception to all of it: the forecast, which cannot be precomputed
because it is about next week.

### Every script has the same three steps

```mermaid
flowchart LR
  ST["stored state, as a value<br/>read once, validated"] --> P
  FL["flags: only · retry · upgrade"] --> P
  P["plan(state, flags) → jobs<br/>scripts/lib/decide.ts · pure"]
  P --> X["execute(jobs, transport)<br/>scripts/lib/pipeline.ts · scripts/lib/hosts.ts"]
  X --> T{"Transport"}
  T --> LIVE["live: Limiter per host,<br/>Retry-After, budget"]
  T --> FIX["fixture: recorded answers<br/>the whole gate in bun test"]
  X --> A["apply(state, results) → state', report<br/>scripts/lib/decide.ts · pure"]
  A --> W["write · validated"]
  P -.-> CD["data:check · --explain · --status · --pending<br/>views of the same plan"]
```

**Deciding, asking and storing are three separate things.** `plan` reads the
curated data and what is already stored and says which jobs exist and what each
one needs – which routes are missing, which rejections are worth retrying,
which profiles are paid for, which markers hold their road's rides back. It
asks nothing and writes nothing, so every rule in it is a table test
(`scripts/lib/decide.test.ts`). The pipelines then execute those jobs through
one `Transport`, and `afterGate` turns each verdict into the records that
follow from it – including the one that used to be reachable only through a
live run: a router's answer that fails the gate where a route is already
stored leaves that route on the map.

That executing half is `runPipeline` (`scripts/lib/pipeline.ts`), a function of
its arguments rather than the body of a script, so the same three steps run on
recorded answers: `scripts/pipeline.test.ts` takes two passes and a tour
through `plan → execute → apply` against the files in `scripts/fixtures/`,
writes the state into a temporary directory and reads it back through the
schemas `data/generated` is validated with. `data:build` is what is left over –
the command line, the live transport with its budgets, and the lines about the
hosts a run talked to.

Three consequences worth knowing. `data:build --status`, `data:build --pending`
and the report a run prints are three renderings of one plan, so they cannot
disagree about what is missing. `--only` is applied to the plan, so it filters
every job kind and every counter rather than two of nine. And `data:check`
calls the same `plan`: what it says about a key is what the next build will do
with it, not a second derivation of it.

Reading and writing `data/` is one pair as well. `FILES` in `lib/schema.ts`
carries, per file, the schema, where it lives, whether it may be missing and
how it is laid out; `readData`/`writeData` (`scripts/lib/data-files.ts`) are
the only two functions that touch those files. Nothing is written without
being validated first, and what a reader hands back is what the file says –
not the copy zod rebuilt, which would come back in the schema's key order and
reformat a file a run only meant to add one entry to.

## The stages, by command

| Command                                                   | Run it when                                                                                                                       | Asks                                                                                            | Writes                                                                                                       |
| --------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| _(edit by hand)_                                          | a pass, tour or town is added or corrected                                                                                        | –                                                                                               | `data/*.json`                                                                                                |
| `bun run data:locate [slug…]`                             | the gate blocks a pass, or a marker looks wrong                                                                                   | Overpass (or OSM map API), Open-Meteo                                                           | nothing, unless `--apply` moves a coordinate in `data/passes.json`                                           |
| `bun run data:build`                                      | after any source-data change; resumable, skips what is done                                                                       | OSM, ORS/OSRM, Open-Meteo                                                                       | `data/generated/{summits,routes,routes-meta,rejected,profiles,climate}.json`                                 |
| `bun run data:photos`                                     | after adding an entity, or to refresh the slideshow                                                                               | Wikimedia Commons                                                                               | `data/generated/photos.json`                                                                                 |
| `bun run data:openings`                                   | once a year, after the November closures                                                                                          | alpen-paesse.ch, one page per pass with `alpenPaesse`                                           | `data/generated/openings.json`                                                                               |
| `bun run analyze:openings`                                | after `data:openings`, or after editing a Swiss pass's window                                                                     | nothing – offline                                                                               | nothing; prints the curated windows against the record                                                       |
| `bun run data:drive [--only <origin>]`                    | after adding an origin, a road, a loop, a town or an area (`data:check` warns)                                                    | ORS matrix (car), ~20 requests for 40 origins                                                   | `data/generated/drive-times.json`                                                                            |
| `bun run data:roadclass [--only <slug>] [--min-fame <n>]` | after adding a road or re-routing one (`data:check` fails on an orphan)                                                           | Overpass, one query per pass; the OSM map API per point once Overpass fails                     | `data/generated/road-classes.json`                                                                           |
| `bun run analyze:scales`                                  | after `data:roadclass` or a change to the scales                                                                                  | nothing                                                                                         | the agreement and the outliers, printed                                                                      |
| `bun run data:check [--explain]`                          | before every commit that touches data; runs in CI                                                                                 | nothing – offline                                                                               | nothing; prints errors and warnings                                                                          |
| `bun run data:schema`                                     | in the same PR as a change to `lib/schema.ts`                                                                                     | nothing                                                                                         | `data/schema/*.schema.json`                                                                                  |
| `bun run analyze:branches [slug…]`                        | before adding detours: which paved dead ends leave a road and climb?                                                              | Overpass and Open-Meteo elevation, recorded in `scripts/.cache/branches`                        | nothing; prints per road the dead ends that climb, with name, km, gain and whether an entry is there already |
| `bun run scripts/analyze-coverage.ts [slug…]`             | before a curation round: where is a base thin? (`--tours`: what a tour rides over; `--climbs`: every climb on its height profile) | Overpass, OpenTopoData (EU-DEM) for `--climbs`, recorded per query in `scripts/.cache/coverage` | nothing; prints listed roads, candidates and single-sided passes per base and reach band                     |
| `bun run map:glyphs`                                      | only when the font or the glyph ranges change                                                                                     | the Inter release, fontnik                                                                      | `public/map/fonts` (committed)                                                                               |
| `bun dev` / `bun run build`                               | always                                                                                                                            | nothing                                                                                         | `public/map`, `public/detail`, `public/drive`, `public/maplibre` (all git-ignored)                           |

The coverage report is how a candidate becomes an entry: it asks Overpass for
every `mountain_pass` and `natural=saddle` node within `REACH_MAX_KM` of a base
that has a paved road within 300 m, matches them against `passes.json` (a node
within 500 m of a marker is that entry) and prints the rest per reach band,
sorted by elevation. A line in that report is read by a human, who writes the
entry with its four scales, its season and its note, runs `data:locate` on the
point and `data:build` on the rest – nothing is imported. The second run is
offline: the answers are cached, `--refresh` asks again.

A base-centred report has a blind spot: a tour far from every base, or a
climb under the 1000 m floor, is never anyone's candidate. That is how the
Dolomitenradrundfahrt from Lienz came to be missing its Gailbergsattel and
Kartitscher Sattel. `--tours [slug…]` asks the tour's question instead: the
saddles from 600 m within 300 m of each stored tour line that no entry stands
for (`tourCoverage` in `scripts/lib/coverage.ts`). The offline half of it runs
in `data:check`, which warns about every `pass` entry a tour's line crosses
that its `passes` do not name. A tour's climbs are entries, added before the
tour.

Four flags of `data:build` matter often enough to name here: `--status` counts
the backlog and what it costs in Open-Meteo calls, `--only <text>` restricts
the whole run – and every counter with it – to the keys containing that text,
`--retry-rejected` asks again for everything the gate refused (see
[the retry rule](#the-retry-rule): normally nothing has to), and
`--upgrade-osrm` re-routes the car-profile routes once an `ORS_KEY` is
available – all but the rides pinned to OSRM (`router`, below). `scripts/backfill.sh` (`bun run data:backfill`) simply runs
`data:build` in hourly batches until nothing is missing.

The profile follows the surface (plan 27): `profileOf` in
`scripts/lib/validate.ts` asks ORS for `cycling-road` on asphalt and
`cycling-mountain` on gravel and mixed roads, and the mountain profile enters
`meta.inputs`, so setting a surface re-routes the road by itself. The OSRM
fallback is a car profile and will usually refuse a track; the run says so
("Schotter ohne ORS") and the gate rejects what it drives round – a gravel
road needs an `ORS_KEY` or, for the rare road no router carries, curated
geometry, which is not built yet.

The road-cycling graph has a second weakness: where it leaves out a stretch of
a paved road and the road has a way round, it does not answer 404 – it takes
the way round. Mont Cenis from Susa came back at 341 km, the Große Scheidegg
from Meiringen over Interlaken and Grindelwald. So an answer from
`cycling-road` that fails the gate on its geometry (length, start, end) is
asked once more of ORS's everyday graph, `cycling-regular` (`secondGraph` in
`scripts/lib/decide.ts`), before any profile is paid for. Its answer is kept
only when it passes those checks, and `routes-meta.json` records it as
`orsProfile: "cycling-regular"`; the graph is not an input, so it changes no
hash. A rejection from before this rule stays where it is until
`--retry-rejected --only <slug>` asks again.

Neither graph is right everywhere, and the gate cannot always tell: a detour
inside the length limit that ends at the marker with its top in the last
quarter passes.
The Colle di Sampeyre came back 24 km along the ridge from Stroppo and 12.8 km
up a track from Sampeyre, both inside the limits, while OSRM's car route took
the road on both sides. For those rides the curator pins the router on the
ascent (`router: { use: "osrm", note }`, `docs/data-model.md`): ORS is never
asked for it, the car route is final rather than provisional – its profile is
paid for at once, `--upgrade-osrm` leaves it alone and `data:check` asks for
no renewal – and the pin enters `meta.inputs`, so setting or lifting it
routes the ride again. A re-route that brings back the very geometry already
stored keeps the profile stored with it; that holds for every changed
question (a `check`, an elevation), not only for the pin.

## Where the facts come from

Every host in stage 2, what it is good at, and what it cannot do. Nothing here
is asked at runtime.

Every request a script makes goes through one seam. `scripts/lib/hosts.ts`
holds one function per question – `ors.route`, `ors.matrix`, `osrm.route`,
`openMeteo.elevation`, `openMeteo.archive`, `overpass.query`, `osmMap.bbox`,
`commons.geosearch`, `commons.search`, `commons.thumbnail`, `github.release` –
and each composes its URL, names the weight the host bills and parses the
answer with a zod schema, so a host's address and its answer shape exist in
that file and nowhere else – the shapes the pure modules measure and rank on
are inferred from those schemas. A row of an answer that cannot be read is
skipped rather than taken for the whole answer: a relation among the OSM nodes
and ways, a Commons file whose image info has no size. The function takes a
`Transport` (`scripts/lib/transport.ts`): the live one keeps a pacer per host
from the `HOSTS` table – the gap, the Open-Meteo budget, `Retry-After`, the
words that say a quota is spent – and is the only `fetch` under `scripts/`;
the fixture one answers from recorded files (`<dir>/<host>/<hash>.json`, keyed
by method, URL and body), and is both the coverage report's cache and what
runs the whole gate offline in `bun test` (`RECORD_FIXTURES=1` refreshes those
answers from the hosts in one run).
`scripts/lib/osm.ts` sits on the same seam and decides between Overpass and
the map API.

| Source                                        | Abbreviation                                                                                                                    | Answers                                                                      | Format                     | Key / limit                                     | Strong at                                                                                          | Weak at                                                                                                                                                                                                         |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- | -------------------------- | ----------------------------------------------- | -------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **The curator**                               | –                                                                                                                               | name, rating, season, tags, ascent starts                                    | JSON by hand               | –                                               | judgement no dataset has: beauty, fame, traffic, why a town is worth a week                        | one person's opinion, and no check can catch a wrong 4                                                                                                                                                          |
| **OpenRouteService**                          | ORS                                                                                                                             | the road from an ascent start to the pass                                    | GeoJSON `LineString`       | `ORS_KEY`, free: 2 000/day, 40/min              | a genuine **road-cycling** profile: takes the Tremola cobbles, the Finestre gravel, car-free roads | 404s on roads its graph rejects, or routes round them (Mont Cenis from Susa: 341 km); a spent daily quota stops it mid-run                                                                                      |
| **Open Source Routing Machine** (demo server) | OSRM                                                                                                                            | the same question, car profile                                               | JSON, coordinate list      | no key, 1 request/s, fair use                   | always there, no key, good enough for most alpine roads                                            | a car profile cuts corners a cyclist does not and refuses car-free roads → marked `osrm` in `routes-meta.json` and upgraded later                                                                               |
| **Open-Meteo Elevation**                      | uses the Copernicus DEM (digital elevation model), GLO-90 ≈ 90 m grid                                                           | the height of up to 100 coordinates at once                                  | JSON array                 | no key, weighted quota (see below)              | one request per elevation profile; consistent worldwide                                            | grid noise of a few metres (hence 10 m gain smoothing and an 80 m gate); ~100 billed calls per profile                                                                                                          |
| **Open-Meteo Archive**                        | the default model "Best Match": ERA5 and ERA5-Land, from 2017 ECMWF IFS, blended; 2015–2024                                     | daily max/min temperature, snowfall, precipitation, mean snow depth          | JSON series                | no key, ~261 calls per pass                     | ten full years in one request, height-corrected to the pass elevation                              | a 9–25 km grid cannot see a single saddle; `snowfall_sum` is fresh snow, not snow lying on the road                                                                                                             |
| **Open-Meteo Forecast**                       | –                                                                                                                               | the next 7 days at one point: a summit, an ascent's start, a town            | JSON                       | no key, 10 000 calls/day shared with the above  | the only thing the app cannot precompute                                                           | the one quota a visitor can spend – hence the six-hour cache per point and the cooldown                                                                                                                         |
| **Overpass API**                              | –                                                                                                                               | `mountain_pass` / saddle nodes near a point, drivable ways under it          | JSON (Overpass elements)   | no key, fair use                                | one request covers a batch of 25 points; filtering happens on the server                           | a single host with no SLA – when it is down, curation stops, which is why there is a fallback; a query past its `[timeout:…]` answers 200 with a `remark` and no elements, which `hosts.ts` turns into an error |
| **OSM map API**                               | OSM = OpenStreetMap                                                                                                             | everything inside a bounding box                                             | JSON (`/api/0.6/map.json`) | no key, fair use                                | it is openstreetmap.org itself: "OSM is down" and "curation is down" become the same outage        | one request per point, megabytes where Overpass sends kilobytes, 400 when the box is too full                                                                                                                   |
| **Wikimedia Commons API**                     | –                                                                                                                               | photos within 2–2.5 km, author, licence, file page, thumbnail URL            | JSON (`action=query`)      | no key, descriptive User-Agent, serial requests | free, licensed, already rendered on a CDN – no binary enters the repo                              | no editorial eye: signs and maps have to be filtered by name and ranked out; 429s under load; only a fixed ladder of widths                                                                                     |
| **alpen-paesse.ch**                           | –                                                                                                                               | the opening and closing days of the Swiss passes since 1992; the state today | HTML pages                 | no key, a private site; paced, ~25 pages a run  | what the cantons actually did, year by year – the record the curated window is checked against     | Swiss passes only; an HTML table can change without notice (the parser returns null and the run keeps the old record); the live state is read at runtime by `lib/closures.ts`, the only source here that is     |
| **OpenFreeMap**                               | vector tiles in the OpenMapTiles schema, built from OSM                                                                         | the basemap under everything                                                 | PBF vector tiles           | no key                                          | free, no key, planet-wide, and the app paints it in its own palette                                | no SLA and no support; the schema is what it is                                                                                                                                                                 |
| **AWS Terrain Tiles**                         | Terrarium (elevation encoded in the RGB channels of a PNG)                                                                      | the hillshade                                                                | PNG raster tiles           | no key                                          | relief for free, at every zoom                                                                     | a raster: it cannot follow the colour scheme the way the vector layers do                                                                                                                                       |
| **Raster alternatives**                       | OSM standard · OpenTopoMap · CyclOSM · Esri World Topo & Imagery · Thunderforest Outdoors · MapTiler Outdoor · Waymarked Trails | optional base layers in the layer popover                                    | PNG/JPEG raster tiles      | keys only for Thunderforest and MapTiler        | familiar cartography, satellite imagery                                                            | no dark mode, no palette control; two of them need a key that the deployment may not have                                                                                                                       |
| **Inter** (rsms/inter release)                | SDF = signed distance field, the atlas format MapLibre draws text from                                                          | the map's own glyphs                                                         | PBF glyph ranges           | –                                               | map and panels share one face; no font server to wait for                                          | rasterised ahead of time, so a new range means running `map:glyphs` again                                                                                                                                       |

Links out to quaeldich.de, Komoot, Google Maps and OpenStreetMap appear in the
detail panel, but nothing is ever fetched from them: they are destinations for
the reader, not sources for the app.

## What ends up on disk

| File                                 | Key                                   | Written by            | Format                                 | In git | Read by                                    |
| ------------------------------------ | ------------------------------------- | --------------------- | -------------------------------------- | ------ | ------------------------------------------ |
| `data/passes.json`                   | `slug`                                | a human               | array of `Pass`                        | yes    | everything                                 |
| `data/tours.json`                    | `slug`                                | a human               | array of `Tour`                        | yes    | everything                                 |
| `data/towns.json`                    | `slug`                                | a human               | array of `Town`                        | yes    | everything                                 |
| `data/destinations.json`             | `slug`                                | a human               | array of `Destination`                 | yes    | the areas, `data:check`                    |
| `data/i18n/en/*.json`                | `slug`                                | a human               | the prose fields, in English           | yes    | the English pages, `data:check`            |
| `data/generated/summits.json`        | `<pass-slug>`                         | `data:build`          | `{ dem, roadDist, lat, lon }`          | yes    | the gate, `data:check`, `data:locate`      |
| `data/generated/routes.json`         | `<pass-slug>:<i>`, `tour:<tour-slug>` | `data:build`          | `[lat, lon][]`                         | yes    | map assets, profiles, `data:check`         |
| `data/generated/routes-meta.json`    | as `routes.json`                      | `data:build`          | `{ source, fetchedAt, inputs }`        | yes    | the retry rules, `data:check`              |
| `data/generated/rejected.json`       | as `routes.json`                      | `data:build`          | reasons + measured values + `inputs`   | yes    | the retry rules, `data:check`, the curator |
| `data/generated/profiles.json`       | `<pass-slug>:<i>`                     | `data:build`          | `dist`, `ele`, gain, gradients         | yes    | detail assets, valley heights              |
| `data/generated/climate.json`        | `<pass-slug>`                         | `data:build`          | 24 half-months × 5 values              | yes    | the status heuristic, the climate chart    |
| `data/generated/photos.json`         | `pass-<slug>` · `tour-…` · `town-…`   | `data:photos`         | URL, author, licence, blur data URI    | yes    | detail assets                              |
| `data/generated/openings.json`       | `<pass-slug>`                         | `data:openings`       | per year `[opens, closes]` as MM-DD    | yes    | the status heuristic, the season line      |
| `data/origins.json`                  | `slug`                                | a human               | the 40 cities a drive starts from      | yes    | the drive chip, the panel line             |
| `data/generated/drive-times.json`    | `<origin-slug>` → entity key          | `data:drive`          | minutes by car, `null` without a road  | yes    | `public/drive`                             |
| `data/generated/road-classes.json`   | ascent key (`slug:i`)                 | `data:roadclass`      | sampled points per OSM road class      | yes    | the detail file, the derived traffic       |
| `data/schema/*.schema.json`          | –                                     | `data:schema`         | JSON Schema                            | yes    | the editor                                 |
| `public/map/routes.<hash>.geojson`   | –                                     | `build-map-assets`    | GeoJSON, simplified to 5 m             | no     | MapLibre                                   |
| `public/map/style-{light,dark}.json` | –                                     | `build-map-style`     | MapLibre style                         | no     | a style editor, not the app                |
| `public/map/fonts/**`                | –                                     | `map:glyphs`          | SDF glyph ranges                       | yes    | MapLibre                                   |
| `public/detail/<entity>.<hash>.json` | –                                     | `build-detail-assets` | profiles + photo metadata              | no     | the detail panel                           |
| `public/drive/<origin>.<hash>.json`  | –                                     | `build-detail-assets` | one origin's row of `drive-times.json` | no     | the drive chip, the panel line             |

The rule behind the "In git" column: a file is committed when producing it
costs an API call, and derived when producing it costs only CPU. That is why
`routes.json` is in the repository and the simplified GeoJSON next to it is
not.

The four rows under `public/` whose name carries a content hash follow one rule,
written down once in `lib/derived-file.ts`: the name is the stem, eight hex
digits of the SHA-256 of the body and the extension. The same value carries the
pattern the build script prunes by and the path rule `next.config.ts` caches for
a year, because the three have to describe the same set of names – a header that
promises immutability to a name the pruner may replace is a stale file nobody
can clear.

## The life of one ascent

An ascent is one entry in a pass's `ascents` array, and it travels through the
build as one key (`<pass-slug>:<index>`). These are the states it can be in;
`bun run data:build --status` counts how many keys sit in each.

```mermaid
stateDiagram-v2
  [*] --> Curated: a coordinate pair<br/>in passes.json

  Curated --> SummitBlocked: the pass point is off<br/>(DEM &gt; 80 m or &gt; 100 m from a road)
  SummitBlocked --> Curated: data:locate --apply,<br/>or a hand-fixed coordinate
  Curated --> Pending: the pass point checks out

  Pending --> Routed: ORS answers<br/>(OSRM when its quota is gone)
  Routed --> Rejected: the gate refuses<br/>length · start · end · summit
  Routed --> Stored: the gate accepts

  Rejected --> Pending: inputs changed, a limit moved,<br/>a check was set, or --retry-rejected
  Rejected --> [*]: stays out of the map<br/>and costs no profile

  Stored --> Profiled: ~100 Open-Meteo<br/>elevation calls
  Profiled --> Rejected: the profile checks fail<br/>(top height, peak position, gain)
  Profiled --> Published: map assets · detail assets · prerender

  Stored --> Pending: the marker or the start moved<br/>(meta.inputs no longer matches)
  Published --> Pending: same
  Stored --> Pending: it is an OSRM route, not pinned,<br/>and --upgrade-osrm runs
```

### The retry rule

Two of those arrows are the ones that are easy to get wrong, and this is the
one place they are written down – the skill, [`data-model.md`](./data-model.md)
and `scripts/backfill.sh` point here rather than paraphrasing, because a rule
told five times is a rule that will be told wrong once.

- **A route is pending when its question changed, not only when it is
  missing.** `meta.inputs` hashes what the route was fetched _for_ – the
  ascent's start, the marker, its elevation, its `check`, the routing profile
  of an unpaved road and a pinned `router`. Move a coordinate and
  the hash stops matching, so the next `data:build` routes it again by itself
  instead of leaving a geometry that ends at the old marker.
- **A rejection is retried exactly when the outcome could differ**: its inputs
  changed, or its stored metrics would pass today's limits (because a limit
  moved or an `ascent.check` was added). Otherwise the router would give the
  same answer and the run would only rewrite a timestamp.

Both follow from the same idea: a request is worth making when its answer could
be different. So **fixing a coordinate needs nothing but `bun run data:build`**
– the retry happens by itself. `--retry-rejected` is for the one case the rule
cannot see, the router's own map data having moved, and it is the only reason
to reach for it.

A tour (`tour:<slug>`) runs through the same states, measured against the tour
limits instead of the ascent limits, and earns no elevation profile. A pass's
`summits.json` entry is a state above all of this: while it fails, every ascent
of that pass stays blocked, which is the whole point – a marker that is 300 m
out in height is not on the road, and every route to it would end short and
every profile paid for it would be wasted.

## What a run costs

Routing is effectively free: ~180 ORS requests for the whole dataset against
2 000 a day. Open-Meteo is the constraint, and it bills weighted **calls**
rather than requests – one call per location per 14 days per 10 variables:

| Request                         | Weighted calls | Fits in one free hour (5 000) |
| ------------------------------- | -------------- | ----------------------------- |
| One elevation profile (100 pts) | ~100           | ~45 after the default budget  |
| One climate series (10 years)   | ~261           | ~19                           |
| One 7-day forecast              | 1              | –                             |

`OPEN_METEO_BUDGET` (default 4 500) stops a run before the hourly window does;
whatever is left is picked up by the next one. `scripts/backfill.sh` drains a
large backlog in hourly batches, and `.github/workflows/refresh-data.yml` runs
the same thing on a push to `data/*.json` and commits the result. There is
deliberately no schedule on that workflow: nothing in the pipeline is
time-varying – the climate window is frozen at 2015–2024 – so a cron could
structurally never find work once the backlog is drained.

The forecast is the one quota a visitor can spend, and the arithmetic that
keeps every road inside the free tier is in
[`architecture.md`](./architecture.md#the-one-dynamic-route-lives-inside-a-free-tier-and-the-numbers-are-in-the-file).

## Where to look when something is wrong

| Symptom                                          | Look at                                                                                                                                                                              |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| A pass has no line on the map                    | `rejected.json` for its key, then `bun run data:check --explain`                                                                                                                     |
| `data:check` errors on a stored route            | the route was hand-edited or a limit moved; re-measure with `--explain`, then `data:build`                                                                                           |
| Every ascent of one pass is missing              | the summit gate: `summits.json`, then `bun run data:locate <slug>`                                                                                                                   |
| A route looks like a car detour                  | `routes-meta.json` says `osrm`; re-run with `ORS_KEY` and `--upgrade-osrm` – unless the ascent is pinned to OSRM (`router`)                                                          |
| Profiles are missing after a successful run      | the Open-Meteo budget ran out – `--status`, then run again or use `data:backfill`                                                                                                    |
| The climate chart is empty for a new pass        | `climate.json` has no entry yet; one run costs ~261 calls                                                                                                                            |
| An unpaved road is never "gesperrt"              | its series has no `coverPct` (`data:check` counts it); the next `data:build` asks the archive again for every unpaved road without it (`lacksClimate`), a paved one keeps its series |
| A photo is wrong or missing                      | `bun run data:photos --only <slug> --refresh`                                                                                                                                        |
| The map draws nothing at all after a fresh clone | `public/map` is git-ignored; `bun dev` regenerates it                                                                                                                                |

## Glossary

| Term             | Means                                                                                                                     |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------- |
| **ORS**          | OpenRouteService – the router with a road-cycling profile                                                                 |
| **OSRM**         | Open Source Routing Machine – the public demo server, car profile, used as the fallback                                   |
| **OSM**          | OpenStreetMap – the map database both routers and Overpass are built on                                                   |
| **Overpass**     | a query API over OSM data; asks for elements matching a filter inside a radius                                            |
| **DEM**          | digital elevation model – a height grid. Here: Copernicus GLO-90 via Open-Meteo, and Terrarium tiles for the hillshade    |
| **Best Match**   | Open-Meteo's default archive model: the ECMWF reanalyses ERA5 (~25 km) and ERA5-Land (~11 km), from 2017 ECMWF IFS (9 km) |
| **The gate**     | `scripts/lib/validate.ts` – measures a geometry, judges it against `LIMITS`, and decides `routes.json` or `rejected.json` |
| **`inputs`**     | a hash of what a stored route was fetched for; a mismatch makes it as pending as a missing route                          |
| **Half-month**   | the app's unit of time. `10` = early October, `10.5` = late October, 24 in a year                                         |
| **Content hash** | the file name of a derived asset is a hash of its content, so it can be cached forever and can never go stale             |
| **SDF**          | signed distance field – how MapLibre stores glyphs so labels stay sharp at any size                                       |
| **PBF**          | protocol-buffer binary format – vector tiles and glyph ranges                                                             |
