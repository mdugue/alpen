import { describe, expect, test } from "bun:test";

import { parseClosureCards } from "@/lib/closure-cards";

const SPRITE = "/_resources/themes/alpen-paesse/images/sprite_2026.svg";

/** One card as the overview writes it (December 2026), cut after its first two badges. */
const card = (slug: string, icon: string, label: string, since?: string) =>
  `<li class="passes-element-item"> <div class="pass-card"><div class="pass-card-text"><div class="pass-card-title"><div class="pass-card-title-inner"><a href="/de/alpenpaesse/${slug}" title="X" class="pass-card-link">X</a></div></div><div class="pass-card-row"><div class="pass-card-badge"><div class="pass-card-badge-icons"> <div class="icon-circle" data-background="color-primary"> <svg class="icon icon-status-${icon} " > <use xlink:href="${SPRITE}#status-${icon}"></use></svg> </div><div class="icon-circle"> <svg class="icon icon-status-winter " > <use xlink:href="${SPRITE}#status-winter"></use></svg> </div> </div><div class="pass-card-badge-text"><div class="pass-card-badge-text-clamp-1">${label}</div>${
    since
      ? `<div class="pass-card-badge-text-clamp-1">Unverändert gültig seit:: ${since}</div>`
      : ""
  }</div></div><div class="pass-card-badge"><div class="pass-card-badge-icons"> <div class="icon-circle" data-background="color-warning"> <svg class="icon icon-weather-status-clear " > <use xlink:href="${SPRITE}#weather-status-clear"></use></svg> </div> </div> <div class="pass-card-badge-text"> 5°C </div> </div></div></div></div></li>`;

describe("parseClosureCards", () => {
  test("reads the state, the canton's line and when it was set", () => {
    const html =
      card("sustenpass", "closed", "Wintersperre", "18.11.2026, 10:09") +
      card(
        "berninapass",
        "open",
        "Offen, schneebedeckt. Gefahr von Eisgl&auml;tte",
        "09.12.2026, 19:47",
      );
    expect(parseClosureCards(html)).toEqual({
      berninapass: {
        label: "Offen, schneebedeckt. Gefahr von Eisglätte",
        open: true,
        since: "2026-12-09T19:47",
      },
      sustenpass: {
        label: "Wintersperre",
        open: false,
        since: "2026-11-18T10:09",
      },
    });
  });

  test("a card without a date still says its state", () => {
    expect(
      parseClosureCards(card("oberalppass", "open", "Offen")).oberalppass,
    ).toEqual({ label: "Offen", open: true, since: null });
  });

  test("a card without the state icon is left out, not guessed", () => {
    expect(parseClosureCards(card("x", "clouds", "Offen"))).toEqual({});
    expect(parseClosureCards("<html>Wartung</html>")).toEqual({});
  });
});
