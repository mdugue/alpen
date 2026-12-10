import { describe, expect, test } from "bun:test";

import { DE } from "@/lib/i18n/dictionaries";
import {
  dayOfYear,
  measuredWindow,
  OPENING_MIN_YEARS,
  openingSummary,
  windowOfOpen,
} from "@/lib/openings";
import { passVerdict, reasonParagraph, seasonText } from "@/lib/status";
import type { OpeningRecord, OpeningSeason } from "@/lib/types";
import { makePass } from "@/test/fixtures";

/** Ten seasons, each the same unless a year is given its own. */
const record = (
  season: OpeningSeason,
  own: Record<string, OpeningSeason> = {},
): OpeningRecord => ({
  allYear: false,
  years: Object.fromEntries(
    Array.from({ length: 10 }, (_, i) => {
      const year = String(2016 + i);
      return [year, own[year] ?? season];
    }),
  ),
});

describe("dayOfYear", () => {
  test.each([
    ["01-01", 0],
    ["01-31", 30],
    ["02-01", 31],
    ["06-16", 166],
    ["12-31", 364],
  ])("%s", (md, day) => {
    expect(dayOfYear(md)).toBe(day);
  });
});

describe("openingSummary", () => {
  test("a half-month is the share of its days the road was open", () => {
    // Open from 16 June to 31 October every year: early June closed, late
    // June and every day through October open, early November closed.
    const o = openingSummary(record(["06-16", "11-01"]))!;
    // Early June, late June, late October, early November.
    expect([10, 11, 19, 20].map((i) => o.shares[i])).toEqual([0, 1, 1, 0]);
    expect(o.opens).toEqual({
      earliest: "06-16",
      latest: "06-16",
      median: "06-16",
    });
  });

  test("a late year counts as the days it lost", () => {
    // One of ten seasons opens on 1 July instead of 16 June.
    const o = openingSummary(
      record(["06-16", "11-01"], { "2024": ["07-01", "11-01"] }),
    )!;
    expect(o.shares[11]).toBe(0.9);
    expect(o.opens.latest).toBe("07-01");
    expect(o.opens.median).toBe("06-16");
  });

  test("a season past the new year keeps the road open into January", () => {
    const o = openingSummary(record(["05-01", "01-08"]))!;
    // Open on 1–7 January, and every day of late December.
    expect(o.shares[0]).toBeCloseTo(7 / 15);
    expect(o.shares[23]).toBe(1);
    expect(o.closes.latest).toBe("01-08");
    expect(measuredWindow(o)).toEqual([5, 1]);
  });

  test("the last ten complete seasons, never an incomplete one", () => {
    const r = record(["06-16", "11-01"]);
    r.years["2026"] = ["05-01", null];
    r.years["2005"] = ["05-01", "12-01"];
    const o = openingSummary(r)!;
    expect([o.from, o.to, o.years]).toEqual([2016, 2025, 10]);
  });

  test(`fewer than ${OPENING_MIN_YEARS} seasons, or none, are no record`, () => {
    const short: OpeningRecord = {
      allYear: false,
      years: { "2024": ["06-01", "11-01"], "2025": ["06-01", "11-01"] },
    };
    expect(openingSummary(short)).toBeNull();
    expect(openingSummary({ allYear: true, years: {} })).toBeNull();
    expect(openingSummary(undefined)).toBeNull();
  });
});

describe("windowOfOpen", () => {
  test("the first open half-month and the first closed one after it", () => {
    const open = Array.from({ length: 24 }, (_, i) => i >= 10 && i < 20);
    expect(windowOfOpen(open)).toEqual([6, 11]);
  });
  test("nothing closed, or nothing open, is no window", () => {
    expect(windowOfOpen(Array.from({ length: 24 }, () => true))).toBeNull();
    expect(windowOfOpen(Array.from({ length: 24 }, () => false))).toBeNull();
  });
});

describe("the record in the verdict", () => {
  const pass = makePass("testpass", 0, {
    elevation: 2400,
    lat: 46.7,
    season: { closes: 10.5, opens: 6 },
  });
  const opening = openingSummary(
    record(["06-16", "11-01"], { "2024": ["07-01", "11-01"] }),
  )!;

  test("replaces the curated window and the altitude guess", () => {
    // Early June: closed every year – the curated window says the same.
    expect(passVerdict(pass, 6, { opening }).status).toBe("closed");
    // Late June: open on 90 % of its days – no edge any more.
    expect(passVerdict(pass, 6.5, { opening }).reasons).toEqual([]);
    // Early October: the curated window's last half-month, an edge; the
    // record knows the road was open every day.
    expect(passVerdict(pass, 10).reasons).toEqual(["window-edge"]);
    expect(passVerdict(pass, 10, { opening }).reasons).toEqual([]);
    // Late October: the curated window closed it; the record kept it open
    // (short days still limit it, which the record does not touch).
    expect(passVerdict(pass, 10.5).status).toBe("closed");
    expect(passVerdict(pass, 10.5, { opening }).reasons).toEqual(["short-day"]);
  });

  test("says the share and the years", () => {
    const late = openingSummary(
      record(["06-16", "11-01"], {
        "2023": ["07-01", "11-01"],
        "2024": ["07-01", "11-01"],
      }),
    )!;
    const v = passVerdict(pass, 6.5, { opening: late });
    expect(v.reasons).toEqual(["window-edge"]);
    expect(reasonParagraph(pass, 6.5, v.reasons, { opening: late }, DE)).toBe(
      "2016–2025 war die Straße in dieser Zeit an 80 % der Tage offen (≈ 12 von 15; Öffnungsdaten der Kantone, gesammelt von alpen-paesse.ch) – Öffnung und Sperrung verschieben sich je nach Winter um Wochen.",
    );
  });

  test("the season line names the middle and the spread", () => {
    expect(seasonText(pass, opening, DE)).toBe(
      "Geöffnet meist um den 16. Juni (frühestens 16. Juni, spätestens 1. Juli), Wintersperre meist ab dem 1. November – Öffnungsdaten 2016–2025 der Kantone, gesammelt von alpen-paesse.ch.",
    );
  });
});
