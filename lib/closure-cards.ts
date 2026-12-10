/**
 * Reading the pass overview of alpen-paesse.ch (`/de/alpenpaesse/`): one
 * card per Swiss pass, each with the state the canton last reported – an
 * open or closed icon, a line of text ("Wintersperre", "Offen, normal
 * befahrbar") and when it was set. Pure, so the shapes are table-tested
 * against an excerpt of the real page (`closure-cards.test.ts`) and the
 * adapter that fetches it (`lib/closures.ts`) only fetches.
 *
 * The site's own text is kept as it stands: it is the canton's wording, in
 * German, and the panel quotes it rather than translating a report it did
 * not write.
 */
import { htmlText } from "@/lib/html-text";

/** What one card says, keyed by the site's slug (`Pass.alpenPaesse`). */
export interface LiveClosure {
  /** The icon: the road is open (with whatever caveat the text adds) or not. */
  open: boolean;
  /** The canton's line, e.g. "Wintersperre" or "Offen, schneebedeckt". */
  label: string;
  /** When the state was last set, as "2026-11-18T10:09" (Swiss local time). */
  since: string | null;
}

/** "18.11.2026, 10:09" → "2026-11-18T10:09". */
const isoOf = (s: string): string | null => {
  const g =
    /(?<d>\d{2})\.(?<m>\d{2})\.(?<y>\d{4}),\s*(?<h>\d{2}):(?<min>\d{2})/u.exec(
      s,
    )?.groups;
  return g ? `${g.y}-${g.m}-${g.d}T${g.h}:${g.min}` : null;
};

/**
 * Every card the page holds. A card without the state icon or the text is
 * left out rather than guessed: the panel then says nothing about that pass,
 * which is what it says without the site too.
 */
export const parseClosureCards = (
  html: string,
): Record<string, LiveClosure> => {
  const out: Record<string, LiveClosure> = {};
  for (const card of html.split('class="pass-card"').slice(1)) {
    const slug = /href="\/de\/alpenpaesse\/(?<slug>[a-z0-9-]+)"/u.exec(card)
      ?.groups?.slug;
    // The first badge is the state; the ones after it are the temperature,
    // the gradient, the length and the usual season.
    const [, badge = ""] = card.split('class="pass-card-badge"');
    const icon = /#status-(?<icon>open|closed)"/u.exec(badge)?.groups?.icon;
    const lines = [
      ...badge.matchAll(
        /<div class="pass-card-badge-text-clamp-1">(?<line>[\s\S]*?)<\/div>/gu,
      ),
    ].map((m) => htmlText(m.groups?.line ?? ""));
    const [label, since] = lines;
    if (!slug || !icon || !label) continue;
    out[slug] = {
      label,
      open: icon === "open",
      since: since ? isoOf(since) : null,
    };
  }
  return out;
};
