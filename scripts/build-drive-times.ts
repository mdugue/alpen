#!/usr/bin/env bun
/**
 * The drive from home: minutes by car from every city in `data/origins.json`
 * to every road, loop, town and area (plan 36).
 *
 *   bun run data:drive                  # every origin
 *   bun run data:drive --only muenchen  # restrict to matching origin slugs
 *
 * Writes `data/generated/drive-times.json`, one row per origin, keyed like
 * the page keys an entity (`pass:stelvio`, `destination:oisans`). ORS's
 * matrix answers up to `MATRIX_ELEMENTS` pairs per request, so a run of 40
 * origins over ~1,150 points (every ascent start) is about twenty requests of the 500 the key
 * gets a day. Times are ORS's car graph without traffic, rounded to minutes;
 * the app shows them as "abgeleitet" (`lib/drive.ts`).
 *
 * Run it when origins or targets are added: `data:check` reports a target
 * a row is missing.
 */
import { areaDrive, driveTargets } from "../lib/drive";
import { entityKey } from "../lib/route-key";
import type { DriveRow } from "../lib/types";
import { mustRead, writeData } from "./lib/data-files";
import { MATRIX_ELEMENTS, ors } from "./lib/hosts";
import { liveTransport } from "./lib/transport";

const only = process.argv.includes("--only")
  ? (process.argv[process.argv.indexOf("--only") + 1] ?? "")
  : "";

const origins = await mustRead("origins.json");
const destinations = await mustRead("destinations.json");
const targets = driveTargets(
  await mustRead("passes.json"),
  await mustRead("tours.json"),
  await mustRead("towns.json"),
  destinations,
);
// One matrix column per point; a target with several (a road's ascent
// starts) takes the shortest of its columns.
const points = targets.flatMap((t) => t.at);
const drive = await mustRead("generated/drive-times.json");
const transport = liveTransport();

const asked = origins.filter((o) => o.slug.includes(only));
const perRequest = Math.max(1, Math.floor(MATRIX_ELEMENTS / points.length));
for (let i = 0; i < asked.length; i += perRequest) {
  const batch = asked.slice(i, i + perRequest);
  const seconds = await ors.matrix(transport, batch, points);
  for (const [j, origin] of batch.entries()) {
    const row: DriveRow = {};
    let column = 0;
    for (const target of targets) {
      const first = column;
      const reached = target.at
        .map((_, k) => seconds[j]?.[first + k])
        .filter((s) => s !== null && s !== undefined);
      column += target.at.length;
      row[target.key] = reached.length
        ? Math.round(Math.min(...reached) / 60)
        : null;
    }
    for (const d of destinations)
      row[entityKey("destination", d.slug)] = areaDrive(row, d);
    drive[origin.slug] = row;
    const reached = Object.values(row).filter((m) => m !== null).length;
    console.log(
      `  ${origin.slug.padEnd(14)} ${reached}/${Object.keys(row).length} erreichbar`,
    );
  }
}

// An origin taken out of the list loses its row.
const wanted = new Set(origins.map((o) => o.slug));
await writeData(
  "generated/drive-times.json",
  Object.fromEntries(
    Object.entries(drive).filter(([slug]) => wanted.has(slug)),
  ),
);
console.log(
  `\n${asked.length} Startorte × ${Object.keys(drive[asked[0]?.slug ?? ""] ?? {}).length} Ziele → data/generated/drive-times.json`,
);
