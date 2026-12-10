import type { DestinationMembers } from "@/lib/destination";
import type { DetailAssets } from "@/lib/detail-assets";
import type { MapAssets } from "@/lib/map-assets";
import type { NearbyTours, TownReach } from "@/lib/nearby";
import type { OpeningSummary } from "@/lib/openings";
import type { RangeName } from "@/lib/regions";
import type { PassIndex, TownIndex, Years } from "@/lib/status";
import type { ClimateYear, Destination, Pass, Tour, Town } from "@/lib/types";

/**
 * Everything the page hands the client, as one value – the shape the
 * explorer reads. On the wire it travels packed (`PageWire`,
 * lib/page-wire.ts): `getPageData` packs it and the explorer unpacks it once.
 *
 * `lib/data.ts` promised eleven getters for one bundle, so the explorer had
 * eleven datasets as props and the detail panel eight of them again. None of
 * the eleven is ever wanted on its own – the page awaits all of them in one
 * `Promise.all` – and a function that takes "the page's data" should be able
 * to say so (docs/plans/31-panel-model.md).
 *
 * The type lives here rather than beside `getPageData` because both sides
 * read it: the server builds it, `detailModel` and the explorer read it, and
 * `lib/data.ts` is `server-only`.
 */
export interface PageData {
  passes: Pass[];
  tours: Tour[];
  towns: Town[];
  /** The riding areas as curated (`data/destinations.json`, docs/destinations.md). */
  destinations: Destination[];
  /** What each area holds, by its slug – derived on the server (`membersOf`). */
  destinationMembers: Record<string, DestinationMembers>;
  /** Where MapLibre loads the ascent and tour lines from; see `lib/map-assets.ts`. */
  assets: MapAssets;
  /** Which tours run within reach of each entity; see `lib/nearby.ts`. */
  nearbyTours: NearbyTours;
  /** The area each town reaches, drawn on hover; see `lib/nearby.ts`. */
  townReach: TownReach;
  /**
   * The range each town belongs to, through the nearest road in its reach
   * (`townRanges`, lib/nearby.ts); absent for a town beyond every road's
   * reach. A town carries no region of its own, so this is derived.
   */
  townRanges: Partial<Record<string, RangeName>>;
  /** One URL per entity for its profiles and photos; see `lib/detail-assets.ts`. */
  detail: DetailAssets;
  /** One URL per origin for its drive times; see `lib/drive-assets.ts`. */
  driveFiles: Record<string, string>;
  climate: Record<string, ClimateYear>;
  /**
   * What the canton's opening days of past years say, per pass that has a
   * record (`lib/openings.ts`); it replaces the curated window in the verdict
   * and in the season line.
   */
  openings: Record<string, OpeningSummary>;
  /** Lowest ascent start per pass, for the derived valley heat (`lib/status.ts`). */
  valleys: Record<string, number>;
  /**
   * The 24 graded half-months of every pass and tour, computed once on the
   * server (`getYears`). Nothing on the client grades a pass itself.
   */
  years: Years;
}

/**
 * The page data plus the two indexes every reader of it builds. It is built
 * where the data is used rather than where it is loaded – the passes travel
 * as an array, and a `Map` does not survive the wire – but only once: the
 * explorer holds it, and the panel model takes it rather than building a
 * second one per selected tour.
 */
export interface PageBundle extends PageData {
  passIndex: PassIndex;
  townIndex: TownIndex;
}
