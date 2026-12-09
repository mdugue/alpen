/**
 * Which road an ascent runs on, as OpenStreetMap classes it (plan 37): the
 * route is sampled at evenly spaced points, and each point takes the class
 * of the nearest `highway` way within `SNAP_M`. Pure, so the matching is
 * table-tested without Overpass (`road-classes.test.ts`).
 */
import type { LatLon, RoadClasses, RouteGeometry } from "../../lib/types";

/** Points per ascent: one every few hundred metres on a typical climb. */
export const SAMPLES = 30;
/** Points per ascent on the OSM map API, which answers one point per request. */
export const FALLBACK_SAMPLES = 8;
/**
 * How far round a point OSM is asked for ways. Wider than `SNAP_M`: the map
 * API answers a box with the ways that have a node inside it, and a straight
 * road can run 25 m from the point with its nearest nodes 100 m away.
 * The matching still snaps at `SNAP_M`.
 */
export const ASK_KM = 0.15;
/** How far a way may lie from a sampled point and still be the road under it. */
export const SNAP_M = 25;

/** `n` points evenly spaced by index along a route, its ends included. */
export const samplePoints = (geom: RouteGeometry, n = SAMPLES): LatLon[] => {
  if (geom.length === 0) return [];
  const step = (geom.length - 1) / Math.max(n - 1, 1);
  return Array.from({ length: Math.min(n, geom.length) }, (_, i) => {
    const [lat, lon] = geom[Math.round(i * step)]!;
    return { lat, lon };
  });
};

/** A way as the matching needs it: its class and its points. */
export interface ClassedWay {
  highway: string;
  geometry: LatLon[];
}

const M_PER_DEG = 111_320;

/** Metres from a point to a segment, on a plane fitted at the point. */
const toSegment = (p: LatLon, a: LatLon, b: LatLon): number => {
  const kx = M_PER_DEG * Math.cos((p.lat * Math.PI) / 180);
  const ax = (a.lon - p.lon) * kx;
  const ay = (a.lat - p.lat) * M_PER_DEG;
  const bx = (b.lon - p.lon) * kx;
  const by = (b.lat - p.lat) * M_PER_DEG;
  const dx = bx - ax;
  const dy = by - ay;
  const len = dx * dx + dy * dy;
  const t = len ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len)) : 0;
  return Math.hypot(ax + t * dx, ay + t * dy);
};

/** The class of the nearest way within `SNAP_M`, or `null` when none is that near. */
export const classAt = (
  p: LatLon,
  ways: readonly ClassedWay[],
): string | null => {
  let best: string | null = null;
  let dist = SNAP_M;
  for (const w of ways)
    for (let i = 1; i < w.geometry.length; i += 1) {
      const d = toSegment(p, w.geometry[i - 1]!, w.geometry[i]!);
      if (d <= dist) {
        dist = d;
        best = w.highway;
      }
    }
  return best;
};

/** How many of the points lie on each class; a point on no way counts nowhere. */
export const classCounts = (
  points: readonly LatLon[],
  ways: readonly ClassedWay[],
): RoadClasses => {
  const out: RoadClasses = {};
  for (const p of points) {
    const cls = classAt(p, ways);
    if (cls) out[cls] = (out[cls] ?? 0) + 1;
  }
  return out;
};

/**
 * A stamp of the geometry a sample was taken from, stored beside the counts
 * (`RoadClassesEntry.route`): a route that changes gets a new stamp, and
 * the next run measures it again.
 */
export const routeStamp = (geom: RouteGeometry): string =>
  Bun.hash(JSON.stringify(geom)).toString(36);
