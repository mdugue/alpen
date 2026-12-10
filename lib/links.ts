/**
 * Deep links to the two cycling sites the app hands off to. Both of them read
 * their target from a place that is easy to get wrong and neither answers with
 * an error when you do – a wrong quäldich parameter returns an empty result
 * page, a wrong komoot shape returns the discover view at the visitor's own
 * position. So the shapes live here, next to the tests that pin them.
 */
import type { Lang, Messages } from "@/lib/i18n";
import { fill } from "@/lib/i18n/fill";
import type { LatLon, Pass, Town } from "@/lib/types";

/**
 * quäldich.de's own page for the pass, from the curated slug in
 * `data/passes.json`. Without one – their Pässelexikon does not carry every
 * road – their search, whose parameter is `suchwort`: `q` is ignored and the
 * page comes back empty.
 */
export const quaeldichHref = (pass: Pass) =>
  pass.quaeldich
    ? `https://www.quaeldich.de/paesse/${pass.quaeldich}/`
    : `https://www.quaeldich.de/suche/?suchwort=${encodeURIComponent(pass.name).replaceAll("%20", "+")}`;

/**
 * alpen-paesse.ch's page for a Swiss pass, from the curated slug: the
 * canton's current report, the webcams and the opening days of past years
 * the strip is graded on (`lib/openings.ts`).
 */
export const alpenPaesseHref = (slug: string) =>
  `https://www.alpen-paesse.ch/de/alpenpaesse/${slug}`;

/**
 * Komoot's discover view around a point. It reads the location from the path,
 * not from query parameters: `?lat=&lng=` lands on the generic page wherever
 * the visitor happens to be. The name segment is only a label, the `@lat,lon`
 * behind it is what places the map; `de-de` saves the redirect to the German
 * locale.
 */
export const komootHref = (name: string, lat: number, lon: number) =>
  `https://www.komoot.com/de-de/discover/${encodeURIComponent(name)}/@${lat},${lon}/tours?sport=racebike`;

/** A Google Maps search: a town's lodging and bike shops, a pass's point. */
export const mapsSearchHref = (query: string) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;

/** OpenStreetMap at a point, with a marker on it. */
export const osmHref = ({ lat, lon }: LatLon) =>
  `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=14/${lat}/${lon}`;

/**
 * The workshops around a town, as an OpenStreetMap search: OSM tags a bicycle
 * repair shop as one, where a general map search mixes in every shop that
 * sells a bike.
 */
export const workshopsHref = (town: Town, w: Messages) =>
  `https://www.openstreetmap.org/search?query=${encodeURIComponent(fill(w.panel.town.workshopsQuery, { town: town.name }))}`;

/** Where to sleep in a base: a map search, no affiliate (docs/plans/12-destinations.md). */
export const lodgingHref = (town: Town, w: Messages) =>
  mapsSearchHref(fill(w.panel.destination.lodgingQuery, { town: town.name }));

export const bikeShopsHref = (town: Town, w: Messages) =>
  mapsSearchHref(fill(w.panel.town.bikeShopsQuery, { town: town.name }));

/** The week page's path on meteoblue, which is translated with the site. */
const METEOBLUE_WEEK: Record<Lang, string> = {
  de: "de/wetter/woche",
  en: "en/weather/week",
};

/**
 * meteoblue's forecast for one point, at a given height. The point is the
 * path – `46.528N10.453E2757`, latitude, longitude and metres, a western
 * longitude as a negative "E" (a "W" lands on a town of the same name in
 * Ohio) – and the height is honoured, which is what makes it worth linking for
 * a summit: their meteogram and their multimodel comparison at 2 757 m, not at
 * the valley floor the nearest town is in. Without a height meteoblue reads its
 * own terrain model, the same thing the panel's valley points do.
 */
export const meteoblueHref = (
  at: { lat: number; lon: number; elevation: number | null },
  lang: Lang,
) =>
  `https://www.meteoblue.com/${METEOBLUE_WEEK[lang]}/${at.lat}N${at.lon}E${at.elevation ?? ""}`;
