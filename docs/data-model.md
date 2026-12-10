# Data model

All types come from [`lib/schema.ts`](../lib/schema.ts): the zod schemas there
are the single description of every file in `data/`, and
[`lib/types.ts`](../lib/types.ts) only re-exports the inferred types under
their established names. Source data is maintained by hand; derived data
comes from `scripts/build-data.ts`.

This document says what the fields **mean**.
[`data-pipeline.md`](./data-pipeline.md) says where they **come from** – which
host answers which question, what each command writes, and the states a route
travels through between a typed coordinate and a line on the map.

## How the schemas are used

```mermaid
flowchart LR
  S["lib/schema.ts<br/>zod schemas"] --> T["lib/types.ts<br/>z.infer, same names"]
  S --> C["scripts/check-data.ts<br/>safeParse + cross references"]
  S --> B["scripts/build-data.ts<br/>validate before write"]
  S --> D["lib/data.ts<br/>parse at build time"]
  S --> J["data/schema/*.schema.json<br/>bun run data:schema"] --> E["editor completion<br/>and red squiggles"]
```

- `bun run data:check` parses every file with `safeParse` and prints
  path-qualified errors (`passes.json › [12].season.closes: …`), then runs
  the cross-reference checks (tour → pass slugs, aliases, routes and profiles
  present). It also verifies that the hand-maintained files are in canonical
  form (`JSON.stringify(data, null, 1)` plus a trailing newline) and that
  the JSON Schema files are current.
- `lib/data.ts` parses the files once when the server module loads, so a
  broken file fails `next build` rather than the UI.
- `scripts/build-data.ts` validates every generated file before writing it.
- `bun run data:schema` emits `data/schema/*.schema.json`; `.vscode/settings.json`
  maps the data files to them, which gives completion and red squiggles in
  the editor. Regenerate them in the same PR that changes `lib/schema.ts`.

Only server and script code imports `lib/schema.ts`; components import the
types from `lib/types.ts` so zod never reaches the client bundle. The fixed
vocabularies (regions, countries, road types, road and town labels) live in
`lib/regions.ts`, which both sides share.

## Source data (hand-maintained)

### `data/passes.json`

```jsonc
{
  "slug": "col-du-galibier", // stable, derived from the name; umlauts → ae/oe/ue
  "surface": "asphalt", // asphalt | gravel | mixed – picks the routing profile and the closing rung
  "name": "Col du Galibier",
  "aliases": ["Galibier"], // optional: other spellings people search for
  "country": "FR", // COUNTRIES in lib/regions.ts; "CH/IT" for border passes
  "region": "Westalpen", // REGIONS in lib/regions.ts; the range follows from it, see below
  "type": "pass", // required: pass | spur | climb | plateau | balcony | valley
  "tags": ["panorama", "toll"], // optional: editorial labels in ROAD_TAGS order, see below
  "lat": 45.064,
  "lon": 6.408,
  "elevation": 2642, // the height of the marker, not "the summit"
  "roadSummit": true, // only on a pass: highest asphalt, no mountain_pass node in OSM
  "branchOf": "grossglockner-hochalpenstrasse", // only on a spur that is a detour off another road, see below
  "classicAscent": "18 km, 6,9 % ab Valloire (34 km via Télégraphe)",
  "beauty": 5,
  "fame": 5,
  "difficulty": 5,
  "traffic": 2, // 1–5, see scales.md
  "season": { "opens": 6, "closes": 10.5 }, // half-months; null = cleared year-round
  // "alpenPaesse": "furkapass" – optional, Swiss passes only: the slug on alpen-paesse.ch;
  // its record of past seasons replaces the window above, see openings.json
  "note": "…", // one or two sentences of editorial commentary
  "ascents": [
    { "from": { "lat": 45.165, "lon": 6.43 }, "label": "Valloire (Nord)" },
  ],
}
```

An ascent (or a tour) may carry a `check` object that widens a limit of the
route quality gate for that entry alone – only the limits its own validator
reads – with a mandatory `note` saying why:

```jsonc
"ascents": [{
  "from": { "lat": 47.446, "lon": 12.392 }, "label": "Kitzbühel",
  "check": { "maxTopDelta": 420, "note": "Straße endet am Alpenhaus unter dem Gipfel" }
}]
```

An ascent may also name its router. Where OpenRouteService takes another
road than the one the ascent means – over a ridge, down a track – and the
detour still passes the gate, `router` pins the ride to OSRM, again with a
mandatory `note` saying what ORS takes instead:

```jsonc
"ascents": [{
  "from": { "lat": 44.507, "lon": 7.127 }, "label": "Stroppo",
  "router": { "use": "osrm", "note": "ORS fährt 24 km über den Grat" }
}]
```

The build then never asks ORS for that ride, the car route is not an upgrade
candidate, and `data:check` asks for no renewal; the pin enters
`meta.inputs`, so setting or lifting it routes the ride again by itself
([the stages](data-pipeline.md#the-stages-by-command)).

The other way round, `"use": "cycling-regular"` keeps ORS but asks its
everyday cycling graph: for a road bikes may ride that the road-cycling
graph routes round, because OSM maps it as a cycleway without cars – the
Muro di Sormano, which both the road graph and OSRM leave for a 5.7 km detour
on the SP44. A tour takes the same `router` for its whole line (the
Lombardia loop over the Muro).

`season.maintained: true` marks managed toll roads (Grossglockner, Timmelsjoch,
Nockalm …). They are cleared of snow and therefore get no elevation penalty in
the status heuristic.

#### Region and range

`region` is one of a fixed list, and one level above it sits the **range**
(`RANGES` in `lib/regions.ts`, plan 25). The range is a function of the
region – `rangeOf("Westalpen")` is `"Alpen"` – so no data file carries it and
every generated key stays as it is; what the level buys is a word the search
knows, the "Gebirge" chip, and a town's place: a town has no region of its
own and takes the range of the nearest road in its reach (`townRanges`,
`lib/nearby.ts`).

| Range           | Regions                                       | Label (UI)                      |
| --------------- | --------------------------------------------- | ------------------------------- |
| `Alpen`         | Westalpen, Zentralalpen, Ostalpen, Dolomiten  | Alpen                           |
| `Vogesen`       | Vogesen                                       | Vogesen                         |
| `Jura`          | Jura                                          | Jura                            |
| `Pyrenäen`      | Pyrenäen                                      | Pyrenäen                        |
| `Erzgebirge`    | Erzgebirge                                    | Erzgebirge                      |
| `Schwarzwald`   | Schwarzwald                                   | Schwarzwald                     |
| `Mallorca`      | Mallorca                                      | Mallorca                        |
| `Zentralmassiv` | Zentralmassiv                                 | Zentralmassiv                   |
| `Harz`          | Harz                                          | Harz                            |
| `Thüringen`     | Thüringen, Rhön                               | Thüringer Wald und Rhön         |
| `Bayerwald`     | Bayerwald, Böhmerwald                         | Bayerischer Wald und Böhmerwald |
| `Korsika`       | Korsika                                       | Korsika                         |
| `Kanaren`       | Teneriffa, Gran Canaria, La Palma             | Kanaren                         |
| `Nordspanien`   | Asturien, Kantabrien                          | Asturien und Kantabrien         |
| `Andalusien`    | Sierra Nevada, Almería                        | Sierra Nevada und Almería       |
| `Apennin`       | Abruzzen, Latium, Toskana, Marken             | Apennin                         |
| `Sizilien`      | Ätna, Nordsizilien, Westsizilien              | Sizilien                        |
| `Ardennen`      | Ardennen                                      | Ardennen                        |
| `Riesengebirge` | Riesengebirge, Jeschken und Isergebirge       | Riesengebirge                   |
| `Tatra`         | Hohe Tatra, Podhale, Westtatra, Niedere Tatra | Tatra                           |

A new range is a vocabulary edit: its name in `RANGES`, its regions in
`RANGE_REGIONS`, its label and hint in `vocab.range` of both message files,
and its box in
`RANGE_BOUNDS`. `data:check` accepts the new region from that moment. The
"Gebirge" chip group only shows once two ranges hold a road, and a range's
chip frames the box around its roads (`rangeBounds`, `lib/map-assets.ts`).

**Coordinates are guarded per range.** `LatLon` used to be one box around
the Alps (43–49° N, 4–16° E), a typo guard so a swapped pair or a missing
digit failed the schema instead of landing a pass in the sea. A box wide
enough for the Pyrenees too would catch nothing, so the guard moved into
`RANGE_BOUNDS` (plan 26): a road's marker and every ascent's `from` and `to`
have to lie inside the box of its own range, a tour's passes have to share
one range and its waypoints lie in that range's box (`data:check`), and a
town is held to the union only – its range comes from reach. Neighbouring
boxes overlap (the Vosges, the Jura and the Black Forest lie inside the
Alps' box), so the guard catches a road filed hundreds of kilometres off and
a coordinate typed into the sea, not a Black Forest road filed as
"Vogesen". What a second range does to the
first screen is the map's business (`docs/map-rendering.md`, "The map opens
on the home range"). `COUNTRIES` carries `ES` and `AD` for the Spanish and
Andorran side and `CZ` for the Czech side of the Ore Mountains; the pair form (`FR/ES`) works as it always has.

#### What kind of road it is, and what riding it is like

Not every entry is a pass in the strict sense, and "how it deviates from a
pass" was never able to say what it is instead. Two axes do (plan 14). They
are independent of each other and of `maintained`:

```mermaid
erDiagram
  ROAD {
    string slug
    enum type "pass | spur | climb | plateau | balcony | valley"
    list tags "panorama, glacier, gorge, reservoir, forest, carfree, toll, hairpins, cobbles, tunnels, race"
    enum surface "asphalt | gravel | mixed"
    bool roadSummit "technical, only on a pass: no mountain_pass node"
    string branchOf "only on a spur: the road it is a detour from"
    list ascents "from, label – plus to, km for a traverse"
  }
  GATE {
    limits ascent "pass, spur, climb: climbs to the marker"
    limits traverse "plateau, balcony, valley: measured as a tour"
  }
  ROAD ||--|| GATE : "measured by type"
```

**`type`** is topology: how the road lies in the terrain. Single-valued,
required on every entry, and it decides how the route quality gate measures
it. The rule is operational, not aesthetic: if the ascents climb to the
entry's own point it is a `pass`, a `spur` or a `climb`; if the ride is the
traverse itself it is one of the other three.

| `type`    | Label (UI)   | What it is                                                                                                                                                                                                                                                                                               | Examples                                             |
| --------- | ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| `pass`    | Pass         | a crossing: up one side, down another                                                                                                                                                                                                                                                                    | Stilfser Joch, Galibier, Nockalmstraße               |
| `spur`    | Stichstraße  | a climb to a point where the road ends                                                                                                                                                                                                                                                                   | Tre Cime, Ötztaler Gletscherstraße, Kitzbüheler Horn |
| `climb`   | Steige       | a climb onto a plateau or a ridge, where the road carries on: neither a saddle nor a dead end (plan 34)                                                                                                                                                                                                  | Albaufstiege, Klínovec from Jáchymov                 |
| `surface` | Belag        | what it is rolled on (plan 27) – not a type, the second axis: `asphalt`, `gravel`, or `mixed` for asphalt with a gravel stretch a road bike cannot take; it picks the routing profile and, unpaved, the snow cover as the closing rung (`docs/scales.md`); a loop carries at least what its roads demand | Assietta `gravel`, Finestre `mixed`                  |
| `plateau` | Höhenstraße  | stays up instead of crossing once: high road, plateau                                                                                                                                                                                                                                                    | Zillertaler Höhenstraße, Seiser Alm, Ritten          |
| `balcony` | Balkonstraße | cut into a wall, no summit the ride aims at                                                                                                                                                                                                                                                              | Combe Laval, Gorges de la Bourne, Gorges du Cians    |
| `valley`  | Talstraße    | a quiet dead-end valley, little gradient                                                                                                                                                                                                                                                                 | Vallée de la Clarée, Val Ferret, Sertigtal           |

A `spur` cannot be crossed, so `data:check` warns when a tour lists one –
unless a `permanent` rides up to a checkpoint on the top and back down, which
a waypoint on the spur's marker says – and the detail panel
says so under "Auffahrten". The three traverse types carry
`to` and `km` on every ascent and are measured against the tour limits; a
`pass`, `spur` or `climb` ascent must not carry them (see the `curate-data` skill).

**`tags`** is character: what riding the road is like. Multi-valued,
optional, editorial in the exact sense of the town labels – what a planner
notices, not counted facts. Nothing the data already measures belongs here:
steepness, length, altitude and a border crossing are numbers and stay
numbers. The array is stored in the order of `ROAD_TAGS` below, because that
is the order it is drawn in: the badges in the panel and the strip of glyphs
in the sidebar row both follow the array, so a hand-sorted entry shows up as
a differently sorted row.

| Tag         | Label (UI)        | Given when                                                                               |
| ----------- | ----------------- | ---------------------------------------------------------------------------------------- |
| `panorama`  | Panoramastraße    | the road was built for the view and says so in its name or its layout                    |
| `glacier`   | Gletscherstraße   | ends at or runs along a glacier                                                          |
| `gorge`     | Schlucht          | a significant stretch runs through a gorge or canyon                                     |
| `reservoir` | Stausee           | the road exists because of a dam and ends at or along the lake                           |
| `forest`    | Waldstraße        | almost entirely in the woods: shade in July, no view                                     |
| `carfree`   | Autofrei          | closed to cars, at least on fixed days (say which in `note`)                             |
| `toll`      | Maut              | a fee is charged; whether bikes pay goes into `note`                                     |
| `hairpins`  | Kehrenbauwerk     | the hairpins are a monument in themselves (Tremola, Vršič, San Boldo)                    |
| `cobbles`   | Pflaster          | a cobbled stretch – Tremola, Vršič – changes the tyre, not the bike; gravel is `surface` |
| `tunnels`   | Tunnel & Galerien | unlit tunnels or galleries a rider has to plan for                                       |
| `race`      | Rennstrecke       | a grand tour or a classic raced over it, documented – never guessed from a profile       |

`toll` and `season.maintained` are independent: maintained means cleared, toll
means paid for. The Großglockner is both, the Simplon is cleared and free, a
car-free spur is neither. Nothing derives one from the other.

`branchOf` marks a `spur` that is a detour off another entry rather than a
climb of its own: the Edelweißspitze and the Kaiser-Franz-Josefs-Höhe off the
Großglockner Hochalpenstraße. Its ascents start at the junction on the trunk,
so its route, profile and gate checks are the detour alone, while the trunk's
own ascents stay the climb to the junction. The branch is an entry like any
other – marker, season, scales, climate, status, photos, a line on the map –
and the link is read in the panel only: the trunk lists its detours under its
ascents, the detour names its trunk. `data:check` holds the slug to an
existing road that is not itself a detour, one level and no chains.

`roadSummit: true` stays a technical flag, and only a `pass` carries it: its
summit point is the highest point of the asphalt rather than a saddle, because
OSM has no `mountain_pass` node for it. `bun run data:locate` then skips the
pass-node search and offers the highest sample of the stored route instead,
and `--apply` takes it – judged on DEM height and road distance, since there
is no name to match. The gate's summit checks are unchanged: a correct
road-summit point passes them like any pass. For every other type the flag
follows from the type, so `data:check` reports it as redundant where it is
written down anyway.

`aliases` feeds the search only (never a name of another pass; `data:check`
rejects duplicates). Search folds accents, ß and punctuation on both sides
(`lib/search.ts`), so "Vrsic" finds Vršič without an alias; aliases are for
genuinely different names such as "Stilfser Joch".

**Time reckoning:** A `Period` is a half-month. `10` = early October,
`10.5` = late October. `PERIODS` in `lib/period.ts` lists all 24.

Which half-month the app shows is decided in this order:

```
hash t=…  ───────────────► present? ── yes ──► use it, never store it (someone else's link)
                               │ no
localStorage alpenpaesse:period ► present? ── yes ──► use it (the visitor's last choice)
                               │ no
today's half-month, computed on the server in Europe/Berlin (prerendered, revalidated every 15 min)
```

`todayPeriod()` reads the calendar in `Europe/Berlin`; because a half-month is
15 days wide, a visitor in another timezone is at most one day off at a
boundary, which never changes the bucket by more than that day. Only the
period control writes to `localStorage`, so opening a shared link never
overwrites the visitor's own preference.

### `data/portraits.json`

What a road is known for and what each of its sides is like, keyed by the
road's slug. Editorial prose like the notes, kept in its own file because the
panel reads it for one road at a time: it travels in that road's detail file
(`lib/detail-assets.ts`), not with the list the sidebar searches.

| Field                | Meaning                                                                                      |
| -------------------- | -------------------------------------------------------------------------------------------- |
| `intro`              | two or three sentences: what the road is known for – races, history, landscape               |
| `sides[]`            | one per entry of `ascents`, matched by index; `data:check` holds the two lists to one length |
| `sides[].bestAs`     | `up`, `down` or `both`: which way this side is better ridden; only where there is a choice   |
| `sides[].character`  | one or two sentences: what riding this side is like, and why `bestAs`                        |
| `sides[].hazards`    | what to watch on the way down (`DESCENT_HAZARDS` in `lib/regions.ts`)                        |
| `sides[].highlights` | a view, a stop, a piece of race history on the way                                           |

`bestAs` is asked only of a `pass` or `spur` with two sides or more; a single
side and a traverse have no direction to choose, and `data:check` refuses it
there. Where one side is `up` and another `down`, the panel says so above the
ascents as the way to cross. The English prose is
`data/i18n/en/portraits.json`, laid over by `localizePortraits`
(`lib/portrait.ts`) – the judgement and the hazards are not words and stay as
they are.

Next to the prose the panel shows what the route itself says about each side,
derived at prerender by `ascentShape` (`lib/ascent-shape.ts`) from the stored
geometry and profile: the hairpins (turns of 150° within 120 m of road,
calibrated on the Stelvio from Prad, Alpe d'Huez and the San Boldo), the
rhythm as one of five classes, the height given back on the way up, and the
side of the mountain. None of it is a file: it follows from `routes.json` and
`profiles.json`, and changes with them.

### `data/tours.json`

```jsonc
{
  "slug": "la-marmotte",
  "name": "La Marmotte",
  "color": "#c2410c",
  "km": 174, // from the event or a trusted source; the gate measures against it
  "elevationGain": 5000,
  "passes": [
    "col-du-glandon",
    "col-du-telegraphe",
    "col-du-galibier",
    "alpe-d-huez",
  ],
  "note": "Der Galibier gibt das Fenster vor; Veranstaltung Anfang Juli.",
  "season": { "opens": 6, "closes": 10.5 }, // the loop's own window; null = whenever its passes are open
  "description": "…",
  "type": "event", // loop | event | edition | permanent | stages
  "when": 7, // event and edition: the half-month it takes place in
  "waypoints": [{ "lat": 45.06, "lon": 6.03 }, "…"],
}
```

`type` says how the tour is ridden (`TOUR_TYPES` in `lib/regions.ts`):
`loop` for a classic loop with nothing attached, `event` for the course of a
sportive that closes its roads one day a year, `permanent` for a standing
route with a stamp card or timing, signposted or ridden on the organiser's
track (the Stoneman roads, the Raid Pyrénéen), `stages` for a route from A
to B over several days (the Route des Grandes Alpes). `edition` is one
year's course of an event whose route changes every year (Stelvio Santini,
Étape du Tour): it carries `series` (the slug the years share) and `year`,
its name ends in the year, and its slug is the series plus the year. Required
and single-valued; the tour list filters by it.

`when` is the half-month an `event` or `edition` takes place in – required
for those two types and refused on the others (`Tour`'s refinement in
`lib/schema.ts`). The tour list's "Termin" chip keeps what takes place in the
chosen half-month, and the panel's kicker names it. By default the list shows
only the latest `year` of each `series` and counts the hidden ones on its row
("+2 Vorjahre"); the "Frühere Jahre" chip brings them back, grouped under the
latest, newest first (`buildTourRows` in `lib/rows.ts`). An edition's panel
links the series' other years; an area's lists only the latest.

`touches` names entries the line passes without riding them – a pass whose
top is a junction on the course, like the Umbrail on the way up the Stelvio
from Bormio. `data:check` warns about every entry the line crosses that
`passes` does not name; `touches` answers that warning on purpose, and the
named entries never count towards the tour's status.

`passes` contains pass **slugs** in ride order; per half-month the tour takes
the cell of the member pass that holds it back (`tourYear`, `lib/status.ts`).
`season` is the loop's own window where the curator knows one – the same two
half-months a pass carries, read by the same rule: closed outside it, limited
in its first and last half-month, and inside it the passes decide. It may
narrow what the passes allow, never widen it; `data:check` warns when a loop
claims to be open longer than one of its passes. `null` says the loop is
rideable whenever its passes are. What the window cannot say goes into
`note`: the event that closes the roads for a day, the cobbles that turn
slick in rain, the plan B once a pass shuts. `waypoints` are rough anchor
points that routing connects into a line.

### `data/towns.json`

Bases to look for a hotel in: towns with road-cycling infrastructure
(workshops, rentals, bike hotels) or with several classic ascents at the door.
`why` is a single sentence naming the surrounding passes and the
infrastructure.

`tags` says in two words **why the town is in the list at all** – one to four
labels from the fixed vocabulary in `lib/regions.ts` (`TOWN_TAGS`, display
order; `vocab.townTag` in the message files carries the label and the
sentence that explains it in the scales dialog):

| Tag         | Label                 | Given when                                                      |
| ----------- | --------------------- | --------------------------------------------------------------- |
| `hub`       | Radsport-Mekka        | a fixture of the road-cycling calendar, full of bikes in summer |
| `passes`    | Pässe vor der Tür     | several classic ascents start without a transfer                |
| `workshops` | Werkstätten & Verleih | road-bike shops with a workshop and rentals in the town         |
| `hotels`    | Bike-Hotels           | accommodation with a bike cellar, wash bay and tour service     |
| `scenic`    | Besonders schön       | the setting is itself a reason to go                            |
| `quiet`     | Ruhig                 | side valley rather than a transit axis                          |
| `train`     | Bahnanschluss         | reachable without a car                                         |
| `events`    | Marathon-Ort          | start or centre of a big cycling marathon                       |
| `season`    | Lange Saison          | low and mild – rides early in the year and late in the autumn   |

Each label has a glyph (`lib/tag-icons.ts`, `components/tags.tsx`): the
sidebar row shows the glyphs alone, because three labels spelled out are wider
than the row; the detail panel, the map's hover popup and the scales dialog
show glyph and word. The popup takes an HTML string rather than React, which
is why the geometry lives in a table of its own instead of a `lucide-react`
import – one source for both, so panel and map cannot drift apart.

They are **editorial labels, not counted facts**, in the same sense as the 1–5
scales (`docs/scales.md`): the scales dialog says so, and `data:check` warns
above four labels, because a town that is everything says nothing.

`aliases` feeds the search like the pass aliases, but with the valley and area
names people actually type: "Val di Fassa" finds Canazei, "Gröden" finds
Wolkenstein, "Wallis" finds Brig and Martigny. Unlike a pass alias it may
therefore be shared by several towns; what `data:check` rejects is an alias
that collides with another town's _name_, or one a town gives itself twice.

### `data/destinations.json`

A riding area, as `docs/destinations.md` describes it: a circle with a base.
Schema `Destination` in `lib/schema.ts`.

| Field                             | Meaning                                                                                                                                            |
| --------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `slug`, `name`, `country`         | As for a town; `country` may be a pair (`FR/IT`)                                                                                                   |
| `center`, `radiusKm`              | The circle: where the riding starts, and how far a rider goes for a climb (10–75 km)                                                               |
| `include`, `exclude`              | Road slugs added beyond the radius or cut inside it – corrections to the circle, and `data:check` warns when one says what the circle already says |
| `baseTowns`                       | Town slugs to stay in; inside the circle as a rule, listed first in the panel, with a lodging search                                               |
| `character`, `multiDay`, `access` | One or two sentences each: what riding here is like, what the area is for, how one gets there                                                      |
| `note`                            | Optional, what does not fit the three                                                                                                              |

Nothing in the file is a number about riding: membership and the verdict are
derived (below). The entity diagram, with plan 12's "after":

```mermaid
erDiagram
  DESTINATION ||--o{ ROAD : "within radius, plus include, minus exclude"
  DESTINATION ||--o{ TOUR : "a waypoint within radius"
  DESTINATION ||--o{ TOWN : "baseTowns and within radius"
  TOUR }o--o{ ROAD : "passes[]"
  DESTINATION {
    string slug
    string name
    latlon center
    number radiusKm
    list baseTowns
    list include
    list exclude
    string character
    string multiDay
    string access
  }
```

A road may lie in several areas or in none; `data:check` prints the roads in
none as one information line.

### `data/origins.json`

The forty cities a drive from home starts at (plan 36): `slug`, `name`,
`country`, `lat`, `lon` and an optional `nameEn`. A visitor picks one in the
"Anreise" filter; `data:drive` measures from it.

## Derived data (`bun run data:build`)

| File                | Key                                       | Contents                                                                                                                                                                                          |
| ------------------- | ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `routes.json`       | `<pass-slug>:<index>`, `tour:<tour-slug>` | Road geometry as `[lat, lon][]`                                                                                                                                                                   |
| `profiles.json`     | `<pass-slug>:<index>`                     | km, elevation gain, average and steepest-kilometre gradient, ~100 samples                                                                                                                         |
| `climate.json`      | `<pass-slug>`                             | 24 half-months with average temperatures and frost/snow/rain share; the verdict reads `snowPct`, `frostPct`, `wetPct` and `tmax` (`lib/status.ts`)                                                |
| `routes-meta.json`  | as `routes.json`                          | `source` (`ors` \| `osrm`) and `fetchedAt` – which router produced this route; `orsProfile` when ORS's everyday graph answered instead of the road one                                            |
| `rejected.json`     | as `routes.json`                          | routes the quality gate refused, with the reasons, the measured values, the paid-for profile and a hash of the inputs they were routed for                                                        |
| `summits.json`      | `<pass-slug>`                             | DEM height (`dem`) and distance to the nearest road (`roadDist`) at the pass coordinate, with the `lat`/`lon` they were read at, to catch a wrong summit point                                    |
| `drive-times.json`  | `<origin-slug>` → entity key              | from `bun run data:drive`: minutes by car from each origin to every road (its nearest ascent start), loop, town and area (its nearest base town), `null` where no road leads (plan 36)            |
| `road-classes.json` | `<pass-slug>:<index>`                     | from `bun run data:roadclass`: how many sampled points of the ascent lie on each OSM road class, with the `geometryHash` of the route they were sampled from (plan 37)                            |
| `openings.json`     | `<pass-slug>`                             | from `bun run data:openings`: the opening and closing day of each past season alpen-paesse.ch records for the pass's `alpenPaesse` slug (plan 35); `lib/openings.ts` turns it into 24 open shares |

A profile's samples are ~100 points of the ascent's road geometry, taken at
`Math.round(i * step)` of `routes.json` (`lib/profile.ts`). The coordinate of a
sample is therefore derivable from the route and is not stored twice;
`lib/data.ts` derives it on the server (`ProfileWithCoords`) – which is what
lets the detail panel put a cursor on the map while you scrub the profile,
without the route itself reaching the client. The same getter family derives
`valleys` (`getValleys()`, `valleyElevations()` in `lib/profile.ts`): the
lowest `start` of a pass's profiles, which is the elevation the summit
climate is taken down to for the heat signal (`valleyTmax()`, see
`docs/scales.md`, "Derived values"). The client gets the number per slug, not
the profiles. The map draws the routes from
static GeoJSON instead: `scripts/build-map-assets.ts` writes `routes.json`,
simplified to 5 m, as content-hashed files into `public/map` (git-ignored),
see plan 01.
`dist` measures **along the road**, not from sample to sample: a chord chain
through the Stelvio's 48 hairpins comes out two kilometres short, and
`profile.km` would disagree with the gate's `ascentMetrics.km`, which has always
measured the full geometry. Everything derived from `dist` and `ele` – `km`,
`avgGradient`, `maxKmGradient` – are recomputed from the stored route whenever
a profile is reused (`withRoadDistances` in `lib/profile.ts`), so a cached
profile can never carry distances the current code would not have written.

The steepest kilometre is an estimate, not a measurement: the samples are a few
hundred metres apart and carry DEM noise, and a maximum over ninety windows
picks the worst of it. `steepestKm` smooths and fits a line through each window
to keep the bias down, and the panel labels the section accordingly.

These files belong in the repo. They only change when passes, ascents or tours
change – the script skips everything that already exists.

### Derived at prerender, not as a file

Some derivations are computed by a getter in `lib/data.ts` while the page is
prerendered, rather than committed next to the measurements: they depend on
rules and thresholds in `lib/`, so a file would go stale the moment one of
those changed, with nothing to notice it. The explorer's layout reads all of
them at once as `getPageData(lang)`, inside its `"use cache"` entry, packed
for the wire (`packPage`, `lib/page-wire.ts`: the year and the climate
series travel as short strings and tuples, because every prerendered route
carries a copy); the explorer unpacks them once. The entity routes look one
entity up with `entityAt`, which runs none of them.

| Getter                  | Value                                                                                                                                         |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `getValleys`            | the lowest ascent start per pass – the elevation the summit climate is taken down to for the heat signal                                      |
| `getMapAssets`          | the hashed GeoJSON file names MapLibre loads, the loops' boxes and the ranges' frames (`lib/map-assets.ts`)                                   |
| `getDetailAssets`       | the hashed file name of each entity's detail file – profiles with their shape, photos and the portrait, per language (`lib/detail-assets.ts`) |
| `getNearbyTours`        | which tours run within reach of each pass, tour start and town, and how near their road comes (`lib/nearby.ts`)                               |
| `getTownReach`          | the area each town reaches, as a hull over its passes                                                                                         |
| `getDestinationMembers` | what each area holds – roads, loops, towns, its outline and the box around it (`membersOf`, `lib/destination.ts`)                             |
| `getYears`              | the **year of every pass and tour**: 24 cells with status, grade, reasons and the snow note, plus the best window                             |

The year is what the whole app reads. `passYear()` in `lib/status.ts` runs the
verdict over all 24 half-months of a pass, `tourYear()` takes per half-month the
cell of the member pass with the lowest grade, and everything downstream looks
the answer up instead of judging again:

```mermaid
flowchart LR
  D["passes.json · climate.json · valleys"] --> Y["getYears() · lib/data.ts<br/>24 cells per pass and tour<br/>status · reasons · grade · best window<br/>computed at prerender"]
  Y --> A["row: the cell at the chosen half-month"]
  Y --> B["histogram: the sum of the grades"]
  Y --> C["strip: the cells and their notes"]
  Y --> E["badge: the first reason's word"]
  Y --> F["panel: the best window, the sentences"]
```

It stays out of the repo for the reason above – the thresholds in
`lib/status.ts` move, and the live closure layer (`docs/roadmap.md`) will hook
in front of `passVerdict` – and it does not need to be committed: 201 passes ×
24 cells (the count when this was measured) are 394 KB of JSON but 8 KB
gzipped, because the cells repeat.

### The route quality gate

Nothing reaches `routes.json` unmeasured. This is the gate seen from the data:
what is measured and what makes it acceptable. The same gate seen from the
build – when a key is retried, and why – is the state diagram in
[`data-pipeline.md`](./data-pipeline.md#the-life-of-one-ascent). A geometry is measured, judged, and
only then written; what fails goes to `rejected.json` instead, so a wrong route
neither reaches the map nor spends 100 Open-Meteo calls on a useless profile.

```mermaid
flowchart LR
  A["passes.json ascents<br/>tours.json waypoints"] --> S0{"pass point: DEM within 80 m<br/>and a road within 100 m?"}
  S0 -- "no" --> K
  S0 -- "yes" --> B{"stored with<br/>source ors?"}
  B -- "yes" --> G
  B -- "rejected, inputs and<br/>limits unchanged" --> K
  B -- "missing, or osrm<br/>with --upgrade-osrm" --> C["router: ORS,<br/>on quota error OSRM"]
  C --> V1{"geometry checks<br/>length, start, end"}
  V1 -- "fail" --> R["rejected.json<br/>reasons + measured values<br/>+ the paid-for profile<br/>a stored osrm route stays"]
  V1 -- "pass" --> D["routes.json<br/>routes-meta.json: source, date"]
  D --> E["Open-Meteo elevation"]
  E --> V2{"profile checks<br/>top within 80 m,<br/>summit near the end, gain"}
  V2 -- "fail" --> R
  V2 -- "pass" --> F["profiles.json"]
  S["summits.json<br/>DEM height and road distance<br/>at the pass point"] -. "off by more than 80 m<br/>or 100 m from a road" .-> K
  R --> K["data:check<br/>error for a stored route that fails,<br/>warning for a rejection or an osrm route"]
  K -- "--explain" --> T["every route with its<br/>measured values, offline"]
  F --> G["map and panel"]
```

What the checks look at, for one ascent:

```
 elevation
   ▲                                        top within 80 m of pass.elevation
   │                                 ●──●   and inside the last 25 % of the distance
   │                           ●──●──┘
   │                     ●──●──┘
   │               ●──●──┘
   │         ●──●──┘
   │   ●──●──┘
   └───┼───────────────────────────────┼────► distance, at most 60 km
     start within 2 km              end within 500 m
     of ascent.from                 of the pass coordinate
```

Measuring and judging are separate functions in `scripts/lib/validate.ts`, and
`check-data.ts` re-measures the stored geometries rather than trusting what the
build wrote. That is what keeps the thresholds tunable: `bun run data:check
--explain` prints every route with its measured values and marks the violations,
offline and without a single API call, so the effect of changing a limit is
visible before anything is re-fetched. The thresholds themselves are listed in
the `curate-data` skill.

### What it costs

Routing is effectively free; Open-Meteo's hourly limit is the constraint, and
`bun run data:build --status` shows the backlog and how many runs it needs. The
arithmetic, the per-request weights and the hosts behind them are in
[`data-pipeline.md`](./data-pipeline.md#what-a-run-costs).

## Adding a pass

1. Add an entry to `data/passes.json` (slug following the same pattern). A
   `pass` carries every side that is a classic climb; if it has one, its
   `note` says why the other side is not one. `data:check` prints the number
   of single-sided passes as information, and the coverage report
   (`bun run scripts/analyze-coverage.ts`, `docs/data-pipeline.md`) names
   them per base together with the passes in reach the file does not list.
2. `ORS_KEY=… bun run data:build` – fetches only the new routes, profiles and
   the climate series, and runs each new route through the gate.
3. `bun run data:check` – validates the schema, references and completeness,
   and the plausibility of every stored route.

If the gate rejects the new ascent, `rejected.json` names the measured value
that broke a limit. There are exactly three ways out, and the `curate-data`
skill describes when each applies: fix the coordinates, set `ascent.check` with
a note, or change the limit itself. Each of them is picked up by the next
`data:build` on its own – [the retry
rule](./data-pipeline.md#the-retry-rule) says when and why.
