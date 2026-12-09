import { describe, expect, test } from "bun:test";

import { DRIVE_NONE } from "@/lib/app-state";
import {
  areaDrive,
  driveTargets,
  driveText,
  driveTime,
  ORIGINS,
  withinDrive,
} from "@/lib/drive";
import { DE } from "@/lib/i18n/dictionaries";
import type { Destination, DriveRow } from "@/lib/types";
import { makePass, makeTour, makeTown } from "@/test/fixtures";

const row: DriveRow = {
  "destination:far": null,
  "pass:far": 610,
  "pass:near": 170,
  "town:base": 245,
  "town:island": null,
  "town:sur": 200,
};

describe("withinDrive", () => {
  test("no chip, or no table yet, lets everything through", () => {
    expect(withinDrive(row, DRIVE_NONE, "pass", "far")).toBe(true);
    expect(withinDrive(null, 4, "pass", "far")).toBe(true);
  });

  test("a chip keeps what lies within its hours", () => {
    expect(withinDrive(row, 3, "pass", "near")).toBe(true);
    expect(withinDrive(row, 4, "pass", "far")).toBe(false);
  });

  test("a place no road reaches, or one not measured, is out", () => {
    expect(withinDrive(row, 10, "town", "island")).toBe(false);
    expect(withinDrive(row, 10, "town", "unknown")).toBe(false);
  });
});

const area = (baseTowns: string[]) =>
  ({ baseTowns, slug: "far" }) as unknown as Destination;

describe("areaDrive", () => {
  test("an area is as near as its nearest base town", () => {
    expect(areaDrive(row, area(["base", "sur"]))).toBe(200);
  });

  test("without a base town it keeps what its centre measured", () => {
    expect(areaDrive(row, area([]))).toBeNull();
    expect(areaDrive({ ...row, "destination:far": 300 }, area([]))).toBe(300);
  });
});

describe("driveTargets", () => {
  test("a road counts at every ascent start, a loop at its start, an area only without base towns", () => {
    const pass = makePass("p", 0, {
      ascents: [
        { from: { lat: 46, lon: 10 }, label: "Süd" },
        { from: { lat: 46.2, lon: 10 }, label: "Nord" },
      ],
    });
    const targets = driveTargets(
      [pass],
      [makeTour("t", ["p"])],
      [makeTown("o", 5)],
      [
        { baseTowns: ["o"], center: { lat: 46, lon: 10 }, slug: "a" },
        { baseTowns: [], center: { lat: 46, lon: 11 }, slug: "b" },
      ] as unknown as Destination[],
    );
    expect(targets.map((t) => [t.key, t.at.length])).toEqual([
      ["pass:p", 2],
      ["tour:t", 1],
      ["town:o", 1],
      ["destination:b", 1],
    ]);
  });
});

describe("the panel line", () => {
  test("time is said in steps of five minutes", () => {
    expect(driveTime(43, DE)).toBe("45 min");
    expect(driveTime(178, DE)).toBe("3 h");
    expect(driveTime(222, DE)).toBe("3 h 40 min");
  });

  test("it names the origin, says that it is derived, or that no road leads there", () => {
    expect(driveText(row, "muenchen", "town", "sur", DE)).toBe(
      "Ab München etwa 3 h 20 min mit dem Auto (abgeleitet, ohne Stau)",
    );
    expect(driveText(row, "muenchen", "town", "island", DE)).toBe(
      "Ab München nicht mit dem Auto erreichbar",
    );
    expect(driveText(null, "muenchen", "town", "sur", DE)).toBeNull();
    expect(driveText(row, "", "town", "sur", DE)).toBeNull();
  });

  test("every origin is a distinct slug", () => {
    const slugs = ORIGINS.map((o) => o.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
  });
});
