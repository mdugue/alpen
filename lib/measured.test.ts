import { describe, expect, test } from "bun:test";

import {
  fietsIndex,
  measuredDifficulty,
  measuredTraffic,
} from "@/lib/measured";
import type { ElevationProfile } from "@/lib/types";
import { makePass } from "@/test/fixtures";

const profile = (km: number, start: number, top: number): ElevationProfile => ({
  avgGradient: ((top - start) / (km * 1000)) * 100,
  dist: [0, km],
  ele: [start, top],
  elevationGain: top - start,
  km,
  maxKmGradient: 0,
  start,
  top,
});

const twoSides = makePass("zwei", 0, {
  ascents: [
    { from: { lat: 46, lon: 10 }, label: "Nord" },
    { from: { lat: 46, lon: 10.1 }, label: "Süd" },
  ],
});

describe("fietsIndex", () => {
  test("rise squared over ten times the distance, plus the altitude term", () => {
    // 1,000 m over 10 km: 10⁶ / 10⁵ = 10, and a 2,000 m top adds 1.
    expect(fietsIndex(profile(10, 1000, 2000))).toBe(11);
  });

  test("a top below 1,000 m adds nothing, and a descent counts as no rise", () => {
    expect(fietsIndex(profile(5, 200, 700))).toBe(5);
    expect(fietsIndex(profile(5, 900, 400))).toBe(0);
  });
});

describe("measuredDifficulty", () => {
  test("judges the hardest side, as the editorial scale does", () => {
    const m = measuredDifficulty(twoSides, {
      "zwei:0": profile(10, 1500, 2000),
      "zwei:1": profile(20, 700, 2000),
    });
    // 1,300² / 200,000 + 1 = 9.45 – level 4, the cut to 5 is 10.5.
    expect(m).toEqual({ fiets: 9.5, level: 4 });
  });

  test("is null without a profile", () => {
    expect(measuredDifficulty(twoSides, {})).toBeNull();
  });
});

describe("measuredTraffic", () => {
  test("is the mean class over every side's points, rounded to the scale", () => {
    const m = measuredTraffic(twoSides, {
      "zwei:0": { secondary: 6 },
      "zwei:1": { primary: 2, tertiary: 2 },
    });
    // (6·3 + 2·4 + 2·2) / 10 = 3.
    expect(m?.level).toBe(3);
    expect(m?.main).toBe("secondary");
    expect(m?.shares).toEqual({
      minor: 0,
      primary: 0.2,
      secondary: 0.6,
      tertiary: 0.2,
      trunk: 0,
    });
  });

  test("a motorway reads as a trunk road, an unknown class as the quietest", () => {
    expect(
      measuredTraffic(twoSides, { "zwei:0": { motorway: 4 } }),
    ).toMatchObject({
      level: 5,
      main: "trunk",
    });
    expect(
      measuredTraffic(twoSides, { "zwei:0": { pedestrian: 4 } })?.level,
    ).toBe(1);
  });

  test("is null without a sampled point", () => {
    expect(measuredTraffic(twoSides, {})).toBeNull();
    expect(measuredTraffic(twoSides, { "zwei:0": {} })).toBeNull();
  });
});
