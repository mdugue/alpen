import type { z } from "zod";

import type { AscentShape } from "@/lib/ascent-shape";
import type * as S from "@/lib/schema";

/**
 * All data types are inferred from the zod schemas in `lib/schema.ts`; this
 * module only re-exports them under their established names so that
 * components can import types without pulling zod into the client bundle.
 */

/** Half-month point in time: 1 = early January, 1.5 = late January … 12.5 = late December. */
export type Period = z.infer<typeof S.Period>;

export type Status = z.infer<typeof S.Status>;
export type LatLon = z.infer<typeof S.LatLon>;
/** A position the browser reported, with how far off it may be, in metres. */
export type Fix = LatLon & { accuracy: number };
export type AscentCheck = z.infer<typeof S.AscentCheck>;
export type AscentRouter = z.infer<typeof S.AscentRouter>;
export type TourCheck = z.infer<typeof S.TourCheck>;
export type Ascent = z.infer<typeof S.Ascent>;
export type PassSeason = z.infer<typeof S.PassSeason>;
export type TourSeason = z.infer<typeof S.TourSeason>;
export type Region = z.infer<typeof S.Region>;
export type Country = z.infer<typeof S.Country>;
export type RoadType = z.infer<typeof S.RoadType>;
export type TourType = z.infer<typeof S.TourType>;
export type RoadTag = z.infer<typeof S.RoadTag>;
/** What a road is rolled on: asphalt, gravel or both (plan 27). */
export type Surface = z.infer<typeof S.Surface>;
/** One road worth the journey: a pass, a spur, a high, balcony or valley road. */
export type Pass = z.infer<typeof S.Pass>;
export type Tour = z.infer<typeof S.Tour>;
export type Town = z.infer<typeof S.Town>;
/** A riding area as curated: centre, radius, bases and the prose (plan 12). */
export type Destination = z.infer<typeof S.Destination>;
export type TownTag = z.infer<typeof S.TownTag>;
/** An editorial label of either vocabulary; the two share no name. */
export type Tag = TownTag | RoadTag;

/** Output of scripts/build-data.ts. */
export type RouteGeometry = z.infer<typeof S.RouteGeometry>;
export type ElevationProfile = z.infer<typeof S.ElevationProfile>;
/**
 * What the detail panel gets: the stored profile plus the road coordinate of
 * every sample (`profileCoords`), derived on the server in `lib/data.ts` so
 * the client can place the profile cursor without the route itself.
 */
export type ProfileWithCoords = ElevationProfile & {
  coords?: RouteGeometry;
  /** Hairpins, rhythm, dip and facing, read off the route (`lib/ascent-shape.ts`). */
  shape?: AscentShape;
};
/** What a road is known for and what each of its sides is like (`data/portraits.json`). */
export type PassPortrait = z.infer<typeof S.PassPortrait>;
export type SidePortrait = z.infer<typeof S.SidePortrait>;
export type Portraits = z.infer<typeof S.Portraits>;
export type PortraitTranslations = z.infer<typeof S.PortraitTranslations>;
export type ClimateBucket = z.infer<typeof S.ClimateBucket>;
/** 24 half-months, index 0 = early January. null = no data. */
export type ClimateYear = z.infer<typeof S.ClimateYear>;
export type OpeningRecord = z.infer<typeof S.OpeningRecord>;
export type OpeningSeason = z.infer<typeof S.OpeningSeason>;
export type Origin = z.infer<typeof S.Origin>;
export type DriveRow = z.infer<typeof S.DriveRow>;
export type DriveTimes = z.infer<typeof S.DriveTimes>;
export type RoadClasses = z.infer<typeof S.RoadClasses>;
export type RoadClassesEntry = z.infer<typeof S.RoadClassesEntry>;
/** Wikimedia Commons photos per entity, see `lib/photos.ts`. */
export type Photo = z.infer<typeof S.Photo>;
export type Photos = z.infer<typeof S.Photos>;
export type WeatherDay = z.infer<typeof S.WeatherDay>;

/** The route quality gate, see scripts/lib/validate.ts. */
export type RouteSource = z.infer<typeof S.RouteSource>;
export type RouteMeta = z.infer<typeof S.RouteMeta>;
export type AscentMetrics = z.infer<typeof S.AscentMetrics>;
export type TourMetrics = z.infer<typeof S.TourMetrics>;
export type RouteMetrics = z.infer<typeof S.RouteMetrics>;
export type RouteRejection = z.infer<typeof S.RouteRejection>;
export type Summit = z.infer<typeof S.Summit>;
