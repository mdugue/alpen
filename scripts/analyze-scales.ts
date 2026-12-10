#!/usr/bin/env bun
import profilesJson from "../data/generated/profiles.json" with { type: "json" };
import classesJson from "../data/generated/road-classes.json" with { type: "json" };
/**
 * The two editorial scales the data can check, against what it measures
 * (plan 37).
 *
 *   bun run analyze:scales            # both tables and the outliers
 *   bun run analyze:scales --all      # every road, not only the outliers
 *
 * Difficulty: the Fiets index of each road's hardest side
 * (`measuredDifficulty`, from `data/generated/profiles.json`) against the
 * editorial `difficulty`. Traffic: the mean road class under every side
 * (`measuredTraffic`, from `data/generated/road-classes.json`, `bun run
 * data:roadclass`) against the editorial `traffic`.
 *
 * Sections, per scale: how often the two agree, are one level apart, or
 * further; the confusion table; and the roads two or more levels apart –
 * the ones a curator should look at, not the ones to change blindly: a
 * measurement says nothing about a short wall a profile smooths away or a
 * secondary road nobody drives. `FIETS_LEVELS` was fitted with the first
 * section.
 */
import passesJson from "../data/passes.json" with { type: "json" };
import { measuredDifficulty, roadWordOf } from "../lib/measured";
import { ascentKey } from "../lib/route-key";
import * as S from "../lib/schema";
import type { Pass } from "../lib/types";

const passes = S.Passes.parse(passesJson);
const profiles = S.Profiles.parse(profilesJson);
const classes = S.RoadClassesFile.parse(classesJson);

/**
 * How busy each OSM class would be on the editorial scale – the level the
 * panel does not show, kept here to measure how far it is from the
 * judgement: a trunk road is a valley's through route, a primary road the
 * regional one, down to the lanes nobody drives unless they live there.
 */
const CLASS_TRAFFIC: Partial<Record<string, number>> = {
  motorway: 5,
  primary: 4,
  secondary: 3,
  tertiary: 2,
  trunk: 5,
};

/** The mean class level over every sampled point of a pass, and the share of each kind of road. */
const trafficOf = (pass: Pass) => {
  const counts: Record<string, number> = {};
  let n = 0;
  let sum = 0;
  for (const [i] of pass.ascents.entries())
    for (const [cls, k] of Object.entries(
      classes[ascentKey(pass.slug, i)]?.classes ?? {},
    )) {
      const word = roadWordOf(cls);
      counts[word] = (counts[word] ?? 0) + k;
      n += k;
      sum += (CLASS_TRAFFIC[cls] ?? 1) * k;
    }
  return n === 0 ? null : { counts, level: Math.round(sum / n), n };
};
const all = process.argv.includes("--all");

const report = (
  title: string,
  rows: { pass: Pass; editorial: number; level: number; note: string }[],
) => {
  console.log(`\n## ${title}: ${rows.length} Straßen gemessen\n`);
  if (rows.length === 0) return;
  const off = (r: (typeof rows)[number]) => Math.abs(r.level - r.editorial);
  const share = (k: number) =>
    `${Math.round((rows.filter((r) => off(r) === k).length / rows.length) * 100)} %`;
  console.log(
    `gleich ${share(0)}, eine Stufe ${share(1)}, zwei und mehr ${Math.round((rows.filter((r) => off(r) >= 2).length / rows.length) * 100)} %\n`,
  );
  console.log("redaktionell ↓ / abgeleitet →   1    2    3    4    5");
  for (let e = 1; e <= 5; e += 1)
    console.log(
      `${String(e).padStart(14)}               ${[1, 2, 3, 4, 5]
        .map((m) =>
          String(
            rows.filter((r) => r.editorial === e && r.level === m).length,
          ).padStart(4),
        )
        .join(" ")}`,
    );
  const shown = rows
    .filter((r) => all || off(r) >= 2)
    .toSorted(
      (a, b) => off(b) - off(a) || a.pass.slug.localeCompare(b.pass.slug),
    );
  if (shown.length === 0) return;
  console.log(all ? "\nAlle:" : "\nZwei Stufen und mehr auseinander:");
  for (const r of shown)
    console.log(
      `  ${r.pass.slug.padEnd(36)} redaktionell ${r.editorial}, abgeleitet ${r.level}  (${r.note})`,
    );
};

report(
  "Schwierigkeit (Fiets-Index der schwersten Seite)",
  passes.flatMap((pass) => {
    const m = measuredDifficulty(pass, profiles);
    return m
      ? [
          {
            editorial: pass.difficulty,
            level: m.level,
            note: `Fiets ${m.fiets}`,
            pass,
          },
        ]
      : [];
  }),
);
report(
  "Verkehr (Straßenklasse laut OSM)",
  passes.flatMap((pass) => {
    const m = trafficOf(pass);
    return m
      ? [
          {
            editorial: pass.traffic,
            level: m.level,
            note: Object.entries(m.counts)
              .toSorted((a, b) => b[1] - a[1])
              .map(([c, k]) => `${c} ${Math.round((k / m.n) * 100)} %`)
              .join(", "),
            pass,
          },
        ]
      : [];
  }),
);
