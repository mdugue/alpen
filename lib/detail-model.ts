import type { Selection } from "@/lib/app-state";
import {
  areaText,
  areaVerdict,
  baseOf,
  basesOf,
  baseText,
  destinationsOfTown,
} from "@/lib/destination";
import type { Bases, BaseVerdict, DerivedVerdict } from "@/lib/destination";
import { portraitOf, profilesOf, roadClassesOf } from "@/lib/detail-state";
import type { DetailState } from "@/lib/detail-state";
import { driveText } from "@/lib/drive";
import { fill, surfaceWord } from "@/lib/i18n";
import type { Messages } from "@/lib/i18n";
import { measuredDifficulty, measuredTraffic } from "@/lib/measured";
import type { PageBundle } from "@/lib/page-data";
import { periodIndex, periodLabel } from "@/lib/period";
import { crossingOf } from "@/lib/portrait";
import { reachedPasses, reachedTowns, withinReach } from "@/lib/reach";
import type { Reach, ReachKind } from "@/lib/reach";
import { TOUR_TYPES } from "@/lib/regions";
import type { TourTypeName } from "@/lib/regions";
import { entityKey } from "@/lib/route-key";
import { isPastEdition, latestEditions } from "@/lib/rows";
import {
  bestText,
  cellAt,
  climateText,
  inputAt,
  reasonParagraph,
  seasonText,
  signalsOf,
  statusRank,
  tourSeasonText,
  tourText,
} from "@/lib/status";
import type { Year, YearCell } from "@/lib/status";
import type {
  ClimateBucket,
  ClimateYear,
  Destination,
  DriveRow,
  LatLon,
  Pass,
  PassPortrait,
  Period,
  Tour,
  Town,
} from "@/lib/types";
import { fmt } from "@/lib/utils";

/**
 * What the detail panel shows, as a value.
 *
 * The panel was a shell that found the entity, cast it seven times, branched
 * on its kind three more and handed all nineteen of its props to whichever
 * branch won – which is why adding a field to what a pass shows meant reading
 * a thousand lines to find out who else was passing it on
 * (docs/plans/31-panel-model.md). `detailModel` resolves once and returns one
 * discriminated value; the four kind modules under `components/panel/` take
 * their half of it and render markup.
 *
 * It is a pure function of the page's data and three pieces of browser state,
 * all of them arguments: the chosen half-month, what the pointer is over, and
 * where the entity's detail file has got to. Nothing here reads a hook, a
 * storage key or the DOM.
 */

/** Every folding block of the panel, by `Section` id. */
export type BlockId =
  | "rating"
  | "ascents"
  | "weather"
  | "climate"
  | "bases"
  | "nearby"
  | "tour-passes"
  | "tour-editions"
  | "base-passes"
  | "area-passes"
  | "area-tours"
  | "area-towns"
  | "area-travel";

/**
 * Which blocks each kind can show, in the order it shows them. The four kind
 * modules render that order in JSX; this is the list they are held to, by the
 * test that reads the `data-block` ids back out of the rendered panel
 * (`components/panel/kind-detail.test.tsx`) – which is why the order lives
 * here and not only in the markup. Can, not does: `nearby` renders nothing for
 * an entity with nothing inside `REACH_MAX_KM`, so a reader counting sections
 * has to ask the block, not this list. It is also the vocabulary of the fold
 * state:
 * `Section` takes a `BlockId` and nothing else, so a block that is folded away
 * keeps its fold across entities because it cannot be spelled two ways.
 */
export const BLOCKS: Record<DetailModel["kind"], BlockId[]> = {
  destination: ["area-passes", "area-tours", "area-towns", "area-travel"],
  pass: ["rating", "ascents", "weather", "climate", "bases", "nearby"],
  tour: ["tour-passes", "tour-editions", "nearby"],
  town: ["base-passes", "weather", "nearby"],
};

/** What stands over the name in the panel head. */
const KICKER = {
  destination: (d: Destination, w: Messages) =>
    fill(w.panel.kicker.destination, { country: d.country }),
  pass: (p: Pass, w: Messages) =>
    [
      w.vocab.roadType[p.type].label,
      surfaceWord(p.surface, w),
      w.vocab.region[p.region],
      p.country,
    ]
      .filter(Boolean)
      .join(" · "),
  tour: (t: Tour, w: Messages) =>
    [w.vocab.tourType[t.type].label, t.when && periodLabel(t.when, w)]
      .filter(Boolean)
      .join(" · "),
  town: (t: Town, w: Messages) =>
    fill(w.panel.kicker.town, { country: t.country }),
};

/** What the verdict box reads: the graded year and the two lines beside it. */
export interface Verdict {
  year: Year | undefined;
  /** The best window, as `bestText` writes it; a tour names none. */
  best: string | null;
  /** The one sentence under the badge: why the verdict is what it is. */
  text: string | null;
}

interface Common {
  period: Period;
  /** How far by car from the visitor's origin (`driveText`); `null` without one. */
  drive: string | null;
  /** What the pointer is over, anywhere on screen; every name here lights a mark. */
  hovered: Selection | null;
  kicker: string;
  name: string;
  detail: DetailState;
}

/** The three kinds with a point of their own, and so a "what is near it" block. */
interface Reaching extends Common {
  /**
   * What else is within reach, minus what this kind's own ranked block already
   * shows – measured once in `lib/reach.ts` and read two ways.
   */
  reach: Reach;
}

export interface PassModel extends Reaching {
  kind: "pass";
  pass: Pass;
  cell: YearCell;
  verdict: Verdict;
  /** Every line the pass panel shows outside the verdict box, in the page's language. */
  sentences: {
    season: string;
    /** The pass's own note, as curated. */
    note: string;
    /**
     * "Für eine Überquerung: rauf ab Prad, runter nach Bormio." – where the
     * portrait judges one side better up and another better down; null
     * before it has arrived and where it does not.
     */
    crossing: string | null;
    /** The "abgeleitet" paragraph; absent with no climate series. */
    climate: string | null;
    /**
     * The line over the ascents for a road whose top is not a saddle: a
     * dead end, a detour off another road, or a Steige that carries on up
     * there. Null for a pass and for the traverses, which say it in their
     * heading.
     */
    shape: string | null;
    /**
     * What the data says beside two editorial scales (plan 37):
     * "abgeleitet 4 · Fiets-Index 9,8" from the profiles, and for the
     * traffic only what OSM reads – "laut OSM meist Landstraße" – because a
     * level derived from the road class agrees too rarely with the
     * editorial one to stand on the scale (`bun run analyze:scales`). Null
     * before the detail file has arrived and where there is nothing to
     * measure.
     */
    measured: { difficulty: string | null; traffic: string | null };
  };
  /** The climate series and the bucket of the chosen half-month. */
  climate: ClimateYear | undefined;
  bucket: ClimateBucket | null;
  /** Towns this road could be ridden from, banded and ranked. */
  bases: Bases;
  /** The road this one is a detour from (`branchOf`), or null. */
  trunk: Pass | null;
  /**
   * What the road is known for and what each side is like, from the detail
   * file (`data/portraits.json`); null until it has arrived and where there
   * is none.
   */
  portrait: PassPortrait | null;
  /** The detours that branch off this road, highest first. */
  branches: { pass: Pass; cell: YearCell }[];
}

export interface TourModel extends Reaching {
  kind: "tour";
  tour: Tour;
  verdict: Verdict;
  /** The season paragraph: the loop's own window, or that its passes decide, then the note. */
  season: string;
  /** The passes of the round, in the tour's own order; unknown slugs are dropped. */
  members: { pass: Pass; cell: YearCell }[];
  /** The series' other years, newest first; empty for anything but an edition. */
  otherEditions: Tour[];
}

/**
 * The sentences of a year derived from counts – a base's or an area's – as
 * the verdict box prints them.
 */
export interface DerivedText {
  /** Under the badge, and what the grade bar says to a screen reader. */
  text: string;
  /** "beste Zeit Mitte Juni – Anfang September", or null without one. */
  best: string | null;
  /** What the strip is derived from and what it is graded against. */
  derived: string;
}

export interface TownModel extends Reaching {
  kind: "town";
  town: Town;
  /** The verdict of a base is the verdict of what it reaches. */
  base: BaseVerdict;
  sentences: DerivedText;
  /** The areas this town lies in, the ones naming it as a base first. */
  areas: Destination[];
}

/**
 * What a destination shows: the area as curated, its members resolved, the
 * verdict derived from the members' years. No reach block – the members are
 * what the curator drew the circle around, and a second list of "what else is
 * near the centre" would only repeat them with distances.
 */
export interface DestinationModel extends Common {
  kind: "destination";
  destination: Destination;
  verdict: DerivedVerdict;
  /** "7 von 9 Straßen gut" under the badge, the best window, the derivation. */
  sentences: DerivedText;
  /** The member roads, best cell first, then by beauty and elevation; `season` is the road's own strip. */
  passes: { pass: Pass; cell: YearCell; season: YearCell[] }[];
  /**
   * The tours starting inside, one group per type in `TOUR_TYPES` order, empty
   * groups dropped; of a series only its latest edition, as in the list.
   */
  tours: { type: TourTypeName; tours: { tour: Tour; cell: YearCell }[] }[];
  /** The towns inside, the named bases first. */
  towns: Town[];
}

export type DetailModel = PassModel | TourModel | TownModel | DestinationModel;
/** The models the nearby block reads: every kind but the area, which has no point to measure from. */
export type ReachingModel = Exclude<DetailModel, DestinationModel>;

/** The browser state the model is read for; none of it is reached for here. */
export interface DetailInput {
  period: Period;
  hovered: Selection | null;
  detail: DetailState;
  /** The drive times from the visitor's origin (`lib/drive.ts`), when one is chosen and loaded. */
  drive?: { row: DriveRow | null; origin: string };
  /** The page's words: every sentence of the model is in them. */
  w: Messages;
}

/**
 * An area's tours by type, in `TOUR_TYPES` order; of a series only its latest
 * edition – the panel is an overview, the tour's own panel lists the years.
 */
const toursByType = (
  slugs: readonly string[],
  data: PageBundle,
  period: Period,
): DestinationModel["tours"] => {
  const latest = latestEditions(data.tours);
  const tours = slugs
    .map((slug) => data.tours.find((t) => t.slug === slug))
    .filter((tour) => tour !== undefined)
    .filter((tour) => !isPastEdition(tour, latest))
    .map((tour) => ({
      cell: cellAt(data.years.tours[tour.slug], period),
      tour,
    }));
  return TOUR_TYPES.map((type) => ({
    tours: tours.filter(({ tour }) => tour.type === type),
    type,
  })).filter((group) => group.tours.length > 0);
};

/** The sentences of a derived year, with the words of its own block. */
const derivedText = (
  v: DerivedVerdict,
  text: string,
  say: Messages["panel"]["base"] | Messages["panel"]["destination"],
  w: Messages,
): DerivedText => ({
  best: bestText(v.year, w),
  // What the 24 cells are graded against, said out loud: they are relative to
  // the best half-month, so the strip shows when to come rather than how big
  // the place is; the magnitude is the sentence and the bar (`gradeOfBase`).
  derived: `${fill(say.derived, { total: fmt(v.total, 0, w.lang) })}${
    v.peak > 0 ? fill(say.derivedPeak, { peak: fmt(v.peak, 0, w.lang) }) : ""
  }.`,
  text,
});

/** The measured scales of one road, as the rating block shows them (plan 37). */
const measuredText = (
  pass: Pass,
  detail: DetailState,
  w: Messages,
): PassModel["sentences"]["measured"] => {
  const say = w.panel.rating.measured;
  const difficulty = measuredDifficulty(pass, profilesOf(detail));
  const traffic = measuredTraffic(pass, roadClassesOf(detail));
  return {
    difficulty:
      difficulty &&
      fill(say.difficulty, {
        fiets: fmt(difficulty.fiets, 1, w.lang),
        level: difficulty.level,
      }),
    traffic: traffic && fill(say.traffic, { road: say.road[traffic.main] }),
  };
};

/** The line over the ascents for a road whose top is not a saddle (`sentences.shape`). */
const shapeText = (pass: Pass, w: Messages): string | null => {
  if (pass.type === "climb") return w.panel.ascents.climb;
  if (pass.type !== "spur") return null;
  return pass.branchOf === undefined
    ? w.panel.ascents.spur
    : w.panel.ascents.branch;
};

/** The crossing sentence, with each side named by its label. */
const crossingText = (
  pass: Pass,
  portrait: PassPortrait | null,
  w: Messages,
): string | null => {
  const crossing = crossingOf(portrait ?? undefined);
  if (!crossing) return null;
  const names = (sides: number[]) => {
    const labels: string[] = [];
    for (const i of sides) {
      const label = pass.ascents[i]?.label;
      if (label) labels.push(label);
    }
    return labels.join(w.panel.ascents.crossingOr);
  };
  return fill(w.panel.ascents.crossing, {
    down: names(crossing.down),
    up: names(crossing.up),
  });
};

export const detailModel = (
  selection: Selection,
  data: PageBundle,
  state: DetailInput,
): DetailModel | null => {
  const { period, w } = state;
  const common = {
    detail: state.detail,
    drive: state.drive
      ? driveText(
          state.drive.row,
          state.drive.origin,
          selection.kind,
          selection.slug,
          w,
        )
      : null,
    hovered: state.hovered,
    period,
  };
  /** The one reach call, with what is fixed for this selection filled in. */
  const reachOf = (
    at: LatLon,
    claimed?: ReachKind[],
    /** The entity's own slug, where the entity is a point among its own kind. */
    exclude?: string,
  ): Reach =>
    withinReach(at, {
      claimed,
      exclude,
      passes: data.passes,
      period,
      tourReach: data.nearbyTours[entityKey(selection)] ?? [],
      tours: data.tours,
      towns: data.towns,
      years: data.years,
    });

  if (selection.kind === "pass") {
    const pass = data.passes.find((p) => p.slug === selection.slug);
    if (!pass) return null;
    const year = data.years.passes[pass.slug];
    const cell = cellAt(year, period);
    const signals = signalsOf(data, pass.slug);
    const climate = data.climate[pass.slug];
    const bucket = climate?.[periodIndex(period)] ?? null;
    const portrait = portraitOf(state.detail);
    return {
      ...common,
      // The towns are the pass panel's own ranked block, so the reach leaves
      // them out rather than listing them again under a second heading.
      bases: basesOf(
        reachedTowns(pass, data.towns, data.passes, data.years, period),
      ),
      branches: data.passes
        .filter((p) => p.branchOf === pass.slug)
        .map((p) => ({
          cell: cellAt(data.years.passes[p.slug], period),
          pass: p,
        }))
        .toSorted((a, b) => b.pass.elevation - a.pass.elevation),
      bucket,
      cell,
      climate,
      kicker: KICKER.pass(pass, w),
      kind: "pass",
      name: pass.name,
      pass,
      portrait,
      reach: reachOf(pass, ["towns"], pass.slug),
      sentences: {
        climate: bucket ? climateText(pass, bucket, signals, period, w) : null,
        crossing: crossingText(pass, portrait, w),
        measured: measuredText(pass, state.detail, w),
        note: pass.note,
        season: seasonText(pass, signals.opening, w),
        shape: shapeText(pass, w),
      },
      trunk:
        pass.branchOf === undefined
          ? null
          : (data.passIndex.get(pass.branchOf) ?? null),
      verdict: {
        best: bestText(year, w),
        text: reasonParagraph(
          pass,
          period,
          cell.reasons,
          inputAt(signals, period),
          w,
        ),
        year,
      },
    };
  }

  if (selection.kind === "tour") {
    const tour = data.tours.find((t) => t.slug === selection.slug);
    if (!tour) return null;
    const year = data.years.tours[tour.slug];
    const cell = cellAt(year, period);
    return {
      ...common,
      kicker: KICKER.tour(tour, w),
      kind: "tour",
      members: tour.passes
        .map((slug) => data.passIndex.get(slug))
        .filter((pass) => pass !== undefined)
        .map((pass) => ({
          cell: cellAt(data.years.passes[pass.slug], period),
          pass,
        })),
      name: tour.name,
      otherEditions: data.tours
        .filter(
          (t) =>
            tour.series !== undefined &&
            t.series === tour.series &&
            t.slug !== tour.slug,
        )
        .toSorted((a, b) => (b.year ?? 0) - (a.year ?? 0)),
      // A tour is a line; the panel has always read its surroundings from the
      // first waypoint, and the server measured the tours the same way.
      reach: reachOf(tour.waypoints[0]!),
      season: tourSeasonText(tour, w),
      tour,
      verdict: {
        best: null,
        // The passes that hold the tour back come from the cell, not from a
        // second pass over the members: the sentence and the badge describe
        // one set.
        text: tourText(tour, cell, (slug) => data.passIndex.get(slug)?.name, w),
        year,
      },
    };
  }

  if (selection.kind === "destination") {
    const destination = data.destinations.find(
      (d) => d.slug === selection.slug,
    );
    const members = data.destinationMembers[selection.slug];
    if (!destination || !members) return null;
    const verdict = areaVerdict(members.passes, data.years, period);
    const isBase = (slug: string) => destination.baseTowns.includes(slug);
    return {
      ...common,
      destination,
      kicker: KICKER.destination(destination, w),
      kind: "destination",
      name: destination.name,
      passes: members.passes
        .map((slug) => data.passIndex.get(slug))
        .filter((pass) => pass !== undefined)
        .map((pass) => ({
          cell: cellAt(data.years.passes[pass.slug], period),
          pass,
          season: data.years.passes[pass.slug]?.cells ?? [],
        }))
        .toSorted(
          (a, b) =>
            statusRank(a.cell.status) - statusRank(b.cell.status) ||
            b.pass.beauty - a.pass.beauty ||
            b.pass.elevation - a.pass.elevation,
        ),
      sentences: derivedText(
        verdict,
        areaText(verdict, w),
        w.panel.destination,
        w,
      ),
      tours: toursByType(members.tours, data, period),
      towns: members.towns
        .map((slug) => data.townIndex.get(slug))
        .filter((town) => town !== undefined)
        .toSorted(
          (a, b) =>
            Number(isBase(b.slug)) - Number(isBase(a.slug)) ||
            a.name.localeCompare(b.name, "de"),
        ),
      verdict,
    };
  }

  const town = data.towns.find((t) => t.slug === selection.slug);
  if (!town) return null;
  // The passes are the town panel's own ranked block, one fold above.
  const base = baseOf(
    reachedPasses(town, data.passes, data.years, period),
    period,
  );
  return {
    ...common,
    areas: destinationsOfTown(town, data.destinations, data.destinationMembers),
    base,
    kicker: KICKER.town(town, w),
    kind: "town",
    name: town.name,
    reach: reachOf(town, ["passes"], town.slug),
    sentences: derivedText(base, baseText(base, w), w.panel.base, w),
    town,
  };
};
