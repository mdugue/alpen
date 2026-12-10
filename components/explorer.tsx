"use client";

import { useEffect, useReducer, useRef, useState } from "react";

import { startAgentBridge } from "@/components/agent-bridge";
import { AppHeader } from "@/components/app-header";
import { FilterBar } from "@/components/filters/filter-bar";
import { useT } from "@/components/i18n";
import { PassMap } from "@/components/map/pass-map";
import { DetailPanel } from "@/components/panel/detail-panel";
import { SelectionContext } from "@/components/panel/weather-slot";
import { ScalesDialog } from "@/components/scales-dialog";
import { SeasonBand } from "@/components/season-band";
import { Shell } from "@/components/shell";
import { Sidebar } from "@/components/sidebar/sidebar";
import { Button } from "@/components/ui/button";
import { ALL_RANGES, initialState, NO_FILTERS, reduce } from "@/lib/app-state";
import type {
  Action,
  AppState,
  Env,
  Filters,
  Selection,
} from "@/lib/app-state";
import { homeAreasOf } from "@/lib/destination";
import { rangeWord, resetFilters } from "@/lib/filter-summary";
import { switchLangHref, useHashAdapter } from "@/lib/hash-adapter";
import { unpackPage } from "@/lib/page-wire";
import type { PageWire } from "@/lib/page-wire";
import { entityKey } from "@/lib/route-key";
import {
  buildDestinationRows,
  buildPassRows,
  buildTourRows,
  buildTownRows,
  currentBar,
  facetCount,
  hasPastEditions,
  tourFacetCount,
  seasonBand,
  tabCounts,
} from "@/lib/rows";
import type { ListInputs } from "@/lib/rows";
import { indexBySlug } from "@/lib/status";
import type { DriveRow, Period } from "@/lib/types";
import useFetch from "@/lib/use-fetch";
import { useMapEnvironment } from "@/lib/use-media-query";
import { useFavorites, useStorageAdapter, useStored } from "@/lib/use-stored";

interface Props {
  /** Everything the page loaded, as one value, packed (`getPageData`, lib/data.ts). */
  data: PageWire;
  /** Today's half-month, computed on the server in Europe/Berlin. */
  defaultPeriod: Period;
  /**
   * The entity page under the layout (plan 02): what the server rendered for
   * the path – a pass's or a town's streamed weather – shown in the panel's own block.
   * `null` on the start page.
   */
  children?: React.ReactNode;
}

/**
 * The composition: everything the explorer decides is `reduce` in
 * `lib/app-state.ts`, fed by the hash and the storage adapters; where the
 * parts stand and what they cover of the map is `Shell`
 * (components/shell.tsx). What is left here is the rows, the sentences they
 * are counted into, and the wiring of `dispatch` into each part.
 */
export const Explorer = ({ data: wire, defaultPeriod, children }: Props) => {
  // Unpacked once; the compiler keeps it for as long as the page's value is
  // the same, which is the whole visit.
  const data = unpackPage(wire);
  const {
    assets,
    climate,
    destinationMembers,
    destinations,
    openings,
    driveFiles,
    passes,
    tours,
    townRanges,
    townReach,
    towns,
    valleys,
    years,
  } = data;
  const { t, fmt, lang } = useT();
  // Everything the map draws differently for, in one value; the shell reads
  // the same `mobile` the map does, so the two can never disagree about which
  // layout is on screen.
  const mapEnv = useMapEnvironment();
  const isMobile = mapEnv.mobile;
  const env: Env = {
    destinations: destinations.map((d) => d.slug),
    mobile: isMobile,
    rangeBounds: assets.rangeBounds,
    today: defaultPeriod,
    tours: tours.map((tour) => tour.slug),
  };
  const [state, dispatch] = useReducer(
    (s: AppState, a: Action) => reduce(s, a, env),
    defaultPeriod,
    initialState,
  );
  const intent = useHashAdapter(state, dispatch, lang);
  // The agent bridge (WebMCP) over the UI SDK parts; once per document.
  useEffect(startAgentBridge, []);
  useStorageAdapter(state);
  const {
    compare,
    filters,
    hovered,
    last,
    profileCursor,
    profileZoom,
    requestedFit,
    requestedView,
    selection,
    sheet,
    shown,
    tab,
  } = state;

  const [sidebarOpen, setSidebarOpen] = useStored("sidebar");
  const [homeOrigin] = useStored("homeOrigin");
  /**
   * The drive times from the chosen origin, or from the last one chosen: the
   * chip filters with the first, the panel says how far a place is with
   * either (plan 36). One file per origin, asked for once it is chosen.
   */
  const origin = filters.origin || homeOrigin;
  const { data: drive } = useFetch<DriveRow>(driveFiles[origin] ?? null);
  const [scalesOpen, setScalesOpen] = useState(false);
  const { isFavorite, toggle: toggleFavorite } = useFavorites();
  const sidebarRoot = useRef<HTMLDivElement>(null);

  const passIndex = indexBySlug(passes);
  const townIndex = indexBySlug(towns);
  /** The areas the list holds each town under (`homeAreasOf`). */
  const townAreas = Object.fromEntries(
    towns.map((town) => [
      town.slug,
      homeAreasOf(town, destinations, destinationMembers),
    ]),
  );
  /** What every list is built from besides the filters (`ListInputs`). */
  const inputs: ListInputs = {
    drive: filters.origin ? drive : null,
    isFavorite,
    signals: { climate, openings, valleys },
    w: t,
    years,
  };
  const rows = {
    destination: buildDestinationRows(
      destinations,
      destinationMembers,
      passIndex,
      townIndex,
      filters,
      inputs,
    ),
    pass: buildPassRows(passes, filters, inputs),
    tour: buildTourRows(tours, passIndex, filters, inputs),
    town: buildTownRows(towns, townRanges, filters, inputs, townAreas),
  };
  /**
   * The roads the filters leave out, with the status they would have – the
   * map's grey shadows. Every road the half-month grades, less the ones the
   * list holds: whatever leaves a road out, the map still says it is there.
   */
  const kept = new Set(rows.pass.map((r) => r.pass.slug));
  const ghosts = shown.passes
    ? buildPassRows(passes, resetFilters(filters), inputs).filter(
        (r) => !kept.has(r.pass.slug),
      )
    : [];
  /** The number on each tab, and on the phone's button that opens the list. */
  const counts = tabCounts(rows);
  /**
   * The compare sheet's columns, in the order they were picked: every picked
   * area for the chosen half-month, whatever the list's filters hide – a
   * comparison is not a search result.
   */
  const compareRows = buildDestinationRows(
    destinations.filter((d) => compare.includes(d.slug)),
    destinationMembers,
    passIndex,
    townIndex,
    { ...NO_FILTERS, period: filters.period },
    inputs,
  );
  const compared = compare
    .map((slug) => compareRows.find((r) => r.destination.slug === slug))
    .filter((r) => r !== undefined);
  /** What selecting an area frames: the box around its members (`membersOf`). */
  const destinationBounds = Object.fromEntries(
    Object.entries(destinationMembers).map(([slug, m]) => [slug, m.bounds]),
  );
  /** The ranges the data holds a road for – the chips the "Gebirge" group shows. */
  const ranges = ALL_RANGES.filter((r) => assets.rangeBounds[r] !== undefined);
  /**
   * The number on every filter chip. The patch both applies the option and
   * lifts its own group's filter, which is what makes the count answer "what
   * happens if I press this" instead of "what is left of my current choice";
   * `facetCount` explains why that is the only honest arithmetic here.
   */
  const countWith = (patch: Partial<Filters>) =>
    facetCount(passes, filters, patch, inputs);
  /** The same for the loops, behind the tour-type chips. */
  const tourCountWith = (patch: Partial<Filters>) =>
    tourFacetCount(tours, passIndex, filters, patch, inputs);
  /**
   * The 24 bars the season bar draws, and the headline's counts: the same
   * arithmetic over the same passes, so the sentence at the top and the ribbon
   * at the bottom can never disagree.
   */
  const band = seasonBand(passes, filters, inputs);
  const bar = currentBar(band, filters.period);

  const select = (sel: Selection) =>
    dispatch({ selection: sel, type: "select" });
  const hover = (sel: Selection | null) =>
    dispatch({ selection: sel, type: "hover" });

  /** Back to the list; focus returns to the row the detail came from. */
  const back = () => {
    const closed = selection;
    dispatch({ type: "back" });
    requestAnimationFrame(() => {
      const root = sidebarRoot.current;
      const row =
        closed &&
        root?.querySelector<HTMLElement>(`[data-row="${entityKey(closed)}"]`);
      (row ?? root?.querySelector<HTMLElement>("input[type=search]"))?.focus({
        preventScroll: !row,
      });
    });
  };

  return (
    <>
      <SelectionContext.Provider value={selection}>
        <Shell
          mobile={isMobile}
          sidebarOpen={sidebarOpen}
          selection={selection}
          last={last}
          sheet={sheet}
          dispatch={dispatch}
          onBack={back}
          listRef={sidebarRoot}
          map={(inset) => (
            /* What the list shows for a kind is what the map shows for that
             kind; the visibility switches only add a layer toggle on top,
             and `buildScene` (lib/map-scene.ts) reads both. */
            <PassMap
              rows={rows}
              ghosts={ghosts}
              shown={shown}
              townReach={townReach}
              assets={assets}
              destinationBounds={destinationBounds}
              selection={selection}
              hovered={hovered}
              onHover={hover}
              onSelect={select}
              onViewChange={(view) => dispatch({ type: "view", view })}
              intent={intent}
              profileCursor={profileCursor}
              profileZoom={profileZoom}
              requestedFit={requestedFit}
              requestedView={requestedView}
              inset={inset}
              env={mapEnv}
              langHref={(to) => switchLangHref(state, to)}
            />
          )}
          overlay={
            <FilterBar
              filters={filters}
              setFilters={(update) => dispatch({ type: "filters", update })}
              countWith={countWith}
              tourCountWith={tourCountWith}
              ranges={ranges}
              onRange={(range) => dispatch({ range, type: "range" })}
              hasEditions={hasPastEditions(tours)}
            />
          }
          header={
            <AppHeader
              bar={bar}
              where={rangeWord(filters, t)}
              sidebarOpen={sidebarOpen}
              onToggleSidebar={() => setSidebarOpen(!sidebarOpen)}
              onOpenScales={() => setScalesOpen(true)}
            />
          }
          band={
            <>
              <SeasonBand
                band={band}
                bar={bar}
                today={defaultPeriod}
                onChange={(period) => dispatch({ period, type: "period" })}
              />
              <Button
                className="w-full lg:hidden"
                onClick={() => dispatch({ open: true, type: "list" })}
              >
                {t.kinds[tab]} ({fmt(counts[tab])})
              </Button>
            </>
          }
          sidebar={(variant) => (
            <Sidebar
              variant={variant}
              filters={filters}
              rows={rows}
              compare={compare}
              compared={compared}
              counts={counts}
              totals={{
                // The areas' tab lists every area and, after them, the
                // towns no area holds (`nestTowns`).
                destination:
                  destinations.length +
                  towns.filter((town) => townAreas[town.slug]?.length === 0)
                    .length,
                pass: passes.length,
                tour: tours.length,
              }}
              countWith={countWith}
              ranges={ranges}
              shown={shown}
              tab={tab}
              selection={selection}
              hovered={hovered}
              dispatch={dispatch}
              onToggleFavorite={toggleFavorite}
              onOpenScales={() => setScalesOpen(true)}
            />
          )}
          detail={(sel) => (
            <DetailPanel
              selection={sel}
              data={{ ...data, passIndex, townIndex }}
              period={filters.period}
              hovered={hovered}
              favorite={isFavorite(sel.kind, sel.slug)}
              actions={{
                onBack: back,
                onHover: hover,
                onProfileCursor: (at) =>
                  dispatch({ at, type: "profileCursor" }),
                onProfileZoom: (at) => dispatch({ at, type: "profileZoom" }),
                onSelect: select,
                onToggleFavorite: () => toggleFavorite(sel.kind, sel.slug),
              }}
              weather={children}
              drive={origin ? { origin, row: drive } : undefined}
            />
          )}
        />
      </SelectionContext.Provider>

      <ScalesDialog
        open={scalesOpen}
        onOpenChange={setScalesOpen}
        ranges={ranges}
      />
    </>
  );
};
