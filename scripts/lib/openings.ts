import { htmlText } from "../../lib/html-text";
/**
 * Reading one pass page of alpen-paesse.ch: the table "Wintersperre: Öffnung
 * / Schliessung" (one column per year, each cell "06.06. -27.10.") and the
 * line "Befahrbar" ("ganzjährig offen" for a road the site keeps no table
 * for). Pure, so the shapes the site uses are table-tested against excerpts
 * of real pages rather than against the site (`openings.test.ts`).
 *
 * The site lists the current year as a column before it has been filled in;
 * an empty cell is a year without a record, not a closed one. A cell with
 * one date names only the opening or only the closing – which one is read
 * from the month: a day from July on can only be a closing.
 */
import type { OpeningRecord, OpeningSeason } from "../../lib/types";

const cellsOf = (row: string) =>
  [...row.matchAll(/<t[hd][^>]*>(?<cell>[\s\S]*?)<\/t[hd]>/gu)].map((m) =>
    htmlText(m.groups?.cell ?? ""),
  );

/** "06.06." → "06-06"; anything else is no date. */
const monthDay = (s: string): string | null => {
  const g = /^(?<d>\d{2})\.(?<m>\d{2})\.?$/u.exec(s.trim())?.groups;
  return g ? `${g.m}-${g.d}` : null;
};

/** One cell: "06.06. -27.10.", "06.11." or "". */
export const parseCell = (cell: string): OpeningSeason | null => {
  if (!cell) return null;
  const [a = "", b] = cell.split("-");
  const first = monthDay(a);
  if (b === undefined) {
    if (!first) return null;
    return Number(first.slice(0, 2)) >= 7 ? [null, first] : [first, null];
  }
  const second = monthDay(b);
  return first || second ? [first, second] : null;
};

/**
 * The record a page holds, or null for a page that has neither a table nor
 * the "ganzjährig offen" line – a page whose layout changed, which the run
 * reports instead of storing an empty record over a good one.
 */
export const parseOpenings = (html: string): OpeningRecord | null => {
  const allYear = /<div>Befahrbar<\/div>\s*<div>\s*ganzjährig offen/u.test(
    html,
  );
  const table =
    /<table class="yearly-overview-table">(?<body>[\s\S]*?)<\/table>/u.exec(
      html,
    )?.groups?.body;
  if (!table) return allYear ? { allYear, years: {} } : null;
  const [head, row] = [
    ...table.matchAll(/<tr[^>]*>(?<row>[\s\S]*?)<\/tr>/gu),
  ].map((m) => m.groups?.row ?? "");
  if (!head || !row) return null;
  const years = cellsOf(head);
  const cells = cellsOf(row);
  const out: OpeningRecord["years"] = {};
  // Column 0 is "Pass/Jahr" over the pass's name.
  for (let i = 1; i < years.length; i += 1) {
    const year = years[i]!;
    const season = parseCell(cells[i] ?? "");
    if (/^\d{4}$/u.test(year) && season) out[year] = season;
  }
  return { allYear, years: out };
};
