import { describe, expect, test } from "bun:test";

import { parseCell, parseOpenings } from "./openings";

/** The table as the site writes it (Sustenpass, December 2026), cut to four years. */
const TABLE = `<section class="yearly-overview-element"> <h1 class="title ">Wintersperre: Öffnung / Schliessung Sustenpass</h1>
<div class="yearly-overview-outer-container"><table class="yearly-overview-table"><thead><tr class="yearly-overview-years"><th> Pass/Jahr </th> <th>2026</th> <th>2025</th> <th>2024</th> <th>2017</th></tr></thead>
<tbody><tr><th class="yearly-overview-pass">Sustenpass</th><td></td><td>06.06. -27.10.</td><td>28.06. -11.11.</td><td>06.11.</td></tr></tbody></table></div></section>`;

const INFO = (befahrbar: string) =>
  `<div class="pass-info-element-grid"> <div>Kantone</div><div>Bern (BE)</div> <div>Befahrbar</div><div>${befahrbar}</div> </div>`;

describe("parseCell", () => {
  test.each([
    ["06.06. -27.10.", ["06-06", "10-27"]],
    ["16.04. -06.01.", ["04-16", "01-06"]],
    ["06.11.", [null, "11-06"]],
    ["23.05.", ["05-23", null]],
    ["", null],
    ["unbekannt", null],
  ] as const)("%p", (cell, expected) => {
    expect(parseCell(cell)).toEqual(expected as never);
  });
});

describe("parseOpenings", () => {
  test("reads the years, skips the column the site has not filled in yet", () => {
    expect(parseOpenings(TABLE + INFO("Wintersperre (Okt-Mai)"))).toEqual({
      allYear: false,
      years: {
        "2017": [null, "11-06"],
        "2024": ["06-28", "11-11"],
        "2025": ["06-06", "10-27"],
      },
    });
  });

  test("a road kept open all year has no table", () => {
    expect(parseOpenings(INFO("ganzjährig offen"))).toEqual({
      allYear: true,
      years: {},
    });
  });

  test("a page with neither is a changed layout, not an empty record", () => {
    expect(parseOpenings("<html><body>Wartung</body></html>")).toBeNull();
  });
});
