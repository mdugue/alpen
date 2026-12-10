/**
 * What the opening days of past years say about a half-month: how many of its
 * days the road was open, on average over the last complete seasons. Pure –
 * the record is `data/generated/openings.json` (`scripts/build-openings.ts`),
 * read once on the server in `lib/data.ts`, and what reaches the heuristic
 * and the page is the summary below, 24 shares and three days each way.
 *
 * The share replaces the curated window for the roads that have one
 * (`passVerdict` in `lib/status.ts`): a half-month the road was closed on
 * more than half of its days reads "oft gesperrt", one it was closed on some
 * of them "eingeschränkt". That is the window rule the curator meant –
 * openings move by weeks from one winter to the next – with the weeks
 * counted instead of guessed.
 */
import { periodAt } from "@/lib/period";
import type { OpeningRecord, Period } from "@/lib/types";

/** The seasons a summary is made of: the most recent complete ones. */
export const OPENING_YEARS = 10;
/** Fewer complete seasons than this are an anecdote, not a record. */
export const OPENING_MIN_YEARS = 5;
/** Open on fewer of a half-month's days than this: "oft gesperrt". */
export const OPEN_SHARE_CLOSED = 0.5;
/** Open on fewer than this, but not fewer than the above: "eingeschränkt". */
export const OPEN_SHARE_LIMITED = 0.9;

/** One opening or closing day, three ways: the earliest, the middle, the latest. */
export interface DaySpread {
  earliest: string;
  median: string;
  latest: string;
}

/** What a pass's record says, as the heuristic and the panel read it. */
export interface OpeningSummary {
  /** The first and last season counted. */
  from: number;
  to: number;
  /** Seasons counted (≤ `OPENING_YEARS`). */
  years: number;
  /** Share of days open per half-month, index 0 = early January. */
  shares: number[];
  opens: DaySpread;
  closes: DaySpread;
}

const MONTH_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const MONTH_START = MONTH_DAYS.map((_, i) =>
  MONTH_DAYS.slice(0, i).reduce((a, b) => a + b, 0),
);

/** "06-28" → day of a non-leap year, 0 = 1 January. */
export const dayOfYear = (md: string): number => {
  const [m, d] = md.split("-").map(Number);
  return MONTH_START[m! - 1]! + d! - 1;
};

/** The days of half-month `i` (0 = 1–15 January) as days of the year. */
const halfMonthDays = (i: number): number[] => {
  const m = Math.floor(i / 2);
  const first = i % 2 ? 15 : 0;
  const last = i % 2 ? MONTH_DAYS[m]! : 15;
  return Array.from(
    { length: last - first },
    (_, k) => MONTH_START[m]! + first + k,
  );
};

const spreadOf = (days: string[], wraps = false): DaySpread => {
  // A closing in January belongs after December, not before May.
  const key = (md: string) => dayOfYear(md) + (wraps && md < "07" ? 365 : 0);
  const sorted = days.toSorted((a, b) => key(a) - key(b));
  return {
    earliest: sorted[0]!,
    latest: sorted.at(-1)!,
    // The lower of an even pair, so the median is a day that happened.
    median: sorted[Math.floor((sorted.length - 1) / 2)]!,
  };
};

/**
 * The summary of a record, or null where it holds fewer than
 * `OPENING_MIN_YEARS` complete seasons – or none at all, as for a road the
 * site keeps open all year, which the curated `season: null` already says.
 */
export const openingSummary = (
  record: OpeningRecord | undefined,
): OpeningSummary | null => {
  if (!record) return null;
  const seasons = Object.entries(record.years)
    .filter((e): e is [string, [string, string]] => e[1].every(Boolean))
    .map(([year, [opens, closes]]) => ({ closes, opens, year: Number(year) }))
    .toSorted((a, b) => b.year - a.year)
    .slice(0, OPENING_YEARS);
  if (seasons.length < OPENING_MIN_YEARS) return null;

  const intervals = seasons.map((s) => {
    const o = dayOfYear(s.opens);
    const c = dayOfYear(s.closes);
    // The Flüela closes in January: the season runs past the year's end.
    return [o, c < o ? c + 365 : c] as const;
  });
  const isOpen = (d: number) =>
    intervals.map(
      ([o, c]) => (d >= o && d < c) || (d + 365 >= o && d + 365 < c),
    );
  const shares = Array.from({ length: 24 }, (_, i) => {
    const days = halfMonthDays(i);
    const open = days.flatMap(isOpen).filter(Boolean).length;
    return Math.round((open / (days.length * seasons.length)) * 100) / 100;
  });
  const wraps = intervals.some(([, c]) => c >= 365);
  return {
    closes: spreadOf(
      seasons.map((s) => s.closes),
      wraps,
    ),
    from: seasons.at(-1)!.year,
    opens: spreadOf(seasons.map((s) => s.opens)),
    shares,
    to: seasons[0]!.year,
    years: seasons.length,
  };
};

/** Every record's summary, leaving out the ones too short to count. */
export const openingSummaries = (
  records: Record<string, OpeningRecord>,
): Record<string, OpeningSummary> =>
  Object.fromEntries(
    Object.entries(records).flatMap(([slug, record]) => {
      const summary = openingSummary(record);
      return summary ? [[slug, summary]] : [];
    }),
  );

/**
 * A window as the curated `season` field writes it, from 24 flags of "not
 * closed": the first half-month of the run and the first closed one after
 * it. Null where nothing is closed. A run across the new year starts where it
 * starts and ends in January, which the curated field cannot hold – the
 * reader decides what to make of `closes < opens`.
 */
export const windowOfOpen = (open: boolean[]): [Period, Period] | null => {
  if (open.every(Boolean) || !open.some(Boolean)) return null;
  const start = open.findIndex((o, i) => o && !open[(i + 23) % 24]);
  let end = start;
  while (open[end % 24]) end += 1;
  return [periodAt(start), periodAt(end)];
};

/** The record's window, in the curated field's terms (`OPEN_SHARE_CLOSED`). */
export const measuredWindow = (o: OpeningSummary): [Period, Period] | null =>
  windowOfOpen(o.shares.map((s) => s >= OPEN_SHARE_CLOSED));
