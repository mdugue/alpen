import originsJson from "@/data/origins.json";
import { DRIVE_NONE } from "@/lib/app-state";
import type { EntityKind } from "@/lib/app-state";
import type { Lang, Messages } from "@/lib/i18n";
import { fill } from "@/lib/i18n/fill";
import { entityKey } from "@/lib/route-key";
import type {
  Destination,
  DriveRow,
  LatLon,
  Origin,
  Pass,
  Tour,
  Town,
} from "@/lib/types";

/**
 * The drive from home (plan 36): how long the car takes from one of the
 * cities in `data/origins.json` to every road, loop, town and area. Measured
 * once on ORS's car graph (`scripts/build-drive-times.ts`), without traffic
 * or breaks, a ferry counted at its crossing time – which is why every place that shows it says
 * "abgeleitet" and "ohne Stau", and why the chips ask in whole hours rather
 * than minutes.
 *
 * Pure: the targets the script measures, the one question every list asks
 * (`withinDrive`) and the panel's line (`driveText`); the chip's options are
 * `DRIVE_OPTIONS` in `lib/app-state.ts`, beside the other thresholds.
 */

/**
 * What one drive time is measured to: the key it is filed under and the
 * points that count as arriving – the time is the shortest drive to any of
 * them.
 */
export interface DriveTarget {
  key: string;
  at: LatLon[];
}

/**
 * Where a drive ends, per kind: a road at the foot of any of its ascents
 * (`from` – where the car is parked and the ride begins, and a point the car
 * graph reaches, which a car-free top is not), a loop at its first waypoint,
 * a town in its centre. An area is as near as its nearest base town
 * (`areaDrive`); only one without a base town is measured, to its centre.
 */
export const driveTargets = (
  passes: readonly Pass[],
  tours: readonly Tour[],
  towns: readonly Town[],
  destinations: readonly Destination[],
): DriveTarget[] => [
  ...passes.map((p) => ({
    at: p.ascents.map((a) => a.from),
    key: entityKey("pass", p.slug),
  })),
  ...tours.map((t) => ({
    at: [t.waypoints[0]!],
    key: entityKey("tour", t.slug),
  })),
  ...towns.map((t) => ({
    at: [{ lat: t.lat, lon: t.lon }],
    key: entityKey("town", t.slug),
  })),
  ...destinations
    .filter((d) => d.baseTowns.length === 0)
    .map((d) => ({ at: [d.center], key: entityKey("destination", d.slug) })),
];

/**
 * The drive to an area: to the nearest of its base towns, which is where a
 * visitor books the hotel. An area's centre lies in the mountains, often
 * nowhere a car can stop; an area without a base town keeps what was
 * measured to its centre.
 */
export const areaDrive = (row: DriveRow, d: Destination): number | null => {
  const times = d.baseTowns
    .map((slug) => row[entityKey("town", slug)])
    .filter((m) => m !== null && m !== undefined);
  return times.length
    ? Math.min(...times)
    : (row[entityKey("destination", d.slug)] ?? null);
};

/**
 * Every key a drive row holds: each target, and every area – the ones with
 * base towns are filled by `areaDrive` rather than measured. What
 * `data:drive` writes and `data:check` holds the rows to.
 */
export const driveKeys = (
  passes: readonly Pass[],
  tours: readonly Tour[],
  towns: readonly Town[],
  destinations: readonly Destination[],
): string[] => [
  ...new Set([
    ...driveTargets(passes, tours, towns, destinations).map((t) => t.key),
    ...destinations.map((d) => entityKey("destination", d.slug)),
  ]),
];

/**
 * Whether an entity passes the drive chip. Without a chip, or while the
 * chosen origin's table is still on its way, everything passes: a list that
 * empties for the second a file takes to arrive says something false. Once
 * it is there, a place no road reaches (an island) does not pass.
 */
export const withinDrive = (
  row: DriveRow | null,
  maxHours: number,
  kind: EntityKind,
  slug: string,
): boolean => {
  if (maxHours === DRIVE_NONE || !row) return true;
  const minutes = row[entityKey(kind, slug)];
  return minutes !== null && minutes !== undefined && minutes <= maxHours * 60;
};

/**
 * The cities a drive may start from, as curated. Small enough to travel with
 * the code that names them (the token, the chips); `data:check` holds the
 * file to its schema.
 */
export const ORIGINS: readonly Origin[] = originsJson;

export const originBySlug = (slug: string): Origin | undefined =>
  slug ? ORIGINS.find((o) => o.slug === slug) : undefined;

/** The origin's name in the page's language. */
export const originName = (o: Origin, lang: Lang): string =>
  lang === "en" ? (o.nameEn ?? o.name) : o.name;

/** "3 h 40 min", "45 min" – minutes rounded to five, which is all the measure carries. */
export const driveTime = (minutes: number, w: Messages): string => {
  const say = w.panel.drive;
  const rounded = Math.round(minutes / 5) * 5;
  const h = Math.floor(rounded / 60);
  const m = rounded % 60;
  if (h === 0) return fill(say.minutes, { m });
  return m === 0 ? fill(say.hoursOnly, { h }) : fill(say.hours, { h, m });
};

/**
 * The panel's line: how far this entity is from the chosen origin, or that
 * no road leads there. `null` while no origin is chosen or its file is on
 * its way – the line then is not there rather than wrong.
 */
export const driveText = (
  row: DriveRow | null,
  origin: string,
  kind: EntityKind,
  slug: string,
  w: Messages,
): string | null => {
  const o = originBySlug(origin);
  if (!o || !row) return null;
  const minutes = row[entityKey(kind, slug)] ?? null;
  const name = originName(o, w.lang);
  return minutes === null
    ? fill(w.panel.drive.noRoad, { origin: name })
    : fill(w.panel.drive.line, { origin: name, time: driveTime(minutes, w) });
};
