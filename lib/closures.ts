import "server-only";
import { SITE_NAME } from "@/lib/brand";
import { parseClosureCards } from "@/lib/closure-cards";
import type { LiveClosure } from "@/lib/closure-cards";
import { alpenPaesseHref } from "@/lib/links";

/**
 * The live closure state of the Swiss passes, the app's second dynamic
 * source next to the forecast (`lib/weather.ts`) and built the same way:
 *
 *   a) one upstream call for all of them – the overview of alpen-paesse.ch
 *      lists every pass it follows on one page – cached on the server, so a
 *      visitor never asks the site and the site never sees more than one
 *      request per window, however many panels are opened in it,
 *   b) the window is half an hour (`CLOSURE_WINDOW_S`): a canton sets a
 *      closure in the morning and lifts it at noon, and a state two hours
 *      old next to the word "jetzt" is the kind of staleness the forecast's
 *      six hours can afford and this cannot,
 *   c) the answer is streamed into the pass page's slot behind
 *      `connection()` (`components/panel/closure.tsx`), never part of a
 *      prerender.
 *
 * It is the live layer the heuristic was built to sit under (docs/roadmap.md
 * §1): the strip and the badge stay the record of past years
 * (`lib/openings.ts`); this line says what the canton reported today, with
 * its time and its source. A pass without `alpenPaesse` has no line.
 */
export const CLOSURE_WINDOW_S = 30 * 60;

/** After a failure, how long this instance stops asking (see `lib/weather.ts`). */
const COOL_DOWN_S = 120;

/** How long one request may take before it counts as a failure. */
const FETCH_TIMEOUT_MS = 10_000;
let coolDownUntil = 0;

/** Every Swiss pass's reported state, keyed by the site's slug. */
export const liveClosures = async (): Promise<Record<string, LiveClosure>> => {
  "use cache";
  const { cacheLife, cacheTag } = await import("next/cache");
  cacheLife({
    expire: 2 * CLOSURE_WINDOW_S,
    revalidate: CLOSURE_WINDOW_S,
    stale: 300,
  });
  cacheTag("closures");

  if (Date.now() < coolDownUntil) throw new Error("alpen-paesse.ch pausiert");
  try {
    // A host that hangs would hold the pass page's slot open until the
    // platform gives up; ten seconds is ample for one HTML page.
    const res = await fetch(alpenPaesseHref(""), {
      headers: { "User-Agent": `${SITE_NAME.toLowerCase()}/1.0` },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
    if (!res.ok) throw new Error(`alpen-paesse.ch ${res.status}`);
    const cards = parseClosureCards(await res.text());
    // A page that parses to nothing is a changed layout, and caching it would
    // hide every pass's line for the whole window.
    if (Object.keys(cards).length === 0)
      throw new Error("alpen-paesse.ch: keine Pässe gefunden");
    return cards;
  } catch (error) {
    coolDownUntil = Date.now() + COOL_DOWN_S * 1000;
    throw error;
  }
};
