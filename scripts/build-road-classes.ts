#!/usr/bin/env bun
/**
 * The road class under every ascent, from OpenStreetMap (plan 37).
 *
 *   bun run data:roadclass                  # every ascent not yet measured
 *   bun run data:roadclass --refresh        # all of them again
 *   bun run data:roadclass --only stelvio   # restrict to matching pass slugs
 *   bun run data:roadclass --min-fame 4     # the classics first
 *   bun run data:roadclass --no-overpass    # straight to the OSM map API
 *
 * Samples each stored route (`data/generated/routes.json`) at `SAMPLES`
 * points, asks OSM once per pass for the `highway` ways within `ASK_KM` of
 * them, and counts per ascent how many points lie on each class →
 * `data/generated/road-classes.json`, with a stamp of the route
 * (`geometryHash`) so a re-routed ascent is measured again. OSM is Overpass
 * first and the map API once Overpass has failed (`osmSource`,
 * scripts/lib/osm.ts); the map API answers one point per request, so a run
 * on it samples `FALLBACK_SAMPLES` points instead – coarser, but a mean over
 * eight points still lands on the same level. What a run gets is written
 * every twenty passes, so a host that gives up mid-run loses little; the
 * next run takes up where it stopped. The detail files turn the counts
 * into the kind of road the panel names (`roadKind`, lib/measured.ts).
 */
import { ascentKey } from "../lib/route-key";
import type { RoadClassesEntry } from "../lib/types";
import { mustRead, writeData } from "./lib/data-files";
import { osmSource } from "./lib/osm";
import {
  FALLBACK_SAMPLES,
  ASK_KM,
  SAMPLES,
  classCounts,
  samplePoints,
} from "./lib/road-classes";
import { liveTransport } from "./lib/transport";
import { geometryHash } from "./lib/validate";

const flag = (name: string) => process.argv.includes(name);
const arg = (name: string) =>
  flag(name) ? (process.argv[process.argv.indexOf(name) + 1] ?? "") : "";
const only = arg("--only");
const minFame = Number(arg("--min-fame") || 0);

const passes = await mustRead("passes.json");
const routes = await mustRead("generated/routes.json");
const stored = await mustRead("generated/road-classes.json");
// A route that is gone takes its classes with it: they measure a road the
// app no longer has, and `data:check` refuses them.
const out = new Map<string, RoadClassesEntry>(
  Object.entries(flag("--refresh") ? {} : stored).filter(([k]) => routes[k]),
);
const save = () =>
  writeData("generated/road-classes.json", Object.fromEntries(out));
const osm = osmSource({
  log: console.log,
  overpass: !flag("--no-overpass"),
  transport: liveTransport(),
});

let asked = 0;
let failed = 0;
for (const pass of passes.filter(
  (p) => p.slug.includes(only) && p.fame >= minFame,
)) {
  // An ascent is measured again when its route changed since (principle 4).
  const stamps = new Map(
    pass.ascents.flatMap((_, i) => {
      const k = ascentKey(pass.slug, i);
      const geom = routes[k];
      return geom ? [[k, geometryHash(geom)] as const] : [];
    }),
  );
  const keys = [...stamps.keys()].filter(
    (k) => out.get(k)?.route !== stamps.get(k),
  );
  if (keys.length === 0) continue;
  // Read per pass, not once: the run switches hosts after the first failure.
  const n = osm.fallback === null ? SAMPLES : FALLBACK_SAMPLES;
  const samples = keys.map((k) => samplePoints(routes[k]!, n));
  try {
    const near = await osm.roads(samples.flat(), ASK_KM);
    const ways = near.map((w) => ({
      geometry: w.geometry,
      highway: w.tags?.highway ?? "",
    }));
    for (const [j, k] of keys.entries()) {
      const classes = classCounts(samples[j]!, ways);
      // No point on a road is a miss, not a measurement: the next run asks
      // again, and an entry for an older route does not stay meanwhile.
      if (Object.keys(classes).length > 0)
        out.set(k, { classes, route: stamps.get(k)! });
      else out.delete(k);
    }
  } catch (error) {
    failed += 1;
    console.warn(`WARN  ${pass.slug}: ${(error as Error).message}`);
  }
  asked += 1;
  if (asked % 20 === 0) {
    await save();
    console.log(`  ${asked} Pässe …`);
  }
}
await save();
console.log(
  `\n${asked - failed} von ${asked} Pässen gelesen, ${out.size} Auffahrten → data/generated/road-classes.json`,
);
if (failed) process.exitCode = 1;
