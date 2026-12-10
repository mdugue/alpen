// Relative on purpose: `lib/detail-assets.ts` imports this module, and it is
// loaded outside the bundler where the "@/" alias is not resolved.
import { ascentKey } from "./route-key";
import type { ElevationProfile, Pass, RoadClasses } from "./types";

/**
 * What the data says beside two editorial scales (plan 37): how hard a road
 * is, from its measured profile, and what kind of road OpenStreetMap takes
 * it for. Both stand beside the editorial value, never in its place –
 * principle 3: the 1–5 scales stay judgements, and the derived difficulty
 * says "abgeleitet" because it can disagree for good reasons (a short wall
 * a profile of 100 points smooths away).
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
  if (fiets < 0) return null;
  // The level is read off the rounded index, so the number the panel shows
  // and the level beside it never disagree at a cut.
  const shown = Math.round(fiets * 10) / 10;
  return { fiets: shown, level: levelOf(shown, FIETS_LEVELS) };
};

/**
 * The words the panel names a road with: what OSM classes it as, coarsest
 * first, everything below a tertiary road one word. A class says what a road
 * is built for, not how many cars use it – which is why the panel names it
 * and derives no level from it (plan 37, `bun run analyze:scales`).
 */
export const ROAD_WORDS = [
  "trunk",
  "primary",
  "secondary",
  "tertiary",
  "minor",
] as const;
export type RoadWord = (typeof ROAD_WORDS)[number];

const WORD_OF_CLASS: Partial<Record<string, RoadWord>> = {
  motorway: "trunk",
  primary: "primary",
  secondary: "secondary",
  tertiary: "tertiary",
  trunk: "trunk",
};

export const roadWordOf = (cls: string): RoadWord =>
  WORD_OF_CLASS[cls] ?? "minor";

/**
 * The kind of road a pass mostly runs on: the word most of its sampled
 * points carry, every side together, the coarser one on a tie. `null`
 * without a sample. Computed once per detail file, not per render.
 */
export const roadKind = (
  pass: Pass,
  classes: Partial<Record<string, { classes: RoadClasses }>>,
): RoadWord | null => {
  const counts = new Map<RoadWord, number>();
  for (const [i] of pass.ascents.entries())
    for (const [cls, k] of Object.entries(
      classes[ascentKey(pass.slug, i)]?.classes ?? {},
    ))
      counts.set(roadWordOf(cls), (counts.get(roadWordOf(cls)) ?? 0) + k);
  let main: RoadWord | null = null;
  // Coarsest first, and only a larger count overtakes: a tie stays coarse.
  for (const word of ROAD_WORDS)
    if ((counts.get(word) ?? 0) > (main ? (counts.get(main) ?? 0) : 0))
      main = word;
  return main;
};
