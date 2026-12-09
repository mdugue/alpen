import { ascentKey } from "@/lib/route-key";
import type { ElevationProfile, Pass, RoadClasses } from "@/lib/types";

/**
 * The two editorial scales the data can check (plan 37): how hard a road is,
 * from its measured profile, and how busy, from the class OpenStreetMap
 * gives the road it runs on. Both are labelled "abgeleitet" wherever they
 * show, beside the editorial value, never in its place – principle 3: the
 * 1–5 scales stay judgements, and these are two measurements that can
 * disagree with them for good reasons (a busy secondary road in a tourist
 * valley, a short wall that a profile of 100 points smooths away).
 *
 * Pure. The heights come from `data/generated/profiles.json`, the classes
 * from `data/generated/road-classes.json` (`bun run data:roadclass`).
 */

/**
 * The Fiets index of one ascent, the measure climbbybike and the Dutch
 * cycling press rank climbs by: H²/(D·10) for a net rise H over a distance
 * D, both in metres, plus (T − 1000)/1000 for a top T above 1,000 m – thin
 * air and long winters count too. The net rise, not the summed gain: a
 * profile's noise adds metres a rider never climbs.
 */
export const fietsIndex = (p: ElevationProfile): number => {
  const rise = Math.max(0, p.top - p.start);
  const metres = Math.max(p.km * 1000, 1);
  return rise ** 2 / (metres * 10) + Math.max(0, (p.top - 1000) / 1000);
};

/**
 * The Fiets index at which a road moves up a level, 2 to 5. Fitted once to
 * the editorial scale over every road with a profile (`bun run
 * analyze:scales`): with these four cuts the measured level equals the
 * editorial one for about three roads in five, and is at most one level off
 * for 98 in 100.
 */
export const FIETS_LEVELS = [1, 3, 6, 10.5] as const;

const levelOf = (x: number, cuts: readonly number[]): number =>
  1 + cuts.filter((c) => x >= c).length;

/** A road's measured difficulty: its hardest side, as the editorial scale judges the hardest side. */
export const measuredDifficulty = (
  pass: Pass,
  profiles: Partial<Record<string, ElevationProfile>>,
): { level: number; fiets: number } | null => {
  let fiets = -1;
  for (const [i] of pass.ascents.entries()) {
    const p = profiles[ascentKey(pass.slug, i)];
    if (p) fiets = Math.max(fiets, fietsIndex(p));
  }
  return fiets < 0
    ? null
    : {
        fiets: Math.round(fiets * 10) / 10,
        level: levelOf(fiets, FIETS_LEVELS),
      };
};

/**
 * How busy each OSM road class is, on the editorial scale: a trunk road is
 * the through route of a valley, a primary road the regional one, down to
 * the lanes nobody drives unless they live there. What a road is classed
 * says what it is built for, not how many cars use it on a given day – the
 * reason this stays "abgeleitet".
 */
export const CLASS_TRAFFIC: Record<string, number> = {
  motorway: 5,
  primary: 4,
  residential: 1,
  secondary: 3,
  service: 1,
  tertiary: 2,
  track: 1,
  trunk: 5,
  unclassified: 1,
};

/** Classes OSM has that the scale does not name count as the quietest. */
const trafficOf = (cls: string): number => CLASS_TRAFFIC[cls] ?? 1;

/**
 * The words the panel names a road class with, coarsest first: what the
 * derived level is made of, so the raw value stays visible beside it
 * (principle 3). Everything below a tertiary road is one word.
 */
export type RoadWord = "trunk" | "primary" | "secondary" | "tertiary" | "minor";

const wordOf = (cls: string): RoadWord =>
  cls === "motorway" || cls === "trunk"
    ? "trunk"
    : cls === "primary" || cls === "secondary" || cls === "tertiary"
      ? cls
      : "minor";

/**
 * A road's measured traffic: the mean over its sampled points of what the
 * road under each is classed as, every side together, rounded to the scale,
 * with the share of each kind of road and the one it mostly runs on. `null`
 * without a sample.
 */
export const measuredTraffic = (
  pass: Pass,
  classes: Partial<Record<string, RoadClasses>>,
): {
  level: number;
  main: RoadWord;
  shares: Record<RoadWord, number>;
} | null => {
  const counts: Record<string, number> = {};
  let n = 0;
  for (const [i] of pass.ascents.entries())
    for (const [cls, k] of Object.entries(
      classes[ascentKey(pass.slug, i)] ?? {},
    )) {
      counts[cls] = (counts[cls] ?? 0) + k;
      n += k;
    }
  if (n === 0) return null;
  const mean =
    Object.entries(counts).reduce((s, [cls, k]) => s + trafficOf(cls) * k, 0) /
    n;
  const words: Record<RoadWord, number> = {
    minor: 0,
    primary: 0,
    secondary: 0,
    tertiary: 0,
    trunk: 0,
  };
  for (const [cls, k] of Object.entries(counts)) words[wordOf(cls)] += k;
  const kinds = Object.keys(words) as RoadWord[];
  let main: RoadWord = "minor";
  for (const r of kinds) if (words[r] > words[main]) main = r;
  const shares = Object.fromEntries(
    kinds.map((r) => [r, Math.round((words[r] / n) * 100) / 100]),
  ) as Record<RoadWord, number>;
  // Every class maps into 1–5, so the rounded mean does too.
  return { level: Math.round(mean), main, shares };
};
