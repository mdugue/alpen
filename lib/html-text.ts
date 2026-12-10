/**
 * The visible text of an HTML fragment: tags to spaces, the few entities
 * alpen-paesse.ch writes decoded, whitespace collapsed. Shared by the build's
 * parser of past opening days (`scripts/lib/openings.ts`) and the live line's
 * (`lib/closure-cards.ts`), so the two read the same site the same way.
 */
const ENTITIES: Record<string, string> = {
  "&amp;": "&",
  "&auml;": "ä",
  "&nbsp;": " ",
  "&ouml;": "ö",
  "&uuml;": "ü",
};

export const htmlText = (html: string): string =>
  html
    .replaceAll(/<[^>]+>/gu, " ")
    .replaceAll(/&[a-z]+;/gu, (e) => ENTITIES[e] ?? " ")
    .replaceAll(/\s+/gu, " ")
    .trim();
