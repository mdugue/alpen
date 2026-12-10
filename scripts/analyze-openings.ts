#!/usr/bin/env bun
/**
 * The calibration of the curated season windows against what the cantons did.
 *
 *   bun run analyze:openings
 *
 * For every pass with a record in `data/generated/openings.json` (the Swiss
 * passes alpen-paesse.ch follows), the window a curator wrote down in
 * `passes.json` is read the way the heuristic reads it without the record –
 * closed outside, "Randzeit" at its first and last half-month, nothing inside
 * – and set against the share of days the road was actually open in the last
 * `OPENING_YEARS` seasons, read the way the heuristic reads it with the
 * record (`OPEN_SHARE_CLOSED`, `OPEN_SHARE_LIMITED`).
 *
 * Sections:
 *   1. Per pass: the curated window, the measured one, the shift of each end
 *      in half-months (+ = the curator is late), and how many of the 24
 *      half-months the two readings agree on.
 *   2. The totals: agreement over every (pass, half-month) pair, and how the
 *      disagreements split – a road called open that was closed is the
 *      expensive mistake, one called closed that was open the cheap one.
 *   3. The roads the site keeps open all year, against their curated window.
 *
 * It tabulates and judges nothing new: both readings are the app's own.
 */
import openingsJson from "../data/generated/openings.json" with { type: "json" };
import passesJson from "../data/passes.json" with { type: "json" };
import {
  measuredWindow,
  OPEN_SHARE_CLOSED,
  OPEN_SHARE_LIMITED,
  openingSummary,
  windowOfOpen,
} from "../lib/openings";
import type { OpeningSummary } from "../lib/openings";
import { periodAt } from "../lib/period";
import * as S from "../lib/schema";
import type { Pass, Period } from "../lib/types";

const passes = S.Passes.parse(passesJson);
const records = S.Openings.parse(openingsJson);

/** The window reading alone: 0 closed, 1 limited, 2 open. */
type Reading = 0 | 1 | 2;
const WORD = ["gesperrt", "Randzeit", "offen"] as const;

const curated = (pass: Pass, t: Period): Reading => {
  const s = pass.season;
  if (!s) return 2;
  if (t < s.opens || t >= s.closes) return 0;
  if (t < s.opens + 0.5 || t >= s.closes - 0.5) return 1;
  return 2;
};

const measured = (o: OpeningSummary, i: number): Reading => {
  const share = o.shares[i]!;
  if (share < OPEN_SHARE_CLOSED) return 0;
  if (share < OPEN_SHARE_LIMITED) return 1;
  return 2;
};

const fmtWindow = (w: [Period, Period] | null) =>
  w ? `${String(w[0]).padStart(4)} – ${String(w[1]).padEnd(4)}` : "ganzjährig ";
const shift = (a: number, b: number) => {
  // Half-months, the short way round the year.
  const d = (((a - b) * 2 + 36) % 24) - 12;
  return `${d > 0 ? "+" : ""}${d}`.padStart(3);
};

let pairs = 0;
let agree = 0;
const confusion: number[][] = [
  [0, 0, 0],
  [0, 0, 0],
  [0, 0, 0],
];
const opensShift: number[] = [];
const closesShift: number[] = [];

console.log(
  "1. Kuratiertes Fenster gegen die Öffnungsdaten (Halbmonate, + = kuratiert später)\n",
);
console.log(
  `   ${"Pass".padEnd(28)} ${"kuratiert".padEnd(13)} ${"gemessen".padEnd(13)} auf  zu  gleich  Jahre`,
);
for (const pass of passes) {
  const o = openingSummary(records[pass.slug]);
  if (!o) continue;
  const cur = windowOfOpen(
    Array.from({ length: 24 }, (_, i) => curated(pass, periodAt(i)) > 0),
  );
  const mea = measuredWindow(o);
  let same = 0;
  for (let i = 0; i < 24; i += 1) {
    const c = curated(pass, periodAt(i));
    const m = measured(o, i);
    confusion[m]![c]! += 1;
    pairs += 1;
    if (c === m) {
      same += 1;
      agree += 1;
    }
  }
  const dOpen = cur && mea ? shift(cur[0], mea[0]) : "  –";
  const dClose = cur && mea ? shift(cur[1], mea[1]) : "  –";
  if (cur && mea) {
    opensShift.push(Number(dOpen));
    closesShift.push(Number(dClose));
  }
  console.log(
    `   ${pass.slug.padEnd(28)} ${fmtWindow(cur)} ${fmtWindow(mea)} ${dOpen} ${dClose}  ${String(same).padStart(2)}/24  ${o.from}–${o.to}`,
  );
}

const mean = (xs: number[]) =>
  xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0;
console.log(
  `\n2. ${agree} von ${pairs} Halbmonaten gleich gelesen (${Math.round((agree / pairs) * 100)} %).`,
);
console.log(
  `   Mittlere Verschiebung: Öffnung ${mean(opensShift).toFixed(1)}, Sperrung ${mean(closesShift).toFixed(1)} Halbmonate.\n`,
);
console.log(
  `   gemessen ↓ / kuratiert →   ${WORD.map((w) => w.padStart(9)).join("")}`,
);
for (const [m, row] of confusion.entries())
  console.log(
    `   ${WORD[m]!.padEnd(25)} ${row.map((n) => String(n).padStart(9)).join("")}`,
  );

console.log("\n3. Laut alpen-paesse.ch ganzjährig offen:");
for (const pass of passes) {
  if (!records[pass.slug]?.allYear) continue;
  const s = pass.season;
  console.log(
    `   ${pass.slug.padEnd(28)} ${s ? `kuratiert ${s.opens}–${s.closes} ✗` : "kuratiert ganzjährig ✓"}`,
  );
}
