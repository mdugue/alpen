import { describe, expect, test } from "bun:test";

import { classAt, classCounts, routeStamp, samplePoints } from "./road-classes";
import type { ClassedWay } from "./road-classes";

// Two parallel ways running north, about 40 m apart at 46° N.
const ways: ClassedWay[] = [
  {
    geometry: [
      { lat: 46, lon: 10 },
      { lat: 46.01, lon: 10 },
    ],
    highway: "secondary",
  },
  {
    geometry: [
      { lat: 46, lon: 10.0005 },
      { lat: 46.01, lon: 10.0005 },
    ],
    highway: "track",
  },
];

describe("samplePoints", () => {
  test("spreads n points along the route, both ends included", () => {
    const geom = Array.from(
      { length: 11 },
      (_, i) => [46 + i / 100, 10] as [number, number],
    );
    const points = samplePoints(geom, 3);
    expect(points.map((p) => p.lat)).toEqual([46, 46.05, 46.1]);
  });

  test("never more points than the route has", () => {
    expect(
      samplePoints(
        [
          [46, 10],
          [46.1, 10],
        ] as never,
        30,
      ),
    ).toHaveLength(2);
    expect(samplePoints([] as never)).toEqual([]);
  });
});

describe("classAt", () => {
  test("takes the nearest way", () => {
    expect(classAt({ lat: 46.005, lon: 10.00005 }, ways)).toBe("secondary");
    expect(classAt({ lat: 46.005, lon: 10.00045 }, ways)).toBe("track");
  });

  test("is null when no way is within reach", () => {
    expect(classAt({ lat: 46.005, lon: 10.002 }, ways)).toBeNull();
  });
});

describe("classCounts", () => {
  test("counts each point once, and a point on no way nowhere", () => {
    expect(
      classCounts(
        [
          { lat: 46.002, lon: 10 },
          { lat: 46.004, lon: 10 },
          { lat: 46.006, lon: 10.0005 },
          { lat: 46.008, lon: 10.01 },
        ],
        ways,
      ),
    ).toEqual({ secondary: 2, track: 1 });
  });
});

describe("routeStamp", () => {
  test("changes with the route and only with it", () => {
    const a = [
      [46, 10],
      [46.1, 10],
    ] as [number, number][];
    expect(routeStamp(a)).toBe(
      routeStamp([
        [46, 10],
        [46.1, 10],
      ]),
    );
    expect(routeStamp(a)).not.toBe(
      routeStamp([
        [46, 10],
        [46.1, 10.01],
      ]),
    );
  });
});
