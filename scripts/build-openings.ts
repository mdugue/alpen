#!/usr/bin/env bun
/**
 * The opening and closing days of past years for the Swiss passes.
 *
 *   bun run data:openings                 # every pass with `alpenPaesse`
 *   bun run data:openings --only susten   # restrict to matching slugs
 *
 * Writes `data/generated/openings.json`: per pass the days its winter closure
 * ended and began again, year by year, as alpen-paesse.ch lists them (the
 * cantons' own announcements, collected since 1992). The heuristic reads the
 * last `OPENING_YEARS` complete seasons of it in place of the curated window
 * (`lib/openings.ts`), so for these roads "oft gesperrt" is a share of days
 * that were closed rather than a curator's memory.
 *
 * Run it once a year, after the closures of November: a season enters the
 * record when the site has filled in its column. A page the parser cannot
 * read keeps the record it had – a changed layout is reported, not stored as
 * an empty year.
 */
import { mustRead, writeData } from "./lib/data-files";
import { alpenPaesse } from "./lib/hosts";
import { parseOpenings } from "./lib/openings";
import { liveTransport } from "./lib/transport";

const only = process.argv.includes("--only")
  ? (process.argv[process.argv.indexOf("--only") + 1] ?? "")
  : "";

const passes = await mustRead("passes.json");
const openings = await mustRead("generated/openings.json");
const transport = liveTransport();

const asked = passes.filter(
  (p) => p.alpenPaesse !== undefined && p.slug.includes(only),
);
let failed = 0;
for (const pass of asked) {
  const page = pass.alpenPaesse!;
  try {
    const record = parseOpenings(await alpenPaesse.page(transport, page));
    if (!record) {
      failed += 1;
      console.warn(`WARN  ${pass.slug}: Seite ${page} nicht lesbar, behalten`);
      continue;
    }
    openings[pass.slug] = record;
    const years = Object.keys(record.years);
    console.log(
      `  ${pass.slug.padEnd(28)} ${
        record.allYear
          ? "ganzjährig offen"
          : `${years.length} Jahre (${years[0]}–${years.at(-1)})`
      }`,
    );
  } catch (error) {
    failed += 1;
    console.warn(`WARN  ${pass.slug}: ${(error as Error).message}`);
  }
}

// A pass that lost its `alpenPaesse` loses its record too: the file says
// what the curated list asks for, nothing it once asked for.
const wanted = new Set(passes.filter((p) => p.alpenPaesse).map((p) => p.slug));
const kept = Object.fromEntries(
  Object.entries(openings).filter(([slug]) => wanted.has(slug)),
);

await writeData("generated/openings.json", kept);
console.log(
  `\n${asked.length - failed} von ${asked.length} Pässen gelesen → data/generated/openings.json`,
);
if (failed) process.exitCode = 1;
