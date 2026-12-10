import { describe, expect, test } from "bun:test";

import { fietsIndex, measuredDifficulty, roadKind } from "@/lib/measured";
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

const at = (classes: Record<string, number>) => ({ classes, route: "x" });

describe("roadKind", () => {
  test("is the kind most points of every side lie on", () => {
    expect(
      roadKind(twoSides, {
        "zwei:0": at({ secondary: 6 }),
        "zwei:1": at({ primary: 2, tertiary: 2 }),
      }),
    ).toBe("secondary");
  });

  test("a motorway is a trunk road, an unknown class a minor one, and a tie goes to the coarser", () => {
    expect(roadKind(twoSides, { "zwei:0": at({ motorway: 4 }) })).toBe("trunk");
    expect(roadKind(twoSides, { "zwei:0": at({ pedestrian: 4 }) })).toBe(
      "minor",
    );
    expect(
      roadKind(twoSides, { "zwei:0": at({ primary: 2, residential: 2 }) }),
    ).toBe("primary");
  });

  test("is null without a sampled point", () => {
    expect(roadKind(twoSides, {})).toBeNull();
    expect(roadKind(twoSides, { "zwei:0": at({}) })).toBeNull();
  });
});
