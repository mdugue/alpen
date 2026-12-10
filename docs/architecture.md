# Architecture and toolchain

What the page is allowed to ship, how it is cached, the single dynamic route
and the tools that check all of it. `AGENTS.md` links to each section and keeps
the one-line version.

Where the data in those files comes from is
[`data-pipeline.md`](./data-pipeline.md); what it means is
[`data-model.md`](./data-model.md).

## Functional core, imperative shell

**Decisions are values; effects apply them.** The app is four pure modules
behind four adapters, and the pipeline is the same shape one layer down. A
decision is a function of its arguments, so it has a table test; an effect
takes the value that function produced and hands it to the platform, so it has
nothing left to decide.

```mermaid
flowchart LR
  subgraph ADAPT["adapters · imperative shell"]
    HA["hash adapter<br/>parseHash → action · state → hash"]
    SA["storage adapter<br/>STORAGE table · useSyncExternalStore"]
    MA["MapLibre adapter<br/>applyScene · applyCamera · events → actions"]
    FA["fetch adapter<br/>useDetailState fetcher"]
  end
  subgraph CORE["functional core · lib/ · bun test"]
    R["reduce(state, action)"]
    C["camera(state, event)<br/>→ [state, commands]"]
    S["buildScene(input)<br/>· pick"]
    D["detailModel(selection, data, state)"]
  end
  HA --> R
  SA --> R
  R --> C
  R --> S
  R --> D
  C --> MA
  S --> MA
  MA -- "moveend · hover · click" --> R
  FA --> D
  D --> V["three thin renderers"]
  subgraph PIPE["pipeline · scripts/"]
    P["plan(state, flags)"] --> X["execute(jobs, transport)"] --> A["apply(state, results)"]
    X --> T["live · fixture"]
  end
```

### The five invariants

1. **`lib/` is pure.** No module under `lib/` reads `window`, `document`,
   `location`, `localStorage`, `sessionStorage`, `fetch`, `matchMedia`,
   `navigator`, `history` or the two DOM observers, and none imports
   `maplibre-gl` for anything but its types – except the adapters below.
   Checked by `no-restricted-globals` and `no-restricted-imports` over
   `lib/**` in `oxlint.config.ts`. Each adapter gets the rule again rather
   than switched off – minus the globals it owns, with a comment saying which
   world it is a window onto – so an adapter is still held to every world it
   is not.
2. **Every effect applies a value.** A `useEffect` under `components/` calls
   an adapter with a value the core produced; it does not branch on state to
   decide what to call. The map's effects are one per input – the build, the
   scene, the five camera events, the four the environment changes – and a
   reviewer can name what each one applies.
3. **One transport per world.** The hash is read and written in one file,
   `alpenpaesse:` is spelled in one table, the MapLibre calls that move the
   camera or swap its data live in the two appliers, and the ones that change
   the style – layers, terrain, the icon atlas – live where those layers are
   defined (`components/map/app-layers.ts`) and in the map's own setup. Checked
   by `scripts/check-seams.ts`, which runs inside `bun run lint` and therefore
   in CI; its `SEAMS` table carries the reason per owner.
4. **The core carries the tests.** `bun test` covers the reducer, the camera
   machine, the scene, the pick, the detail model and the offline pipeline.
   The e2e suite is fifteen scenarios of smoke: one timeout for the suite,
   none per scenario, no monkey-patching, and nothing read off `window.__alpen` but
   the map handle.
5. **A new feature enters as data.** The official closure status
   ([`roadmap.md`](./roadmap.md) §1) is one pipeline job kind, one field on
   the row, one scene input and one reducer case, and it needs no effect
   edited. That is the test of whether the seams are real.

### The four adapters, the server's one call, and the four hooks beside them

| Adapter                                                                                            | World                                                                                                 |
| -------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `lib/hash-adapter.ts` (`useHashAdapter`, `cameraIntent`)                                           | the address bar: path and hash in as `load`, the selection out as `router.push`, the rest as the hash |
| `lib/use-stored.ts` (`useStorageAdapter`, `readStoredState`)                                       | `localStorage` and `sessionStorage`, behind `STORAGE`                                                 |
| `components/map/apply-scene.ts`, `apply-camera.ts`                                                 | MapLibre: the scene's difference, the camera's commands                                               |
| `lib/use-fetch.ts` (through `lib/detail-state.ts`, and the drive row in `components/explorer.tsx`) | `fetch`, as the three answers a request can give                                                      |
| `lib/weather.ts` (`forecast`), server-only                                                         | Open-Meteo, the forecast, inside its cache with the quota and the cooldown                            |
| `lib/closures.ts` (`liveClosures`), server-only                                                    | alpen-paesse.ch, the Swiss passes' state today: one page for all of them, cached for half an hour     |

Four more hooks touch the platform and are on the same allow-list, because
they read it rather than decide anything with it: `lib/use-media-query.ts`
(`matchMedia` and the viewport height, including the map's whole environment
as one value), `lib/use-height.ts` (a `ResizeObserver` on the shell's two
bars), `lib/use-roving.ts` (`rovingList`, a callback ref with a
`MutationObserver` and focus, turning a list into one tab stop) and
`lib/use-geolocation.ts` (one position, asked for when the locate button is
pressed and never kept). Every entry needs its comment and its reason; when the
list passes eight, review it rather than extending it. It was reviewed when the
geolocation hook made it nine: each entry is still one platform world read
without a decision, and folding two into one file would only give that file
two worlds.

The core is four functions with names, not a framework: the reducer is a
switch, the camera is a switch, the scene and the model are functions. The
moment a generic dispatcher, a middleware chain or a "store" abstraction
appears, this has failed in the other direction.

## What travels as props, and what does not

Four transports, and the rule is what reads the data: the sidebar reads
everything on every keystroke, so its data is a prop; the panel reads one
entity at a time, so its data is a file.

```mermaid
flowchart LR
  D["data/*.json<br/>data/generated/*.json"] --> P["lib/data.ts"]
  D --> MA["build-map-assets.ts"]
  D --> DA["build-detail-assets.ts"]
  P -->|"React payload: names, ratings,<br/>seasons, climate, asset URLs"| B["Browser"]
  MA -->|"public/map/*.geojson<br/>fetched once, tiled in the worker"| B
  DA -->|"public/detail/&lt;entity&gt;.&lt;hash&gt;.json<br/>~2 KB, fetched on selection"| B
  B -->|"one call per pass per hour"| W["forecast() · lib/weather.ts<br/>streamed into the pass route"]
```

### Route geometry never travels as props

`scripts/build-map-assets.ts` (runs before `dev` and `build`, next to the
worker copy) simplifies `routes.json` to 5 m and writes one content-hashed
GeoJSON per kind into `public/map` (git-ignored, cached immutably via
`next.config.ts`). `lib/data.ts` derives the same file names with
`lib/map-assets.ts` and hands the page the URLs plus one bounding box per tour
and per pass – what a selection is framed into, and the one thing a camera
cannot wait for a fetch to learn (13 KB for all 262 roads, four rounded
numbers each); MapLibre fetches the files and tiles them in its worker.
Nothing ever calls `setData` on the `routes` and `tours` sources: which lines
show is a layer filter (which also keeps hidden lines out of hit-testing),
status, hover and selection are feature state – both of them scene fields
(`lib/map-scene.ts`), applied by `applyScene`. MapLibre keeps that state
per source and applies it to tiles as they load, so it is set as soon as the
style is parsed (`style.load`) and needs no re-application when the file
arrives. Points (passes, towns) stay in-memory sources, because their symbol
layers need real properties; the lines carry only what addresses them, since
what the hover label says is looked up from the entity rather than read off a
rendered feature. Anything else the client used to read from the
geometry is precomputed on the server: tours within reach of an entity
(`lib/nearby.ts`) and the road coordinate of every profile sample
(`ProfileWithCoords`).

Both this file and the per-entity detail files below are named by
`lib/derived-file.ts`, which owns the content hash, the name it produces, the
pattern that prunes last build's names and the source `next.config.ts` caches
for a year. The three have to agree or the app serves a stale file forever,
so they are one definition with one test rather than three spellings that
happen to match today.

### Neither does what only one entity's panel reads

The same rule, one layer up: `scripts/build-detail-assets.ts` writes one
content-hashed JSON per pass, tour and town into `public/detail` (git-ignored,
cached immutably) holding that entity's elevation profiles and its Commons
photo metadata, `lib/data.ts` derives the same names with
`lib/detail-assets.ts` and hands the page one URL per entity, and `DetailPanel`
fetches the one that is selected. Measured per prop on the prerendered page,
those two were 297 KB and 77 KB gzipped of 468 KB; the page now carries 147 KB
and a selection costs about 2 KB. A block that waits for the file says so, and
reserves the box it will fill – `PhotoCarousel` shows a slide-shaped skeleton
for as many photos as `DetailAsset.photos` promises and nothing at all where
that is zero, the ascent list shows a `PROFILE_ASPECT`-shaped skeleton –
because everything a list row already showed (name, status, season strip,
ratings) is in the page and must not flicker. What the sidebar reads stays a
prop, and that is the line: the climate series is 42 KB gzipped and
`buildPassRows`/`facetCount` read it on every keystroke, so a late arrival
would mean a filter counting wrong for a moment (see
["A filter is a chip, and no chip lies"](./ui-conventions.md#a-filter-is-a-chip-and-no-chip-lies)).

The drive times (plan 36) follow the same line from the other side. The
lists read them on every keystroke once the drive chip is set, which would
make them a prop – but forty origins of ~950 times each would ride on every
prerendered route for a chip most visits never press, and a visitor reads
only one origin's row. So `build-detail-assets` also writes one
content-hashed file per origin into `public/drive` (`lib/drive-assets.ts`),
the page carries the forty URLs, and the explorer fetches the one chosen
(`useFetch`). While it is on its way the chip filters nothing: a list that
empties for the time a 25 KB file takes says something false.

### What stays a prop travels packed, because every page carries it

The `"use cache"` on the layout renders the explorer once per language, but
the build still writes the result into every prerendered route, three times
over: the layout's RSC segment (for prefetching), the route's full payload and
the postponed state of the weather hole. No mechanism shares one segment
between routes, so the payload is paid per page, and the page count grows
with the data: at 1,832 pages (PR #81) the build wrote about 4 MB per page,
7.9 GB in all, and Vercel's 8 GB build machine ran out of memory before the
last page – the two prerender workers themselves stay flat at about 1.9 GB.

Half of the 2.2 MB the explorer carried was two tables spelled out as
objects: the graded year, 24 cells per pass and tour, each repeating
`"grade"`, `"status"`, `"reasons"` and `"snowy"`, and the climate series,
six field names in each of its 24 buckets. `lib/page-wire.ts` packs both on
the server (`getPageData` returns a `PageWire`): a year is one string of 24
short codes (`b`, `g*`, `c*01` – grade, snow, reasons by their ladder index),
a bucket a tuple. The explorer unpacks it once, and nothing past it knows the
difference; `lib/page-wire.test.ts` holds the round trip strict against the
real data. The page carries 0.96 MB instead of 2.24 MB. A new table that
stays a prop goes through the same file if it is big, and the payload is
measured per page, not per visit.

## Rendering and caching

### Cache Components

`"use cache"` sits on `app/[lang]/(explorer)/layout.tsx`, and that is the only place
it sits on the page's path. Everything the explorer shows comes from JSON
imported at build time, so `lib/data.ts` is plain synchronous code: the
layout's own cache entry covers the derivations it runs – the asset URLs, the
reachable tours, the town hulls, the destination membership, the graded year
of every pass – and they are run once, at prerender. The getters used to
carry a `"use cache"` each. None of them had a lifetime, a tag or a second
caller, so the only thing the extra entries bought was a second copy of the
same values in the cache store; `next build` reports `○` either way. (The
weather is the other cached thing, and it is cached for a reason of its own:
an upstream call per pass per hour. See below.)

A `"use cache"` function has to be `async` even where it awaits nothing, which
is why the layout is async and carries the one `require-await` exception in
`oxlint.config.ts`. The knowledge base under `/wissen` is a page of its own
and follows the same rule on its own path (see
["The docs are the site"](#the-docs-are-the-site)). Introducing `cookies()`, `headers()` or `searchParams`
breaks prerendering – put such things in a separate dynamic child component
inside `<Suspense>` instead.

### The explorer is a layout, and every entity is a route

Since plan 02 the explorer is `app/[lang]/(explorer)/layout.tsx`, and under it lie
the start page (`/`, an empty detail slot) and one dynamic segment,
`[kind]/[slug]`, prerendered for every pass, tour, town and destination in
German and for the first of each kind in English (`generateStaticParams` from
`prerenderParams` in `lib/data.ts`; an unknown path is `notFound()`, since
Cache Components allow no `dynamicParams`). Every prerendered route carries
the explorer's payload (["What stays a prop travels packed"](#what-stays-a-prop-travels-packed-because-every-page-carries-it)),
so the page count is what the build's memory grows with; German is the
canonical address and is built whole. An English entity page outside the
sample, its share image with it, is rendered on its first request – the
page awaits its params outside any Suspense boundary, so that request waits
for the whole render, under a second locally – and stored for the next
(ISR under Cache Components: a path `generateStaticParams` did not list). A
deployment empties that store, so the first crawler through the sitemap
pays one render per English page. CI sets `PRERENDER_SAMPLE` and
prerenders the sample in German too: the ~760 German pages are one explorer
rendered 760 times, five of the seven minutes a run took, and the rest render
on the e2e run's first request. The deployment build prerenders every German
page, so a page that fails to render still fails a check on the PR; what
only English breaks – a curated translation in `data/i18n/en/` – shows on
the first request instead, which is why `data:check` counts those files. The segment words are
`lib/routes.ts` (`SEGMENT`, `hrefFor`, `selectionOf`): `/pass/x`, `/tour/x`,
`/ort/x`, `/ziel/x`. Each route carries its own title, description
(`lib/share-text.ts`) and share image (the dot map from `lib/share-image.tsx`
with the entity ringed), and the sitemap lists them all.

The layout persists across those routes, so the map, the lists and their
state stay mounted; what the child page renders is a _slot_ the explorer hands
to the panel (`children` → `DetailPanel` → `PassDetail`), and a pass's slot
is its forecast, streamed into a Suspense hole (`components/panel/weather.tsx`).
The slot checks its slug against the selection (`WeatherSlot`), so pass A's
weather is never shown under pass B's name while B's page is still on its
way. The selection itself does not come from the page: it is a case of the
reducer as before, and the address-bar adapter turns the path into `select`
and `back` and the state into `router.push` – see the adapters table.

### React Compiler is on

No manual `useMemo`/`useCallback` for optimisation; oxlint ports the whole
React Compiler rule set under `react/*` (`set-state-in-effect`, `purity`,
`immutability`, `refs`, `preserve-manual-memoization`, …) and every one of them
is an error. `setState` in an effect is needed in exactly one documented place
(`useHashAdapter` in `lib/hash-adapter.ts`, which dispatches the `load` action
from a layout effect after hydration).

### Site metadata is generated, never committed as a binary

Icons, the share image, the manifest, `robots.txt` and `sitemap.xml` are Next
metadata routes under `app/`, prerendered at build time (an English
entity's share image with its page, on the first request). Everything they need –
name, claim, base URL, the colours and the mark geometry – lives in
`lib/brand.ts`, because neither Satori nor a manifest can read CSS variables;
its colours are the tokens of `TOKENS` (`lib/palette.ts`), the one sRGB mirror
of `app/globals.css`, which `bun run palette` holds against the stylesheet
(see ["Colours only via tokens"](./map-rendering.md#colours-only-via-tokens)).
`lib/mark.tsx` paints that geometry as the badge the favicon, the touch icon
and the share image all share. Change those two, not the routes. The badge is
monochrome and has its own small grey scale rather than the UI tokens: it is
seen at 16 px against unknown browser chrome, where depth has to come from tone
and the page palette does not carry far enough. `robots.ts` welcomes search
engines and turns away the training and answer-engine crawlers; pages that
carry `robots: { index: false }` stay crawlable on purpose, since a crawler has
to fetch a page to see that.

### The docs are the site

`/wissen` publishes `docs/` as pages, from the same Markdown GitHub shows –
there is no second copy of any text. `docs/guide/README.md` is `/wissen`,
`docs/guide/de/<page>.md` is `/wissen/<page>` (German, prefix-free like the
rest of the site; an English guide would follow plan 08 under `/en`), and
every other file is `/wissen/dev/<path>`. `/wissen/dev` itself is the
documents table of `AGENTS.md`, read off the file, and the menu follows the
links of the guide's index and that table, so reordering an index reorders
the site. The mapping, the link rewriting and the menu are `lib/docs/`
(`routes.ts`, `nav.ts`, `content.ts`); links stay written for GitHub and
become routes when rendered, and a link to anything that is not a page goes
to the file on GitHub.

`app/wissen/` is a root layout of its own, beside `app/[lang]/`: the
knowledge base is German and developer English, one path each, so it stays
out of the language segment and out of the German rewrite (the lookahead in
`next.config.ts` names it). Going from the map to `/wissen` is a full page
load; the two share nothing but the stylesheet and the fonts
(`app/fonts.ts`).

Every page is prerendered: `app/wissen/[[...slug]]` with
`generateStaticParams` and one `"use cache"` component per kind of page,
because the Markdown pipeline (remark/rehype, Shiki for code in both schemes)
reads the clock on its way. None of it reaches the client bundle; the only
script on a page is the zoom dialog of a diagram wider than the column.

The Mermaid diagrams are rendered once and committed. Mermaid cannot run on
the server – it lays a diagram out by measuring text in a live DOM – and in
the browser it would cost every reader about a megabyte of script and an
empty box per diagram. So `bun run docs:diagrams`
(`scripts/render-diagrams.ts`) runs the real Mermaid in a headless Chrome
through `Bun.WebView`, with Inter loaded, and writes
`docs/diagrams/<hash of the source>.svg`. Mermaid is handed sentinel colours
that the script swaps for `--diagram-*` variables (`lib/docs/diagrams.ts`),
mapped onto the tokens in `app/wissen/wissen.css`, so the SVGs carry no
palette of their own and follow the OS scheme; the script refuses a diagram
that paints any other colour. `lib/docs/diagrams.test.ts` fails when a block
and its SVG disagree, so an edited diagram without a re-render fails
`bun test` before it fails the build. The build machine needs no browser.

The pages' picture is the app's own geometry: every routed road as a hairline
and every summit as a dot (`sketch` in `lib/docs/sketch.ts`, fed by
`getRoadSketch` in `lib/data.ts`), projected and thinned to whole pixels so
the whole range inlines in about 25 kB – the entry page shows the range, each
other page a strip of one region. Like the diagrams, it is drawn in tokens.

The German guide is written for people who use the map and is derived from
the developer docs, not copied from them: it explains in plain words and
links to the English document for the detail. A change that makes a guide
page wrong – a new source, a changed threshold, a renamed control – updates
it in the same PR.

## The one dynamic route lives inside a free tier, and the numbers are in the file

The forecast (`lib/weather.ts`, streamed by `components/panel/weather.tsx`
into the pass and town routes) is the only thing a visitor can spend
somebody's quota on. Open-Meteo's non-commercial allowance is 10 000 calls a
day, and it counts each location of a request as a call, so the worst case
has to be computed rather than hoped for: one cached call per _point_ per
window. A pass is asked for at its top and at the start of each ascent, a
town where it is (`passPlaces`, `townPlaces` in `lib/weather-places.ts`), and
a point two entities share is one cache entry – about 910 points today. That
is why the window is six hours (≈ 3 600/day): the models behind the forecast
run every three hours at best and a daily forecast barely moves between two
runs, so a shorter window would mostly buy the same numbers again. It was three
hours until the second round of curation pushed the worst case towards the
allowance (≈ 7 300/day at 910 points), and an hour would be ≈ 21 800/day. The
arithmetic is not left to this paragraph: `lib/weather-places.test.ts`
computes it from the data and fails once the points outgrow the window.
Three rules follow. A window that gets shorter, or a list that grows past it,
has to be checked against the product again. The forecast is never part of
a prerender – `connection()` comes first, so `next build` asks Open-Meteo for
nothing and a page never bakes in a week-old "heute" – and a visit inside a
window is answered from the cache entry, not from the host. And a failure is
never left to each visitor to retry: a thrown forecast is not cached, so a
rate limit or an outage would arrive undamped, and a module-level cooldown
bounds what one warm instance will ask. That cooldown sits _inside_ the
cached function, where a cache hit never reaches it – one failing pass must
not blank the weather of all the others – and it is armed wherever the host
fails it – the fetch, the status, an answer this cannot read – rather than in
the caller, or it would re-arm on its own rejection and never end. What
Open-Meteo has no value for is a `null`, and it stays one cell wide:
`WeatherDay` takes a null measurement and the panel prints a dash for it,
because a week with one empty snowfall is still a forecast and losing all
seven days over it is not a trade anybody would make. A failure is rendered
as "Wetter nicht verfügbar" in the block's place, never thrown into the
page. Until plan 02 this was `app/api/weather/[slug]/route.ts` with
`s-maxage` for the CDN; the function is the same, the transport is the page.
The same
arithmetic is why the app is non-commercial in both senses: ads or affiliate
links would break Vercel's Hobby terms and Open-Meteo's free tier in the same
move. Donations would not, which is why the sidebar footer links to Ko-fi
(`SUPPORT_URL` in `lib/brand.ts`) and carries nothing else that costs anyone
money – as a plain link, never the widget, so the privacy page can say that
nothing loads from there until it is clicked.

### The second call: the Swiss passes' state today

`lib/closures.ts` (`liveClosures`) is built on the forecast's rules and asks
far less. The overview page of alpen-paesse.ch lists every Swiss pass the
site follows with the state its canton last reported, so all of them are one
request and one cache entry; the window is half an hour (`CLOSURE_WINDOW_S`),
because a closure set in the morning and lifted at noon is exactly the change
the line exists to show – 48 requests a day at most, whatever the traffic.
`components/panel/closure.tsx` streams it into the pass route's slot behind
`connection()`, above the forecast, and only for a pass with `alpenPaesse`.
The parsing is pure (`parseClosureCards`, `lib/closure-cards.ts`, tested
against an excerpt of the page); an answer that parses to no pass at all is
a changed layout and is thrown, not cached, so the cooldown and the next
window try again instead of hiding every line for half an hour. A failure
renders nothing: the strip and the badge go on saying what past years did,
which is all the panel said before the line existed.

## Toolchain

### TypeScript 7, one compiler under its own name

`typescript` is TypeScript 7, and it is the only TypeScript in the tree. Both
`bun run typecheck` and `next build` compile with it.

`bun run typecheck` runs `next typegen` first: the types of `next/root-params`
(the `lang` segment, plan 08) are generated into `.next/types`, and without
them `lang()` is `any` – which `tsc` lets pass and the type-aware lint rules
do not. CI runs the typecheck before the lint for that reason, and a fresh
checkout has the types the moment it has run either the typecheck or a build.

It used to be two packages: `@typescript/native` aliased to TypeScript 7 for
the `tsc` binary, and the `typescript` name aliased to `@typescript/typescript6`
for the editor's language service. That arrangement quietly type-checked the
build with a different compiler than `bun run typecheck`, because `next build`
resolves the `typescript` package name and that name was 6.0. Collapsing the
two cost nothing and made Next's TypeScript step about three times faster
(12s → 4s on this repo), because the build now runs the native compiler
instead of the JavaScript one.

Two things follow from having only TypeScript 7:

- **The `typescript` dependency is load-bearing, not decoration.** Remove it and
  `next build` does not skip its TypeScript step – it installs a TypeScript
  itself, with whichever package manager it detects, rewriting `package.json`
  and dropping a foreign lockfile next to `bun.lock`.
- **The editor is on its own.** TypeScript 7 ships `tsc` and an `unstable` API,
  no `tsserver.js` and no full JavaScript API, so there is no workspace language
  service to point an editor at; `.vscode/settings.json` no longer sets
  `js/ts.tsdk.path`. The editor falls back to its own bundled TypeScript, which
  is a release behind the compiler – `bun run typecheck` is the authority, and
  CI runs it. For TypeScript 7 in the editor, install its native-preview
  extension.

Do not add TypeScript 6 back under its own name to get the language service:
it pulls in `@typescript/old`, which also claims the `tsc` binary, and
`bun run typecheck` then silently runs the old compiler.

### Bun is pinned by `engines`, and the web container is dragged up to it

`engines.bun` in `package.json` is the floor, and it is not decoration: on Bun
1.3 `bun run build` dies in Next's TypeScript step, and `bun run e2e` and the
`preview-app` skill cannot start at all, because both drive Chrome through
`Bun.WebView` (Bun 1.4+). Claude Code on the web ships whatever Bun its image
was built with, so `.claude/hooks/session-start.sh` runs at session start,
upgrades Bun when it is below that floor and installs the dependencies with
`--frozen-lockfile` – an older Bun rewrites `bun.lock` to the previous format
on the first install. The hook only runs in the remote container
(`CLAUDE_CODE_REMOTE`); a local machine manages its own toolchain. Raise the
floor in `package.json` and the hook follows.

### oxlint and oxfmt, no ESLint

`bun run lint` is `ultracite check` (oxlint plus an oxfmt format check),
`bun run lint:fix` writes the fixes. oxlint's `nextjs` and `react` plugins
cover everything `eslint-config-next` did, React Compiler rules included, so
ESLint and `eslint-config-next` are gone. The two config files only ever
_deviate_ from the ultracite preset, and every deviation carries the reason
next to it – keep it that way rather than silencing a rule at the call site.

The type-aware rules run as well. `oxlint-tsgolint` (typescript-go) executes
the `typescript/*` rules that need type information – `no-floating-promises`,
`no-misused-promises`, `no-unnecessary-type-assertion` and their kin – and
`options.typeAware` in `oxlint.config.ts` switches them on, so `bun run lint`,
the editor and CI see the same findings. The pass reads `tsconfig.json`, adds
about three seconds to the syntax pass, and builds a TypeScript program of its
own; `bun run typecheck` stays the type check (`--type-check` would only repeat
it). The package version tracks TypeScript – `7.0.2xxx` is TypeScript 7.0.2
plus a patch counter – so bump it together with `typescript`. MapLibre's
typings use the `GeoJSON` global from `@types/geojson`, which tsc finds on its
own and tsgolint only when `tsconfig.json` names it in `types` – hence that
entry and the explicit devDependency. The preset enables every rule tsgolint
implements; the noisy ones (`strict-boolean-expressions`,
`no-confusing-void-expression`, `no-unsafe-type-assertion`) are tuned or
switched off in the config, each with its reason.
