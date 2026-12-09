#!/usr/bin/env bun
/**
 * Validates every file in `data/` against `lib/schema.ts`, then checks the
 * cross references, completeness and route quality the schemas cannot see.
 * Runs in CI before the build.
 *
 *   bun run data:check            # errors and warnings
 *   bun run data:check --explain  # every route with its measured values
 *
 * The quality part re-measures the stored geometries instead of trusting what
 * the build wrote, so a hand-edited routes.json cannot slip through and a
 * changed threshold in scripts/lib/validate.ts shows its effect on the whole
 * dataset immediately – offline, without a single API call. That is what makes
 * the numbers in `LIMITS` tunable rather than folklore.
 *
 * What it says about a key that is missing something, it says from the build's
 * own plan (`scripts/lib/decide.ts`): the verdicts here are the ones the next
 * `data:build` will act on, not a second derivation of them. That is why a
 * profile is not asked for behind a marker the build refuses to route to.
 *
 * Errors and warnings are split by what they protect. A stored route that fails
 * a check is an error: that is the invariant, nothing wrong is served. What is
 * merely missing is a warning, because it is unfinished work rather than a
 * regression – a coordinate to fix, an `ascent.check` to set, a limit to
 * revisit, or simply a run of `data:build` that has not happened yet – and it
 * must neither block a merge nor stop the refresh workflow from committing
 * what it fetched.
 */
import { insideOf, isMember } from "../lib/destination";
import { driveTargets } from "../lib/drive";
import { haversine } from "../lib/geo";
import { DE } from "../lib/i18n/dictionaries";
import { measuredWindow, openingSummary } from "../lib/openings";
import {
  inBox,
  isTraverse,
  isUnpaved,
  RANGE_BOUNDS,
  rangeOf,
  surfaceOfRoads,
} from "../lib/regions";
import type { RangeName } from "../lib/regions";
import { ascentKey, entityKey, parseRouteKey, tourKey } from "../lib/route-key";
import {
  DestinationTranslation,
  FILES,
  PassTranslation,
  TourTranslation,
  TownTranslation,
} from "../lib/schema";
import type { DataFileName } from "../lib/schema";
import { fold } from "../lib/search";
import { indexBySlug, windowText } from "../lib/status";
import type {
  AscentMetrics,
  Destination,
  Pass,
  RouteMetrics,
  RouteRejection,
  Tour,
  TourMetrics,
  Town,
} from "../lib/types";
import { renderJsonSchema, schemaFileFor } from "./emit-json-schema";
import { tourCoverage } from "./lib/coverage";
import { readData } from "./lib/data-files";
import type { Data } from "./lib/data-files";
import { asksOrs, judge, lacksCover, measure, plan } from "./lib/decide";
import type {
  ProfileVerdict,
  RouteJob,
  RouteVerdict,
  Stored,
} from "./lib/decide";
import { ORS_KEY } from "./lib/hosts";
import { misquotedIn } from "./lib/quoted";
import { routeStamp } from "./lib/road-classes";
import {
  checkRoadAscent,
  checkTour,
  limitsJudged,
  suspectPoint,
  withProfile,
} from "./lib/validate";

const DATA = new URL("../data/", import.meta.url);
const EXPLAIN = process.argv.includes("--explain");
const errors: string[] = [];
const warnings: string[] = [];
const explained: string[] = [];

// ── 1. Shape: every file against its schema ──────────────────────────────────

/** Whatever the file says, plus its problems on the error list. */
const load = async <K extends DataFileName>(
  file: K,
): Promise<Data<K> | null> => {
  const { data, problems } = await readData(file);
  errors.push(...problems);
  return data;
};

const [
  passes,
  tours,
  towns,
  destinations,
  routes,
  profiles,
  climate,
  meta,
  rejected,
  summits,
  photos,
  passesEn,
  toursEn,
  townsEn,
  destinationsEn,
  portraits,
  portraitsEn,
  openings,
  origins,
  drive,
  roadClasses,
] = await Promise.all([
  load("passes.json"),
  load("tours.json"),
  load("towns.json"),
  load("destinations.json"),
  load("generated/routes.json"),
  load("generated/profiles.json"),
  load("generated/climate.json"),
  load("generated/routes-meta.json"),
  load("generated/rejected.json"),
  load("generated/summits.json"),
  load("generated/photos.json"),
  load("i18n/en/passes.json"),
  load("i18n/en/tours.json"),
  load("i18n/en/towns.json"),
  load("i18n/en/destinations.json"),
  load("portraits.json"),
  load("i18n/en/portraits.json"),
  load("generated/openings.json"),
  load("origins.json"),
  load("generated/drive-times.json"),
  load("generated/road-classes.json"),
]);

for (const file of Object.keys(FILES) as DataFileName[]) {
  const target = Bun.file(new URL(`schema/${schemaFileFor(file)}`, DATA));
  const current = (await target.exists()) ? await target.text() : null;
  if (current !== renderJsonSchema(file))
    errors.push(
      `data/schema/${schemaFileFor(file)} ist veraltet (bun run data:schema)`,
    );
}

// The thresholds are restated in prose – the gate's limits in the skill and
// two diagrams, the status constants in docs/scales.md – and a constant that
// moved while the sentence kept the old number is the same kind of staleness
// as the schema files above. `scripts/lib/quoted.ts` says which document
// quotes which constant, and how.
errors.push(...(await misquotedIn(new URL("../", import.meta.url))));

// ── 2. What the next build would do ──────────────────────────────────────────

/**
 * A file that failed its schema reads as empty here, so the plan can still be
 * made for everything else; the warnings that depend on such a file are held
 * back one by one below, and the schema failure is already an error.
 */
const stored: Stored = {
  climates: climate ?? {},
  meta: meta ?? {},
  profiles: profiles ?? {},
  rejected: rejected ?? {},
  routes: routes ?? {},
  summits: summits ?? {},
};
const planned =
  passes && tours
    ? plan(
        { passes, tours },
        stored,
        // The build's own flags, so the verdicts are the ones it would act on.
        // `--only` does not apply: a check reports on everything.
        {
          only: undefined,
          ors: ORS_KEY !== "",
          retryRejected: false,
          upgradeOsrm: false,
        },
      )
    : null;
const jobs = new Map<string, RouteJob>(
  planned?.routes.map(({ job }) => [job.key, job]),
);
const routeVerdict = new Map<string, RouteVerdict>(
  planned?.routes.map(({ job, verdict }) => [job.key, verdict]),
);
const profileVerdict = new Map<string, ProfileVerdict>(
  planned?.profiles.map(({ job, verdict }) => [job.key, verdict]),
);
/** A key the next build will ask the router about, missing route or not. */
const willFetch = (key: string) => {
  const act = routeVerdict.get(key)?.act;
  return act === "fetch" || act === "retry";
};

/**
 * The measured values of one route, keys in a fixed order. A rejection keeps
 * them as the run that wrote it spelled them, and two lines of this listing
 * have to be comparable by eye – the freshly measured ones and the stored ones
 * alike.
 */
const values = (m: RouteMetrics) =>
  JSON.stringify(
    Object.fromEntries(
      Object.entries(m).toSorted(([a], [b]) => (a < b ? -1 : 1)),
    ),
  );

const days = (iso: string) =>
  Math.round((Date.now() - Date.parse(iso)) / 86_400_000);

/**
 * Shared by ascents and tours: judge what is stored, note where it came from,
 * and compare what it was fetched for against what is asked for today.
 */
const inspect = (
  key: string,
  label: string,
  metrics: RouteMetrics,
  reasons: string[],
  /** The hash of today's question; `undefined` skips the comparison. */
  inputs?: string,
) => {
  const entry = meta?.[key];
  const job = jobs.get(key);
  const source = entry?.source ?? "osrm";
  if (reasons.length)
    errors.push(
      `${key}: gespeicherte Route ist unplausibel – ${reasons.join("; ")} (${label})`,
    );
  // An OSRM route whose ORS candidate was refused is reported with that
  // rejection below, not as "erneuern": ORS has been asked. So is one ORS
  // answered 404 for – its road-cycling graph does not carry this road, and
  // asking again on every run costs a request to hear the same thing. And so
  // is a ride the curator pinned to OSRM (`router`): ORS takes another road
  // there, and nothing is to be renewed.
  else if (
    source === "osrm" &&
    !entry?.orsDeclined &&
    (job === undefined || asksOrs(job)) &&
    !(rejected && key in rejected)
  )
    warnings.push(
      `${key}: Route stammt vom OSRM-Autoprofil – mit ORS_KEY erneuern`,
    );
  // The stored geometry answers the question of the day it was fetched. A
  // moved coordinate leaves it in place – it may even still pass the checks
  // above, a few hundred metres short of where the marker now is.
  if (
    inputs !== undefined &&
    entry?.inputs !== undefined &&
    entry.inputs !== inputs
  )
    warnings.push(
      `${key}: Route wurde für andere Eingaben geholt (Koordinaten, Höhe, check, Belag oder router geändert) – bun run data:build holt sie neu`,
    );
  if (EXPLAIN)
    explained.push(
      `${reasons.length ? "✗" : "·"} ${key.padEnd(36)} ${source.padEnd(4)} ${values(metrics)}${reasons.length ? `\n      ${reasons.join("\n      ")}` : ""}`,
    );
};

// ── 3. References and completeness ──────────────────────────────────────────

const dupes = (list: { slug: string }[], what: string) => {
  const seen = new Set<string>();
  for (const x of list) {
    if (seen.has(x.slug)) errors.push(`${what}: doppelter Slug ${x.slug}`);
    seen.add(x.slug);
  }
};

/** What the marker of this entry says about itself, in the words of its type. */
const summitWarnings = (p: Pass): string[] =>
  suspectPoint(
    {
      elevation: p.elevation,
      lat: p.lat,
      lon: p.lon,
      slug: p.slug,
      type: p.type,
    },
    summits?.[p.slug],
  )?.reasons.map((r) => `${p.slug}: ${r.text}`) ?? [];

/**
 * Every stored ride of one road, measured the way its type is measured: a
 * climb against the marker, a traverse against its two curated ends and its
 * stated length – both through the same `measure`/`judge` pair the build uses.
 */
const checkRoutes = (p: Pass) => {
  const traverse = isTraverse(p.type);
  for (const [i, a] of p.ascents.entries()) {
    const key = ascentKey(p.slug, i);
    const job = jobs.get(key);
    const geom = routes?.[key];
    if (!(job && geom)) {
      // A missing route is backlog, never a regression: it is either one the
      // next build fetches, a rejection (reported below) or a ride behind a
      // marker the build refuses to route to (reported above).
      if (routes && willFetch(key))
        warnings.push(
          `${key}: Route fehlt – der nächste bun run data:build holt sie`,
        );
      continue;
    }
    let m = measure(job, geom);
    const prof = profiles?.[key];
    // The profile only feeds the climb metrics; a traverse is judged on
    // length and ends, which the geometry alone already carries.
    if (prof && !traverse)
      m = withProfile(m as AscentMetrics, prof, p.elevation);
    else if (profiles && !prof && profileVerdict.get(key)?.act !== "blocked")
      warnings.push(`${key}: Profil fehlt`);
    inspect(key, `${p.name} ab ${a.label}`, m, judge(job, m), job.inputs);
  }
};

/**
 * The curated window of a pass with a record says what the record says: the
 * heuristic reads the record (`lib/openings.ts`), but the window is what the
 * page shows wherever a record is not loaded and what a reader of the file
 * takes for the truth – and the record is what showed the curated closings
 * were three weeks early on average (`bun run analyze:openings`).
 */
const checkOpenings = (p: Pass) => {
  if (!p.alpenPaesse || !openings) return;
  const record = openings[p.slug];
  if (!record) {
    warnings.push(`${p.slug}: Öffnungsdaten fehlen (bun run data:openings)`);
    return;
  }
  if (record.allYear && p.season)
    warnings.push(
      `${p.slug}: laut alpen-paesse.ch ganzjährig offen, kuratiert ${windowText(p.season, DE)}`,
    );
  const summary = openingSummary(record);
  const measured = summary && measuredWindow(summary);
  if (!measured || !p.season) return;
  // A season past the new year ends, as the curated field can say it, in
  // late December.
  const closes = measured[1] < measured[0] ? 12.5 : measured[1];
  if (p.season.opens !== measured[0] || p.season.closes !== closes)
    warnings.push(
      `${p.slug}: Saisonfenster ${p.season.opens}–${p.season.closes} weicht von den Öffnungsdaten ab (${measured[0]}–${closes}, bun run analyze:openings)`,
    );
};

const checkPasses = (list: Pass[]) => {
  dupes(list, "Pässe");
  // Folded names and aliases must be unique – search would find two passes.
  const names = new Map<string, string>();
  for (const p of list) {
    const key = fold(p.name);
    const other = names.get(key);
    if (other) errors.push(`${p.slug}: Name fällt mit ${other} zusammen`);
    else names.set(key, p.slug);
  }
  for (const p of list)
    for (const alias of p.aliases ?? []) {
      const key = fold(alias);
      const owner = names.get(key);
      if (owner === p.slug)
        errors.push(`${p.slug}: Alias "${alias}" doppelt (Name oder Alias)`);
      else if (owner)
        errors.push(`${p.slug}: Alias "${alias}" gehört zu ${owner}`);
      else names.set(key, p.slug);
    }
  // A branch names its trunk by slug; the trunk has to exist and be a road
  // of its own, not another branch – the panels link one level, not a chain.
  const bySlug = new Map(list.map((p) => [p.slug, p]));
  for (const p of list) {
    if (p.branchOf === undefined) continue;
    const trunk = bySlug.get(p.branchOf);
    if (!trunk) errors.push(`${p.slug}: branchOf ${p.branchOf} unbekannt`);
    else if (trunk.branchOf !== undefined)
      errors.push(
        `${p.slug}: branchOf ${p.branchOf} ist selbst ein Abstecher – an dessen Stamm hängen`,
      );
  }
  for (const p of list) {
    if (!p.ascents.length)
      warnings.push(`${p.slug}: keine Auffahrt hinterlegt`);

    warnings.push(...summitWarnings(p));

    // Every type but `pass` is a road summit by definition, so `hasRoadSummit`
    // never reads the flag there. `true` is a fact nobody maintains, and
    // `false` is worse: it reads as "kein Straßenscheitel" and does nothing.
    if (p.roadSummit !== undefined && p.type !== "pass")
      warnings.push(
        `${p.slug}: roadSummit wird bei einer ${DE.vocab.roadType[p.type].label} nicht gelesen – der Scheitel liegt dort immer auf der Straße; Zeile entfernen`,
      );

    checkRoutes(p);
    checkOpenings(p);
    if (climate && !(p.slug in climate))
      warnings.push(`${p.slug}: Klimareihe fehlt`);
    if (photos && !(entityKey("pass", p.slug) in photos))
      warnings.push(`${p.slug}: keine Fotos (bun run data:photos)`);
  }
};

/**
 * A loop is ridden with what its roads demand: gravel or mixed the moment one
 * member is (plan 27). Written down rather than derived, so the file can say
 * more than its roads do – and held to at least what they say here.
 */
const checkTourSurface = (t: Tour, byPass: Map<string, Pass>) => {
  const surfaces = t.passes
    .map((s) => byPass.get(s)?.surface)
    .filter((x) => x !== undefined);
  // At least what the roads say: a loop may declare more gravel than its
  // roads (the connecting stretches), never less.
  const expected = surfaceOfRoads(surfaces);
  if (surfaces.length && t.surface === "asphalt" && expected !== "asphalt")
    errors.push(
      `Tour ${t.slug}: surface "asphalt" – ihre Pässe verlangen mindestens "${expected}"`,
    );
};

/** What a tour names as touched has to exist, like what it names as ridden. */
const checkTouches = (t: Tour, byPass: Map<string, Pass>) => {
  for (const s of t.touches ?? [])
    if (!byPass.has(s))
      errors.push(`Tour ${t.slug}: unbekannter Pass ${s} in touches`);
};

/** A course from A to B: its last waypoint is not its first. */
const isOpenCourse = ({ waypoints }: Tour): boolean => {
  const [first] = waypoints;
  const last = waypoints.at(-1);
  return (
    first !== undefined &&
    last !== undefined &&
    (first.lat !== last.lat || first.lon !== last.lon)
  );
};

/** How close a permanent's waypoint has to lie to a spur's marker to say "up
 * to the checkpoint and back down" (`checkTours`). */
const CHECKPOINT_KM = 0.5;

const checkTours = (list: Tour[], byPass: Map<string, Pass>) => {
  dupes(list, "Touren");
  for (const t of list) {
    // A loop has no region of its own: its range is its passes', which have
    // to agree on one, and its waypoints lie in that range's box – the same
    // typo guard the schema holds a road's marker to (`RANGE_BOUNDS`).
    const ranges = new Set<RangeName>();
    for (const s of t.passes) {
      const p = byPass.get(s);
      if (p) ranges.add(rangeOf(p.region));
    }
    if (ranges.size > 1)
      errors.push(
        `Tour ${t.slug}: Pässe aus ${[...ranges].map((r) => DE.vocab.range[r].label).join(" und ")} – eine Runde liegt in einem Gebirge`,
      );
    const [range] = ranges;
    if (range) {
      const box = RANGE_BOUNDS[range];
      for (const [i, w] of t.waypoints.entries())
        if (!inBox(box, w))
          errors.push(
            `Tour ${t.slug}: Wegpunkt ${i} liegt ${DE.vocab.range[range].outside} (${box.lat.join("–")}° N, ${box.lon.join("–")}° E)`,
          );
    }
    const open = isOpenCourse(t);
    checkTouches(t, byPass);
    for (const [i, s] of t.passes.entries()) {
      const p = byPass.get(s);
      if (!p) {
        errors.push(`Tour ${t.slug}: unbekannter Pass ${s}`);
        continue;
      }
      // A road that ends at its summit cannot be crossed, so a tour listing it
      // either has the wrong pass or the pass is wrongly marked – unless it is
      // where an open course finishes, as an event on a summit does, or a
      // permanent rides up to a checkpoint on the top and back down, which the
      // curator says with a waypoint there. Only a permanent: a waypoint on a
      // marker is how every other tour is drawn too, so it proves nothing.
      const finish = open && i === t.passes.length - 1;
      if (
        p.type === "spur" &&
        !finish &&
        !(
          t.type === "permanent" &&
          t.waypoints.some((w) => haversine(w, p) <= CHECKPOINT_KM)
        )
      )
        warnings.push(
          `Tour ${t.slug}: ${s} ist eine Stichstraße – eine Runde kann dort nicht hinüber; fährt sie hinauf und zurück, gehört ein Wegpunkt oben hin`,
        );
      // A loop's own window may narrow what its passes allow, never widen it:
      // a loop that claims to open in May over a pass that opens in June says
      // something its passes contradict, and the strip would show the pass.
      if (
        t.season &&
        p.season &&
        (t.season.opens < p.season.opens || t.season.closes > p.season.closes)
      )
        warnings.push(
          `Tour ${t.slug}: Fenster ${windowText(t.season, DE)} reicht über das von ${s} (${windowText(p.season, DE)}) hinaus – die Runde kann nicht länger offen sein als ihr Pass`,
        );
    }
    checkTourSurface(t, byPass);
    const key = tourKey(t.slug);
    const job = jobs.get(key);
    const geom = routes?.[key];
    if (!(job && geom)) {
      if (routes && willFetch(key))
        warnings.push(
          `Tour ${t.slug}: Route fehlt – der nächste bun run data:build holt sie`,
        );
      continue;
    }
    // A climb the line rides over is a climb of the tour: unnamed, the strip,
    // the status and the reach know nothing about it. Which saddles on the
    // line are no entry at all asks OSM: analyze-coverage.ts --tours.
    for (const p of tourCoverage(t, geom, [], [...byPass.values()]).unnamed)
      warnings.push(
        `Tour ${t.slug}: die Route führt über ${p.slug}, passes nennt ihn nicht`,
      );
    const m = measure(job, geom);
    inspect(key, `Tour ${t.name}`, m, judge(job, m), job.inputs);
  }
};

const checkTowns = (list: Town[]) => {
  dupes(list, "Orte");
  // Unlike a pass alias, a town alias may be shared: a valley name legitimately
  // covers several bases ("Wallis" is Brig and Martigny, and a planner wants
  // both). What must not happen is an alias that hides behind another town's
  // name, or one a town gives itself twice.
  const names = new Map<string, string>();
  for (const t of list) {
    const key = fold(t.name);
    const other = names.get(key);
    if (other) errors.push(`${t.slug}: Name fällt mit ${other} zusammen`);
    else names.set(key, t.slug);
  }
  for (const t of list) {
    const seen = new Set<string>();
    for (const alias of t.aliases ?? []) {
      const key = fold(alias);
      const owner = names.get(key);
      if (owner === t.slug || seen.has(key))
        errors.push(`${t.slug}: Alias "${alias}" doppelt (Name oder Alias)`);
      else if (owner) errors.push(`${t.slug}: Alias "${alias}" ist ${owner}`);
      seen.add(key);
    }
    if (new Set(t.tags).size !== t.tags.length)
      errors.push(`${t.slug}: Merkmal doppelt (tags)`);
    if (t.tags.length > 4)
      warnings.push(
        `${t.slug}: ${t.tags.length} Merkmale – mehr als vier sagen nichts mehr aus`,
      );
  }
};

/**
 * A destination refers to roads and towns by slug, and its lists are
 * corrections to a radius: `include` reaches past it, `exclude` cuts inside
 * it. A correction that the radius already makes is a warning – the list
 * says something the circle says too, and the next radius change will make
 * one of them wrong. Which road belongs to no area at all is printed as
 * information at the end (docs/destinations.md).
 */
const checkDestinations = (
  list: Destination[],
  byPass: Map<string, Pass>,
  byTown: Map<string, Town>,
) => {
  dupes(list, "Reiseziele");
  for (const d of list) {
    const inside = (p: { lat: number; lon: number }) => insideOf(d, p);
    for (const slug of d.baseTowns) {
      const t = byTown.get(slug);
      if (!t) errors.push(`${d.slug}: Standort ${slug} unbekannt`);
      else if (!inside(t))
        warnings.push(
          `${d.slug}: Standort ${slug} liegt ${Math.round(haversine(d.center, t))} km von der Mitte – außerhalb des Radius von ${d.radiusKm} km`,
        );
    }
    for (const slug of d.include) {
      const p = byPass.get(slug);
      if (!p) errors.push(`${d.slug}: include ${slug} unbekannt`);
      else if (inside(p))
        warnings.push(`${d.slug}: include ${slug} liegt ohnehin im Radius`);
      if (d.exclude.includes(slug))
        errors.push(`${d.slug}: ${slug} in include und exclude`);
    }
    for (const slug of d.exclude) {
      const p = byPass.get(slug);
      if (!p) errors.push(`${d.slug}: exclude ${slug} unbekannt`);
      else if (!inside(p))
        warnings.push(`${d.slug}: exclude ${slug} liegt ohnehin außerhalb`);
    }
    if (![...byPass.values()].some((p) => isMember(d, p)))
      errors.push(`${d.slug}: keine Straße im Gebiet`);
  }
};

/** Roads in no area: listed so that "standalone" is a decision, not an oversight. */
const standalone = (list: Destination[], roads: Pass[]): string[] =>
  roads.filter((p) => !list.some((d) => isMember(d, p))).map((p) => p.slug);

if (passes) checkPasses(passes);
// Without a valid pass list every reference would read as unknown.
if (tours && passes) checkTours(tours, indexBySlug(passes));
if (towns) checkTowns(towns);
if (destinations && passes && towns)
  checkDestinations(destinations, indexBySlug(passes), indexBySlug(towns));

// Rejections are unfinished curation: either the coordinates in data/*.json are
// wrong, or a limit in validate.ts is. Both need a human, neither blocks a merge.
// The stored reasons are history; the verdict is recomputed against the current
// limits and the entry's own `check`, so a changed threshold shows up here.
/** Measured the way a tour is: a traverse ride, a tour, or an orphaned tour key. */
const asTour = (key: string) => {
  const job = jobs.get(key);
  return job ? job.kind !== "ascent" : parseRouteKey(key)?.kind === "tour";
};
const rejudge = (key: string, r: RouteRejection) => {
  const job = jobs.get(key);
  if (job) return judge(job, r.metrics);
  // An orphan: no pass or tour claims this key any more, so there is no
  // `check` to widen anything and the key itself says how it was measured.
  return asTour(key)
    ? checkTour(r.metrics as TourMetrics)
    : checkRoadAscent(false, r.metrics);
};

for (const [key, r] of Object.entries(rejected ?? {})) {
  const now = rejudge(key, r);
  const where =
    parseRouteKey(key)?.kind === "tour" ? "der Tour" : "der Auffahrt";
  // A rejection next to a stored route is the ORS candidate that failed to
  // replace an OSRM route; the OSRM route stays on the map.
  const kept = routes && key in routes ? (meta?.[key]?.source ?? "osrm") : null;
  const what = kept ? `${r.source}-Kandidat abgewiesen` : "abgewiesen";
  // "Would pass today" is a claim about the limits that could actually be
  // read: a candidate that never got a profile carries no top delta, no peak
  // position and no gain, and three of six limits then go unjudged.
  const { judged, unjudged } = limitsJudged(asTour(key), r.metrics);
  const scope = `geprüft: ${judged.join(", ")}${
    unjudged.length ? `; ohne Profil ungeprüft: ${unjudged.join(", ")}` : ""
  }`;
  // What the build would do with this key, asked of the plan rather than
  // guessed: a rejection whose inputs the curator has already changed is
  // queued for a retry, and saying so is the whole promise the automatic
  // rule makes – otherwise the curator is told to force what is already due.
  const queued = routeVerdict.get(key)?.act === "retry";
  warnings.push(
    now.length
      ? `${key}: ${what} seit ${r.firstSeen} (${days(r.firstSeen)} Tage, ${r.source}${r.orsProfile ? `, ${r.orsProfile}` : ""}) – ${now.join("; ")}${kept ? `; die ${kept}-Route bleibt` : ""}\n       ${
          queued
            ? "Koordinaten sind korrigiert – der nächste bun run data:build fragt von selbst neu"
            : `Koordinaten in data/*.json korrigieren oder check an ${where} mit Begründung setzen – der nächste Lauf versucht es dann von selbst (erzwingen: bun run data:build --retry-rejected)`
        }`
      : `${key}: ${what} seit ${r.firstSeen}, würde mit den heutigen Grenzen bestehen (${scope}) – der nächste bun run data:build versucht es erneut`,
  );
  if (EXPLAIN)
    explained.push(
      `${now.length ? "✗" : "↺"} ${key.padEnd(36)} ${r.source.padEnd(4)} ${values(r.metrics)} (${what}${now.length ? (queued ? ", Eingaben geändert – wird neu gefragt" : "") : `, würde jetzt bestehen – ${scope}`})`,
    );
}

// Generated keys that no longer belong to a pass or tour are stale, not wrong.
if (passes && tours) {
  const ascentKeys = new Set(
    passes.flatMap((p) => p.ascents.map((_, i) => ascentKey(p.slug, i))),
  );
  // Routes exist for ascents and tours, profiles for ascents only.
  const routeKeys = new Set([
    ...ascentKeys,
    ...tours.map((t) => tourKey(t.slug)),
  ]);
  for (const key of Object.keys(routes ?? {}))
    if (!routeKeys.has(key))
      warnings.push(`routes.json: verwaiste Route ${key}`);
  for (const key of Object.keys(profiles ?? {}))
    if (!ascentKeys.has(key))
      warnings.push(`profiles.json: verwaistes Profil ${key}`);
  for (const key of [
    ...Object.keys(meta ?? {}),
    ...Object.keys(rejected ?? {}),
  ])
    if (!routeKeys.has(key))
      warnings.push(`routes-meta/rejected.json: verwaister Schlüssel ${key}`);
  const slugs = new Set(passes.map((p) => p.slug));
  for (const key of Object.keys(climate ?? {}))
    if (!slugs.has(key))
      warnings.push(`climate.json: verwaiste Klimareihe ${key}`);
  for (const key of Object.keys(summits ?? {}))
    if (!slugs.has(key))
      warnings.push(`summits.json: verwaiste Gipfelhöhe ${key}`);
  // Photos are keyed by entity, not by route: `pass:…`, `tour:…`, `town:…`.
  const entityKeys = new Set([
    ...passes.map((p) => entityKey("pass", p.slug)),
    ...tours.map((t) => entityKey("tour", t.slug)),
    ...(towns ?? []).map((t) => entityKey("town", t.slug)),
  ]);
  for (const key of Object.keys(photos ?? {}))
    if (!entityKeys.has(key))
      warnings.push(`photos.json: verwaiste Fotos ${key}`);
}

if (EXPLAIN) {
  console.log(
    "Gemessene Werte je Route (✗ = verletzt eine Grenze aus scripts/lib/validate.ts, ↺ = abgewiesen, würde heute bestehen):",
  );
  for (const line of explained.toSorted()) console.log(`  ${line}`);
  console.log();
}
const rejectedCount = Object.keys(rejected ?? {}).length;
// Information, not a warning: a pass carries every side that is a classic
// climb, and a single-sided one says in its note why the other side is not
// (a motorway feeder, a gravel track, a tunnel). The count is printed in every
// data PR so the number stays visible; the note is the honest state for many
// of them, so nothing here nags (docs/plans/24-depth-per-destination.md).
const singleSided = (passes ?? []).filter(
  (p) => p.type === "pass" && p.ascents.length === 1,
).length;
// Also information: a road outside every destination is fine when it is a
// lone road nobody would build a holiday around, and a gap in the areas when
// it is not. The list makes that a decision the curator sees.
const alone = passes && destinations ? standalone(destinations, passes) : [];
// The snow cover closes an unpaved road (plan 27); a series without it grades
// such a road by every other rung and never closes it. Only those roads are
// counted – a paved road never reads the cover – and the next `data:build`
// asks the archive for them again (`ARCHIVE_DAILY`, `lacksClimate`). Counted,
// not warned: that is a run, not a bug.
const unpaved = (passes ?? []).filter((p) => isUnpaved(p.surface));
const uncovered = climate ? unpaved.filter((p) => lacksCover(p, climate)) : [];
if (uncovered.length)
  console.log(
    `INFO  Schneedecke (coverPct) fehlt bei ${uncovered.length} von ${unpaved.length} ungeteerten Straßen (${uncovered.map((p) => p.slug).join(", ")}) – der nächste data:build holt sie nach; bis dahin werden sie nie „gesperrt“ (Plan 27)`,
  );
if (alone.length)
  console.log(
    `INFO  ${alone.length} Straßen in keinem Reiseziel: ${alone.join(", ")}`,
  );
// The English prose (plan 08): a missing field falls back to German in the
// English UI, so the gap is counted rather than failed – and an entry for a
// slug that no longer exists is a warning, like any other orphan.
const translationGaps: string[] = [];
const coverage = (
  what: string,
  list: { slug: string }[] | null,
  translations: Record<string, object> | null,
  /** The translatable fields, as the schema of the English file names them. */
  fields: readonly string[],
) => {
  if (!list || !translations) return;
  const slugs = new Set(list.map((x) => x.slug));
  for (const key of Object.keys(translations))
    if (!slugs.has(key))
      warnings.push(`i18n/en/${what}.json: verwaister Eintrag ${key}`);
  for (const field of fields) {
    const missing = list.filter(
      (x) =>
        (x as Record<string, unknown>)[field] !== undefined &&
        (translations[x.slug] as Record<string, unknown> | undefined)?.[
          field
        ] === undefined,
    ).length;
    if (missing)
      translationGaps.push(`${what}.${field} ${missing}/${list.length}`);
  }
};
// The ascent labels are an array matched by index and checked on their own below.
coverage(
  "passes",
  passes,
  passesEn,
  Object.keys(PassTranslation.shape).filter((f) => f !== "ascents"),
);
// The ascent labels are matched by index, so a list of the wrong length
// would put a label on the wrong side – a warning, unlike a missing field.
for (const p of passes ?? []) {
  const labels = passesEn?.[p.slug]?.ascents;
  if (labels && labels.length !== p.ascents.length)
    warnings.push(
      `i18n/en/passes.json: ${p.slug} hat ${labels.length} Auffahrtsnamen, die Straße ${p.ascents.length}`,
    );
}
if (passes && passesEn) {
  const missing = passes.filter((p) => !passesEn[p.slug]?.ascents).length;
  if (missing)
    translationGaps.push(`passes.ascents ${missing}/${passes.length}`);
}
coverage("tours", tours, toursEn, Object.keys(TourTranslation.shape));
coverage("towns", towns, townsEn, Object.keys(TownTranslation.shape));
coverage(
  "destinations",
  destinations,
  destinationsEn,
  Object.keys(DestinationTranslation.shape),
);
// The portraits (`data/portraits.json`): matched to the ascents by index, so a
// list of the wrong length is an error – it would put one side's words on the
// other. The judgement is only asked where there is a choice: a climb with two
// sides or more.
if (passes && portraits) {
  const bySlug = new Map(passes.map((p) => [p.slug, p]));
  for (const [slug, portrait] of Object.entries(portraits)) {
    const p = bySlug.get(slug);
    if (!p) {
      errors.push(`portraits.json: kein Pass ${slug}`);
      continue;
    }
    if (portrait.sides.length !== p.ascents.length)
      errors.push(
        `portraits.json: ${slug} beschreibt ${portrait.sides.length} Seiten, die Straße hat ${p.ascents.length} Auffahrten`,
      );
    // Only a road with a top to cross offers a way up and a way down: a
    // Steige's sides both end at the plateau's edge, and the road carries on.
    const choice =
      (p.type === "pass" || p.type === "spur") && p.ascents.length >= 2;
    for (const [i, side] of portrait.sides.entries()) {
      if (choice && !side.bestAs)
        warnings.push(
          `portraits.json: ${slug} [${i}] ohne bestAs, obwohl die Straße zwei Seiten hat`,
        );
      if (!choice && side.bestAs)
        errors.push(
          `portraits.json: ${slug} [${i}] hat bestAs, aber keine Wahl der Richtung (${choice ? "" : p.ascents.length < 2 ? "eine Seite" : p.type})`,
        );
    }
  }
  const missing = passes.filter((p) => !portraits[p.slug]).length;
  if (missing)
    console.log(
      `INFO  Porträt fehlt bei ${missing} von ${passes.length} Straßen (portraits.json)`,
    );
  if (portraitsEn) {
    for (const [slug, t] of Object.entries(portraitsEn)) {
      const own = portraits[slug];
      if (!own)
        warnings.push(`i18n/en/portraits.json: verwaister Eintrag ${slug}`);
      else if (t.sides && t.sides.length !== own.sides.length)
        warnings.push(
          `i18n/en/portraits.json: ${slug} hat ${t.sides.length} Seiten, das Porträt ${own.sides.length}`,
        );
    }
    const slugs = Object.keys(portraits);
    const intros = slugs.filter((s) => !portraitsEn[s]?.intro).length;
    if (intros)
      translationGaps.push(`portraits.intro ${intros}/${slugs.length}`);
    const sides = slugs.filter(
      (s) =>
        portraits[s]!.sides.length > 0 &&
        !portraitsEn[s]?.sides?.every((x) => x.character),
    ).length;
    if (sides) translationGaps.push(`portraits.sides ${sides}/${slugs.length}`);
  }
}
// The drive from home (plan 36): every origin a row, every row every road,
// loop, town and area – a target added since the last `data:drive` would
// pass the drive chip never, which reads as "too far" rather than "unknown".
if (origins && drive && passes && tours && towns && destinations) {
  const keys = new Set([
    ...driveTargets(passes, tours, towns, destinations).map((t) => t.key),
    ...destinations.map((d) => entityKey("destination", d.slug)),
  ]);
  for (const o of origins) {
    const row = drive[o.slug];
    const missing = row
      ? [...keys].filter((k) => !(k in row)).length
      : keys.size;
    if (missing)
      warnings.push(
        `Anreise ab ${o.slug}: ${missing} Ziele ohne Fahrzeit (bun run data:drive)`,
      );
  }
}
// The road classes (plan 37) are keyed like the routes; a key whose route
// is gone measures a road that no longer exists, and the panel would never
// read it – an error, as for every other generated file.
if (roadClasses && routes) {
  const orphans = Object.keys(roadClasses).filter((k) => !routes[k]);
  if (orphans.length)
    errors.push(
      `road-classes.json: ${orphans.length} Auffahrten ohne Route (${orphans.slice(0, 3).join(", ")} …) – bun run data:roadclass --refresh`,
    );
  const stale = Object.entries(roadClasses).filter(
    ([k, e]) => routes[k] && e.route !== routeStamp(routes[k]),
  ).length;
  if (stale)
    warnings.push(
      `road-classes.json: ${stale} Auffahrten seit der Messung neu geroutet (bun run data:roadclass)`,
    );
}
if (translationGaps.length)
  console.log(
    `INFO  Englische Texte fehlen (Rückfall auf Deutsch): ${translationGaps.join(", ")}`,
  );
// Printed last, after every check has had its say: the portrait checks above
// push errors too, and printed any earlier those were counted in the summary
// but never named.
for (const w of warnings) console.warn(`WARN  ${w}`);
for (const e of errors) console.error(`FEHLER ${e}`);
console.log(
  `${passes?.length ?? 0} Pässe (${singleSided} davon einseitig), ${tours?.length ?? 0} Touren, ${towns?.length ?? 0} Orte, ${destinations?.length ?? 0} Reiseziele · ${Object.keys(routes ?? {}).length} Routen geprüft${
    rejectedCount ? `, ${rejectedCount} abgewiesen` : ""
  } · ${errors.length} Fehler, ${warnings.length} Warnungen`,
);
if (errors.length) process.exit(1);
