#!/usr/bin/env bun
/**
 * The road class under every ascent, from OpenStreetMap (plan 37).
 *
 *   bun run data:roadclass                  # every ascent not yet measured
 *   bun run data:roadclass --refresh        # all of them again
 *   bun run data:roadclass --only stelvio   # restrict to matching pass slugs
 *   bun run data:roadclass --min-fame 4     # the classics first
 *
 * Samples each stored route (`data/generated/routes.json`) at `SAMPLES`
 * points, asks OSM once per pass for the `highway` ways within `SNAP_M` of
 * them, and counts per ascent how many points lie on each class →
 * `data/generated/road-classes.json`. OSM is Overpass first and the map API
 * once Overpass has failed (`osmSource`, scripts/lib/osm.ts); the map API
 * answers one point per request, so a run on it samples `FALLBACK_SAMPLES`
 * points instead – coarser, but a mean over eight points still lands on the
 * same level. What a run gets is written every twenty passes, so a host that
 * gives up mid-run loses little; the next run takes up where it stopped. The app turns the counts into the measured
 * traffic level beside the editorial one (`measuredTraffic`, lib/measured.ts).
 */
import type { RoadClasses } from "../lib/types";
import { mustRead, writeData } from "./lib/data-files";
import { osmSource } from "./lib/osm";
import {
  FALLBACK_SAMPLES,
  SAMPLES,
  SNAP_M,
  classCounts,
  samplePoints,
} from "./lib/road-classes";
import { liveTransport } from "./lib/transport";

const flag = (name: string) => process.argv.includes(name);
const arg = (name: string) =>
  flag(name) ? (process.argv[process.argv.indexOf(name) + 1] ?? "") : "";
const only = arg("--only");
const minFame = Number(arg("--min-fame") || 0);

const passes = await mustRead("passes.json");
const routes = await mustRead("generated/routes.json");
const stored = await mustRead("generated/road-classes.json");
const out: Record<string, RoadClasses> = flag("--refresh") ? {} : stored;
const osm = osmSource({ log: console.log, transport: liveTransport() });

let asked = 0;
let failed = 0;
for (const pass of passes.filter(
  (p) => p.slug.includes(only) && p.fame >= minFame,
)) {
  const keys = pass.ascents
    .map((_, i) => `${pass.slug}:${i}`)
    .filter((k) => routes[k] && !out[k]);
  if (keys.length === 0) continue;
  // Read per pass, not once: the run switches hosts after the first failure.
  const n = osm.fallback === null ? SAMPLES : FALLBACK_SAMPLES;
  const samples = keys.map((k) => samplePoints(routes[k]!, n));
  try {
    const near = await osm.roads(samples.flat(), SNAP_M / 1000);
    const ways = near.map((w) => ({
      geometry: w.geometry,
      highway: w.tags?.highway ?? "",
    }));
    for (const [j, k] of keys.entries())
      out[k] = classCounts(samples[j]!, ways);
  } catch (error) {
    failed += 1;
    console.warn(`WARN  ${pass.slug}: ${(error as Error).message}`);
  }
  asked += 1;
  if (asked % 20 === 0) {
    await writeData("generated/road-classes.json", out);
    console.log(`  ${asked} Pässe …`);
  }
}
await writeData("generated/road-classes.json", out);
console.log(
  `\n${asked - failed} von ${asked} Pässen gelesen, ${Object.keys(out).length} Auffahrten → data/generated/road-classes.json`,
);
if (failed) process.exitCode = 1;
