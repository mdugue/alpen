"use client";

import type { FeatureCollection } from "geojson";
import {
  Compass,
  Locate,
  LocateFixed,
  LocateOff,
  MoreHorizontal,
  Scan,
} from "lucide-react";
import type { StyleSpecification } from "maplibre-gl";

import "maplibre-gl/dist/maplibre-gl.css";
import { LngLat, Map as MLMap, Popup, setWorkerUrl } from "maplibre-gl";
import { useEffect, useEffectEvent, useRef, useState } from "react";

import { useT } from "@/components/i18n";
import {
  addIcons,
  appLayers,
  baseStack,
  hillshadeLayer,
  readColors,
} from "@/components/map/app-layers";
import { useCamera } from "@/components/map/apply-camera";
import {
  applyEnvironment,
  buildEnv,
  placeProvenance,
  provenanceControls,
} from "@/components/map/apply-environment";
import type { MapEnv, Provenance } from "@/components/map/apply-environment";
import { applyScene, sceneHost } from "@/components/map/apply-scene";
import type { SceneHost } from "@/components/map/apply-scene";
import { FanOverlay } from "@/components/map/fan-overlay";
import { LanguageField } from "@/components/map/language-field";
import {
  baseLayers,
  OVERLAYS,
  overlayName,
  vectorBase,
} from "@/components/map/map-style";
import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import {
  Field,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Switch } from "@/components/ui/switch";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { DEFAULT_VIEW } from "@/lib/app-state";
import type { MapView, Selection, Shown } from "@/lib/app-state";
import { BASEMAP_SOURCE_ID, basemapSource, GLYPHS } from "@/lib/basemap";
import type { FitView } from "@/lib/fan";
import type { Bounds } from "@/lib/geo";
import type { Lang } from "@/lib/i18n";
import { HIT_LAYERS, SOURCE } from "@/lib/layer-ids";
import type { MapAssets } from "@/lib/map-assets";
import {
  FIT_MS,
  FIT_PADDING,
  fitDone,
  flightFor,
  locateBounds,
} from "@/lib/map-camera";
import type { CameraIntent, Inset } from "@/lib/map-camera";
import { DOUBLE_MS, isDoubleClick, pick } from "@/lib/map-pick";
import type { Tap } from "@/lib/map-pick";
import { buildScene } from "@/lib/map-scene";
import type { Scene } from "@/lib/map-scene";
import type { TownReach } from "@/lib/nearby";
import { entityKey } from "@/lib/route-key";
import type { PassRow, Rows } from "@/lib/rows";
import type { LatLon } from "@/lib/types";
import { useGeolocation } from "@/lib/use-geolocation";
import type { MapEnvironment } from "@/lib/use-media-query";
import { useStored } from "@/lib/use-stored";
import { cn, MAP_CLUSTER, MAP_TOOL } from "@/lib/utils";

interface Props {
  /**
   * What the four lists show – the same rows, drawn as marks, lines and
   * names. `buildScene` (lib/map-scene.ts) turns them into what the map
   * draws; nothing is translated on the way in.
   */
  rows: Rows;
  /** The roads the filters leave out, drawn as grey shadows (`Scene.ghosts`). */
  ghosts: readonly PassRow[];
  /** The "auf der Karte" switches: the layer toggle on top of the lists. */
  shown: Shown;
  /**
   * The area each town reaches – the hull over the passes within reach,
   * precomputed in `lib/nearby.ts`. Drawn while a town is hovered, in the list
   * or on the map, so "was ist von hier aus erreichbar" is answered on the map
   * itself. A selected town is flown to instead: from inside the hull there is
   * nothing to see.
   */
  townReach: TownReach;
  /**
   * The ascent and tour lines never arrive as props: MapLibre fetches them as
   * static GeoJSON from these URLs and tiles them in its worker. Which lines
   * show and how is a layer filter and feature state, both of them scene
   * fields.
   */
  assets: MapAssets;
  /** The box around each destination's members – what selecting one frames. */
  destinationBounds: Record<string, Bounds>;
  selection: Selection | null;
  /**
   * What the pointer is over, from either half of the screen. The map both
   * reports it (its own pointer) and answers it (a row hovered in the list),
   * which is what finally ties the two together – see `hovered` in
   * `explorer.tsx`.
   */
  hovered: Selection | null;
  onHover: (sel: Selection | null) => void;
  onSelect: (sel: Selection) => void;
  /**
   * Where the camera has come to rest, once it has: the hash adapter writes it
   * (`writeHash` in `lib/map-camera.ts`). Not every frame of a flight – a link
   * to a camera still on its way is a link to nowhere in particular.
   */
  onViewChange: (v: MapView) => void;
  /**
   * What the opening camera owes the link the page was opened with, read from
   * the hash before the map is built (`cameraIntent`, lib/hash-adapter.ts).
   * The map is built on its `view` and waits for it, which is also why it is
   * the one prop with no default: `null` means the hash has not been read yet.
   */
  intent: CameraIntent | null;
  /**
   * Camera requested from outside (a hash pasted into an open page). The map
   * is otherwise the source of truth for its camera, so this is applied only
   * when the object identity changes.
   */
  requestedView: MapView | null;
  /**
   * A frame asked for by the range chip (`requestedFit` in `lib/app-state.ts`).
   * A fresh box per press, applied when the object identity changes, like the
   * view above.
   */
  requestedFit: Bounds | null;
  /** Road point under the elevation-profile cursor, marked on the ascent. */
  profileCursor: LatLon | null;
  /**
   * Fly-to request from a click on the elevation profile. A fresh object per
   * click, so the same point can be asked for twice.
   */
  profileZoom: LatLon | null;
  /**
   * What the shell covers of the map on each edge, in pixels
   * (`shellGeometry`, lib/shell-geometry.ts): the panels on the left, the
   * header at the top, the season bar or whichever drawer is in front at the
   * bottom. Camera targets land in what is left of it.
   */
  inset: Inset;
  /**
   * What the device does differently: the colour scheme the layers are painted
   * in, whether the pointer is a finger, whether motion is unwanted and whether
   * the shell is the phone one. All four used to be `matchMedia` calls inside
   * the map, one of them in a function documented as pure.
   */
  env: MapEnvironment;
  /** The same place in another language, for the view menu (`switchLangHref`). */
  langHref: (to: Lang) => string;
}

const EMPTY: FeatureCollection = { features: [], type: "FeatureCollection" };
/** A click on the elevation profile: close enough to count the hairpins. */
const PROFILE_ZOOM = 13;
const PROFILE_MS = 900;

/**
 * The two tools share one segmented column in the map's top-right corner. They
 * are the only furniture on the map itself now that the period control has
 * moved into the shell's bottom bar, so the corner holds what is about the
 * *picture* – framing it, and what it is drawn on – and nothing about the
 * domain.
 */
const TOOL = "size-9";

/** Slack around the pointer, so a near miss on a label still counts. */
const HIT_SLOP = 4;

/**
 * The one entity under a point, resolved across every hit layer at once.
 *
 * A single query instead of a handler per layer: overlapping areas are the
 * normal case here, and only one of them may win a click. Which one is
 * `pick` (lib/map-pick.ts) – a decision over plain records, so the rule
 * behind every click is tested without a map.
 */
const pickAt = (m: MLMap, x: number, y: number): Selection | null => {
  const layers = HIT_LAYERS.filter((id) => m.getLayer(id));
  if (layers.length === 0) return null;
  const features = m.queryRenderedFeatures(
    [
      [x - HIT_SLOP, y - HIT_SLOP],
      [x + HIT_SLOP, y + HIT_SLOP],
    ],
    { layers },
  );
  return pick(
    features.map((f) => ({
      layer: f.layer.id,
      point:
        f.geometry.type === "Point"
          ? (f.geometry.coordinates as [number, number])
          : null,
      slug: String(f.properties.slug ?? ""),
    })),
    { x, y },
    (at) => m.project([at[0], at[1]]),
  );
};

// MapLibre resolves its worker via import.meta.url, which Turbopack does not
// serve; scripts/copy-maplibre-worker.ts places a copy under public/maplibre.
setWorkerUrl("/maplibre/maplibre-gl-worker.mjs");

/** How long the fan stays open once nothing holds it, in ms: the trip from a dot to its name. */
const FAN_RELEASE_MS = 250;
/** How long the pointer rests before a fan opens, in ms: long enough to cross a road, short enough to feel like the answer. */
const FAN_OPEN_MS = 150;

export const PassMap = ({
  rows,
  ghosts,
  shown,
  townReach,
  assets,
  destinationBounds,
  selection,
  hovered,
  onHover,
  onSelect,
  onViewChange,
  intent,
  profileCursor,
  profileZoom,
  requestedView,
  requestedFit,
  inset,
  env,
  langHref,
}: Props) => {
  const { lang, t } = useT();
  const container = useRef<HTMLDivElement>(null);
  /** Where the visitor is, once they have pressed the locate button. */
  const [located, locate] = useGeolocation();
  const map = useRef<MLMap | null>(null);
  const [ready, setReady] = useState(false);
  const [is3d, setIs3d] = useState(false);
  /**
   * Whether the map is turned away from north, and by how much.
   *
   * The compass is the one tool that is not always there: a map pointing north
   * needs no control saying so, and the corner is quieter without it. The
   * boolean is state, because it mounts and unmounts a button. The angle is a
   * ref, because the needle follows a drag frame by frame and a re-render per
   * frame to turn an icon would be the most expensive way to do that.
   */
  const [turned, setTurned] = useState(false);
  /** The two controls in the map's quiet corner. */
  const provenance = useRef<Provenance | null>(null);
  const bearing = useRef(0);
  const needle = useRef<SVGSVGElement | null>(null);
  /** Points the needle north; also applies the angle it mounts at. */
  const aimNeedle = (el: SVGSVGElement | null) => {
    needle.current = el;
    if (el) el.style.transform = `rotate(${-bearing.current}deg)`;
  };
  /**
   * The area whose roads are named round it (lib/fan.ts), and whether the
   * pointer is on those names. The scene says which area it should be, and
   * the effect below says when.
   */
  const [fan, setFan] = useState<string | null>(null);
  /** Which area's names the pointer is on – only that area's fan it holds. */
  const [overFan, setOverFan] = useState<string | null>(null);
  /**
   * The zoom and the map's size, which decide whether an area is small
   * enough on the screen to be fanned out (`fanFits`, lib/fan.ts): taken when
   * a zoom ends and when the map is resized, not on every frame of either.
   */
  const [measured, setMeasured] = useState<FitView | null>(null);
  /**
   * What the map draws, as one value, and what of it has been applied.
   *
   * The scene is built from the props on every render (`buildScene`,
   * lib/map-scene.ts) and the effect below hands MapLibre the difference to
   * the last one – so a hover that changes nothing costs nothing, and nothing
   * the map shows is decided in an effect any more.
   */
  const scene = buildScene({
    env: { coarse: env.coarsePointer },
    fan,
    ghosts,
    hovered,
    overFan: overFan === fan,
    profileCursor,
    rows,
    selection,
    shown,
    tourBounds: assets.tourBounds,
    townReach,
    // What the panels leave of the map is what the area is measured against.
    // The panels float over the map, so at least half of it counts: a narrow
    // window with both open would otherwise leave no area a fan.
    view: measured && {
      height: Math.max(
        measured.height - inset.top - inset.bottom,
        measured.height / 2,
      ),
      width: Math.max(
        measured.width - inset.left - inset.right,
        measured.width / 2,
      ),
      zoom: measured.zoom,
    },
    w: t,
    you: located.at,
  });
  // Opening waits `FAN_OPEN_MS`, so a pointer crossing the map does not set
  // off a fan per road it passes; closing, or falling back to the area in the
  // panel, waits `FAN_RELEASE_MS`.
  const { fanNext } = scene;
  const fanOpening = fanNext !== null && hovered !== null;
  useEffect(() => {
    if (fanNext === fan) return;
    const id = setTimeout(
      () => setFan(fanNext),
      fanOpening ? FAN_OPEN_MS : FAN_RELEASE_MS,
    );
    return () => clearTimeout(id);
  }, [fan, fanNext, fanOpening]);
  const applied = useRef<Scene | null>(null);
  const host = useRef<SceneHost | null>(null);
  /**
   * Every camera move the map makes by itself goes through this one machine
   * (`camera` in lib/map-camera.ts): the effects below turn a prop change into
   * an event, `send` hands back the commands and the adapter carries them out.
   * Nothing here branches on where the camera happens to be.
   */
  const { issue, send } = useCamera(map, onViewChange, () => ({
    reduceMotion: env.reduceMotion,
  }));
  /** One string per selected entity: what the camera effects change on. */
  const selKey = selection && entityKey(selection);
  const [base, setBase] = useStored("base");
  const [overlays, setOverlays] = useStored("overlays");
  /**
   * The environment the map should be in, as one value: what the device says
   * and what the view menu was set to. The effect below hands the applier the
   * difference to the one the map *is* in (`applyEnvironment`,
   * components/map/apply-environment.ts), which is why none of it needs a
   * "has this been applied yet" ref of its own any more.
   *
   * `is3d` lives here rather than beside the map because the terrain is its
   * only consequence: the switch reads this value back, and nothing else in
   * the component sets a terrain.
   */
  const mapEnv = buildEnv({
    base,
    device: env,
    overlays,
    terrain: is3d,
    w: t,
  });
  /**
   * The environment the map is in. Seeded with what the style was built from
   * rather than left empty: the map is built during the hydration render,
   * where a stored value is not known yet (`useSyncExternalStore` hands out
   * the server snapshot), so the first difference is exactly what the stored
   * values changed.
   */
  const appliedEnv = useRef<MapEnv | null>(null);
  // Callbacks are needed in map event handlers that are only registered
  // during setup; refs keep them current without rebuilding the map.
  const onSelectRef = useRef(onSelect);
  const onHoverRef = useRef(onHover);
  useEffect(() => {
    onSelectRef.current = onSelect;
    onHoverRef.current = onHover;
  }, [onSelect, onHover]);
  // A fix can take seconds to arrive; it is framed with the roads drawn then,
  // not with the ones drawn when the button was pressed.
  const drawnPasses = useRef(rows.pass);
  useEffect(() => {
    drawnPasses.current = rows.pass;
  }, [rows.pass]);

  /**
   * What the pointer is over, as the map last heard it. The map reports a
   * hover and is answered by the scene like any other half of the screen, so
   * this is not a second hover state: it is what keeps the pointer from
   * dispatching the same entity on every mouse move across one dot.
   */
  const hoveredRef = useRef<Selection | null>(hovered);
  useEffect(() => {
    hoveredRef.current = hovered;
  }, [hovered]);

  // --- Build the map once ------------------------------------------------
  // Once the intent is known, which is one tick after the first commit: the
  // map is built on the camera a shared link carries, and reading the hash for
  // it is the hash adapter's business, not the map's.
  useEffect(() => {
    if (!container.current || map.current || !intent) return;
    const colors = readColors(container.current);
    // What the style below is built from is what the environment applier is
    // told the map is already in – terrain excepted, which the style carries
    // none of and the applier switches on once `is3d` says so.
    appliedEnv.current = { ...mapEnv, terrain: false };
    const { ground, detail } = baseStack(mapEnv.base, env.scheme, lang);

    const style: StyleSpecification = {
      glyphs: GLYPHS,
      layers: [
        ...ground,
        hillshadeLayer(env.scheme, overlays.includes("hillshade")),
        ...detail,
        ...OVERLAYS.map((o) => ({
          id: `ov-${o.id}`,
          layout: {
            visibility: overlays.includes(o.id)
              ? ("visible" as const)
              : ("none" as const),
          },
          paint: { "raster-opacity": o.opacity },
          source: `ov-${o.id}`,
          type: "raster" as const,
        })),
        ...appLayers(colors, env),
      ],
      sources: {
        [BASEMAP_SOURCE_ID]: basemapSource(t),
        dem: {
          attribution: "Terrain © Mapzen/AWS",
          encoding: "terrarium",
          maxzoom: 15,
          tileSize: 256,
          tiles: [
            "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png",
          ],
          type: "raster-dem",
        },
        ...Object.fromEntries(
          baseLayers(t).map((b) => [
            b.id,
            {
              attribution: b.attribution,
              maxzoom: b.maxzoom,
              tileSize: 256,
              tiles: b.tiles,
              type: "raster",
            },
          ]),
        ),
        ...Object.fromEntries(
          OVERLAYS.map((o) => [
            `ov-${o.id}`,
            {
              attribution: o.attribution,
              maxzoom: o.maxzoom,
              tileSize: 256,
              tiles: [...o.tiles],
              type: "raster",
            },
          ]),
        ),
        // What the scene writes: empty until it has been applied once.
        [SOURCE.cursor]: { data: EMPTY, type: "geojson" },
        [SOURCE.you]: { data: EMPTY, type: "geojson" },
        [SOURCE.destinationLabels]: { data: EMPTY, type: "geojson" },
        [SOURCE.destinations]: { data: EMPTY, type: "geojson" },
        [SOURCE.ghosts]: { data: EMPTY, type: "geojson" },
        [SOURCE.hover]: { data: EMPTY, type: "geojson" },
        // Keyed by slug for the fan's feature state (`PassState`), as the towns are.
        [SOURCE.passes]: { data: EMPTY, promoteId: "slug", type: "geojson" },
        [SOURCE.reach]: { data: EMPTY, type: "geojson" },
        // Static files with a content hash in the name (scripts/build-map-assets.ts);
        // promoteId makes the `id` property the feature id for feature state.
        [SOURCE.routes]: {
          data: assets.routesUrl,
          promoteId: "id",
          type: "geojson",
        },
        [SOURCE.tours]: {
          data: assets.toursUrl,
          promoteId: "id",
          type: "geojson",
        },
        [SOURCE.towns]: { data: EMPTY, promoteId: "slug", type: "geojson" },
      },
      version: 8,
    };

    const { view } = intent;
    const m = new MLMap({
      // Placed by hand below, in the corner opposite the tools.
      attributionControl: false,
      bearing: view.bearing,
      center: [view.lon, view.lat],
      container: container.current,
      locale: {
        "AttributionControl.ToggleAttribution": t.map.attribution,
        "Map.Title": t.map.title,
        "ScaleControl.Kilometers": "km",
        "ScaleControl.Meters": "m",
      },
      maxPitch: 75,
      pitch: view.pitch,
      style,
      zoom: view.zoom,
    });
    map.current = m;
    // Test hook for the e2e suite (never in a production build): the map
    // itself, and nothing else. What the suite needs to *judge* the map with –
    // the box a pass is framed into, say – it derives from the same data the
    // app does, rather than being handed it through the window.
    if (process.env.NEXT_PUBLIC_TEST_HOOKS === "1") {
      (window as unknown as { __alpen?: { map: MLMap } }).__alpen = { map: m };
    }
    /*
     * Provenance: the scale bar and who the map is by. Both quiet and small –
     * they are read once, not operated – while everything a visitor presses
     * lives in the top-right group.
     *
     * The attribution stays *on the map* behind a single ⓘ rather than moving
     * into the view menu: one clearly identifiable interaction is what the
     * OSM attribution guidelines ask for, and a line inside a menu about map
     * types is neither identifiable nor one interaction.
     */
    const controls = provenanceControls();
    provenance.current = controls;
    placeProvenance(m, controls, env.mobile, container.current);

    // `style.load`, not `load`: the latter waits for every source, and the
    // ascent and tour lines are a megabyte of GeoJSON fetched over holiday
    // Wi-Fi. Once the style is parsed the sources exist, so the markers,
    // filters and feature state can go in at once; the lines follow when
    // their files arrive (state set before that is applied as they load).
    // A link that carries a tilt opens tilted, and the terrain that belongs to
    // it is the environment applier's to switch on – the style itself carries
    // none, so `is3d` is the whole of it.
    const measure = () => {
      const { clientHeight: height, clientWidth: width } = m.getContainer();
      const zoom = Math.round(m.getZoom() * 10) / 10;
      // A resize fires every frame of a drag; only a change is news.
      setMeasured((was) =>
        was?.zoom === zoom && was.width === width && was.height === height
          ? was
          : { height, width, zoom },
      );
    };
    m.on("zoomend", measure);
    m.on("resize", measure);
    m.on("style.load", () => {
      addIcons(m, colors);
      if (view.pitch > 1) setIs3d(true);
      measure();
      setReady(true);
    });

    // One pointer resolution for the whole map rather than a handler per
    // layer: the hit areas overlap, and exactly one entity may answer a hover
    // or a click (`pickAt` above decides which).
    const popup = new Popup({
      closeButton: false,
      closeOnClick: false,
      offset: 12,
    });
    host.current = sceneHost(m, popup);
    /** Last pointer position, so a moving map re-reads what is under it. */
    let at: { x: number; y: number } | null = null;

    const hover = () => {
      // While the map moves there is nothing to aim at, and a label following
      // a drag is only noise.
      const hit = at && !m.isMoving() ? pickAt(m, at.x, at.y) : null;
      m.getCanvas().style.cursor = hit ? "pointer" : "";
      const was = hoveredRef.current;
      if ((hit && was && entityKey(hit) === entityKey(was)) || (!hit && !was))
        return;
      // The map reports what its pointer is over and draws nothing itself: the
      // ring, the wider lines, the reach hull and the label all come back
      // through the scene, which is what makes a mark hovered here and a row
      // hovered in the list answer with the same picture (`hovered` in
      // explorer.tsx). Noted before it is dispatched, so the rest of the
      // pointer events in this frame do not repeat it.
      hoveredRef.current = hit;
      onHoverRef.current(hit);
    };

    // Hover is a mouse affordance; a finger has none, and a label under it
    // would cover what was just tapped.
    if (!env.coarsePointer) {
      m.on("mousemove", (e) => {
        at = { x: e.point.x, y: e.point.y };
        hover();
      });
      m.on("mouseout", (e) => {
        // Onto a name of the fan, which reports its own road: the browser
        // tells the name first, and a `null` here would undo it.
        const to = e.originalEvent.relatedTarget;
        if (to instanceof Element && to.closest("[data-fan]")) return;
        at = null;
        hover();
      });
    }
    /** The selection a click has resolved but not yet handed over. */
    let pending: ReturnType<typeof setTimeout> | null = null;
    /** The previous click, to tell the second half of a double click apart. */
    let clicked: Tap | null = null;
    const dropPending = () => {
      if (pending) clearTimeout(pending);
      pending = null;
    };

    m.on("click", (e) => {
      const tap: Tap = { t: Date.now(), x: e.point.x, y: e.point.y };
      const prev = clicked;
      clicked = tap;
      // A click that follows another one closely is the map's zoom gesture,
      // not a pick (`isDoubleClick`, lib/map-pick.ts): it drops what the first
      // one lined up and selects nothing itself. A third click in the same run
      // finds nothing pending and stops here too, so a run of fast clicks
      // never ends in a panel.
      if (isDoubleClick(prev, tap)) {
        dropPending();
        return;
      }
      const hit = pickAt(m, tap.x, tap.y);
      dropPending();
      if (!hit) return;
      pending = setTimeout(() => {
        pending = null;
        onSelectRef.current(hit);
      }, DOUBLE_MS);
    });
    // A mouse announces the double click itself; a tap on a phone may not, and
    // the timing above is what catches that one.
    m.on("dblclick", dropPending);

    // The needle follows the drag; `rotate` fires per frame, and the boolean
    // only changes on the first of them, so every later call bails out of the
    // render. `moveend` covers the flights that carry a bearing with them.
    const spin = () => {
      bearing.current = m.getBearing();
      needle.current?.style.setProperty(
        "transform",
        `rotate(${-bearing.current}deg)`,
      );
      setTurned(Math.abs(bearing.current) > 0.5);
    };
    m.on("rotate", spin);
    spin();

    // Keep the 3D toggle honest when the map is tilted by drag or compass;
    // the terrain follows it through the environment, in both directions.
    m.on("pitchend", () => {
      setIs3d(m.getPitch() > 1);
    });

    /*
     * One listener for everything a camera at rest settles: what is under the
     * pointer now that the picture has moved, where the needle points, and the
     * camera's own next move.
     *
     * There were three of these, registered in three places, and which of them
     * ran first decided whether a flight's leftover padding was applied before
     * or after the hash was written. Now the order is one function's three
     * lines, and only the third of them decides anything: `byUser` tells a
     * drag, a wheel and a pinch – the moves MapLibre makes on the visitor's
     * own behalf, and the only ones carrying a DOM event – from the app's.
     */
    m.on("moveend", (e) => {
      if (!env.coarsePointer) hover();
      spin();
      send({ byUser: Boolean(e.originalEvent), type: "moveend" });
    });

    // The container changes size when the sidebar collapses; MapLibre only
    // tracks window resizes on its own.
    const ro = new ResizeObserver(() => {
      m.resize();
    });
    ro.observe(container.current);

    return () => {
      ro.disconnect();
      dropPending();
      m.remove();
      map.current = null;
    };
    // Intentional: build only once. What it draws arrives as the scene below.
    // oxlint-disable-next-line react/exhaustive-deps, react/exhaustive-effect-dependencies
  }, [intent, send]);

  // --- What the map is in --------------------------------------------------
  /**
   * The environment, handed to MapLibre as the difference to the one it is in
   * (`applyEnvironment`, components/map/apply-environment.ts).
   *
   * This was five effects – among them the corner the provenance stands in,
   * the base, the overlays and the colour scheme – each with its own "has
   * this been applied yet" ref, and a sixth `setTerrain` scattered over the
   * style's load, the pitch listener and the 3D switch. Nothing said which
   * of them ran first, and the two that write the base stack both did. One
   * value, applied in one place, has one order, and it is written down in
   * the applier.
   */
  useEffect(() => {
    const m = map.current;
    const root = container.current;
    const controls = provenance.current;
    const prev = appliedEnv.current;
    if (!m || !root || !controls || !prev || !ready) return;
    applyEnvironment({ controls, map: m, root }, mapEnv, prev);
    appliedEnv.current = mapEnv;
    // A new base or scheme brings the basemap's names back at full strength;
    // an open fan hushes them again (`quietBase`).
    if (applied.current?.fan) host.current?.quietBase(true);
  }, [mapEnv, ready]);

  // --- The camera ----------------------------------------------------------
  // Five prop changes, five events, and the machine decides what each one
  // costs (`camera`, lib/map-camera.ts). The order they stand in is the order
  // they run in within one commit, and it is load-bearing twice: the opening
  // camera is known before the map reports for duty, and a selection is
  // announced before the padding its panel claims – so that padding belongs to
  // the flight instead of easing in ahead of it.
  useEffect(() => {
    if (intent) send({ intent, type: "intent" });
  }, [intent, send]);

  // What the map draws of the home range is what it opens on, so this is
  // dispatched again until something has been framed: the lines and dots may
  // arrive after the style.
  useEffect(() => {
    if (ready) send({ bounds: scene.opening, type: "ready" });
  }, [ready, scene.opening, send]);

  // The selection is the trigger; the boxes are only looked up in it, and a
  // filtered list must not re-fly the camera – so they are read when the key
  // changes rather than followed.
  const announceSelection = useEffectEvent((key: string | null) => {
    send({
      key,
      target: selection
        ? flightFor(selection, {
            destinationBounds,
            passBounds: assets.passBounds,
            passes: rows.pass.map((r) => r.pass),
            tourBounds: assets.tourBounds,
            towns: rows.town.map((r) => r.town),
          })
        : null,
      type: "selection",
    });
  });
  useEffect(() => {
    if (ready) announceSelection(selKey);
  }, [selKey, ready]);

  // The inset itself, not its four numbers spelled out: `shellGeometry`
  // (lib/shell-geometry.ts) is a memoised call, so the value only changes when
  // one of the edges does – and `onInset` (lib/map-camera.ts) compares the
  // edges anyway before it moves anything.
  useEffect(() => {
    send({ inset, type: "inset" });
  }, [inset, send]);

  useEffect(() => {
    if (ready && requestedView)
      send({ type: "requestedView", view: requestedView });
  }, [requestedView, ready, send]);

  useEffect(() => {
    if (ready && requestedFit)
      send({ bounds: requestedFit, type: "requestedFit" });
  }, [requestedFit, ready, send]);

  // --- What the map shows --------------------------------------------------
  /**
   * The scene, handed to MapLibre as the difference to the one before it
   * (`applyScene`, components/map/apply-scene.ts).
   *
   * This was four effects and two hover states: one deciding what the ascents
   * show, one the tours, two writing the point sources, and beside them a
   * `hoverKey` owned by the map's pointer and a `painted` ref owned by the
   * `hovered` prop. Nothing reconciled the two, which is why a town hovered in
   * the list drew no reach hull and a pass filtered out under the pointer kept
   * its ascents highlighted. One value, applied in one place, cannot disagree
   * with itself.
   *
   * Feature state set before the static line files have arrived is applied to
   * the tiles as they load, so nothing here waits for a source.
   */
  useEffect(() => {
    if (!ready || !host.current) return;
    applyScene(host.current, applied.current, scene);
    applied.current = scene;
  }, [scene, ready]);

  // Click on the profile: close enough to count the hairpins.
  useEffect(() => {
    if (!ready || !profileZoom) return;
    issue([
      {
        cmd: "flyTo",
        duration: env.reduceMotion ? 0 : PROFILE_MS,
        target: {
          kind: "point",
          point: { ...profileZoom, minZoom: PROFILE_ZOOM },
        },
      },
    ]);
  }, [profileZoom, ready, issue, env.reduceMotion]);

  /** The terrain is the environment's; this only says which way the switch is. */
  const toggle3d = (pressed: boolean) => {
    setIs3d(pressed);
    // Coming back down straightens the map out as well: a tilted view is the
    // only reason to be turned away from north in the first place.
    issue([
      pressed
        ? { cmd: "easeTo", duration: 700, pitch: 60 }
        : { bearing: 0, cmd: "easeTo", duration: 600, pitch: 0 },
    ]);
  };

  const toggleOverlay = (id: string) =>
    setOverlays(
      overlays.includes(id)
        ? overlays.filter((o) => o !== id)
        : [...overlays, id],
    );

  /**
   * Fit the view to everything currently drawn. Pressed again while already
   * fitted (or when nothing is drawn) it returns to the whole-Alps overview.
   *
   * `cameraForBounds` is the one question only the map can answer – where a
   * box would put the camera at this size and padding; whether that is where
   * the camera already stands is `fitDone` (lib/map-camera.ts).
   */
  const fitToVisible = () => {
    const m = map.current;
    if (!m) return;
    const { bounds } = scene;
    const target = bounds
      ? m.cameraForBounds(bounds, { padding: FIT_PADDING })
      : undefined;
    const at = m.getCenter();
    const zoom = target?.zoom;
    const to =
      target && zoom !== undefined
        ? LngLat.convert(target.center as [number, number])
        : null;
    const already =
      to !== null &&
      zoom !== undefined &&
      fitDone(
        { lat: at.lat, lon: at.lng, zoom: m.getZoom() },
        { lat: to.lat, lon: to.lng, zoom },
      );
    issue([
      bounds && !already
        ? { bounds, cmd: "fitBounds", duration: FIT_MS, padding: FIT_PADDING }
        : {
            cmd: "flyTo",
            duration: FIT_MS,
            target: { kind: "view", view: DEFAULT_VIEW },
          },
    ]);
  };

  /**
   * Where am I, and what is near? The position is asked for on the press and
   * framed with the nearest drawn roads (`locateBounds`), through the camera
   * machine like the range chip's frame – so it outranks a flight still
   * scheduled and lands in the panels' padding.
   */
  const locateMe = () => {
    // One question at a time: a second press while the first is out is noise.
    if (located.status === "locating") return;
    locate((at) => {
      send({
        bounds: locateBounds(
          at,
          drawnPasses.current.map((r) => r.pass),
        ),
        type: "requestedFit",
      });
    });
  };
  const locating = {
    denied: { failed: t.map.locateDenied, icon: LocateOff },
    found: { failed: null, icon: LocateFixed },
    idle: { failed: null, icon: Locate },
    locating: { failed: null, icon: Locate },
    unavailable: { failed: t.map.locateUnavailable, icon: LocateOff },
  }[located.status];
  const LocateIcon = locating.icon;

  return (
    <div className="bg-muted relative size-full overflow-hidden">
      {/* Plain "absolute inset-0" loses against the unlayered maplibre-gl.css (`.maplibregl-map { position: relative }`). */}
      <div ref={container} className="size-full" />
      <FanOverlay
        map={map}
        ready={ready}
        fan={scene.fan}
        inset={inset}
        coarse={env.coarsePointer}
        hovered={hovered}
        onHover={onHover}
        onSelect={onSelect}
        onOver={setOverFan}
      />

      {/*
       * The map's own corner: which way is up, how it is framed, and what the
       * picture is drawn on. One group on one glass surface, opposite the
       * sidebar so the two never meet, and below the header bar, whose height
       * it is given as the inset's top edge. Everything a visitor presses is
       * here; the bottom-left corner carries only the things that are read.
       */}
      <div
        style={{ top: inset.top + 12 }}
        className="absolute right-3 z-10 transition-[top] duration-200 motion-reduce:transition-none"
      >
        <ButtonGroup orientation="vertical" className={MAP_CLUSTER}>
          {turned && (
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    size="icon-lg"
                    variant="outline"
                    className={cn(TOOL, MAP_TOOL)}
                    onClick={() => {
                      issue([{ bearing: 0, cmd: "easeTo", duration: 400 }]);
                    }}
                    aria-label={t.map.alignNorth}
                  />
                }
              >
                <Compass ref={aimNeedle} />
              </TooltipTrigger>
              <TooltipContent side="left">{t.map.alignNorth}</TooltipContent>
            </Tooltip>
          )}
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  size="icon-lg"
                  variant="outline"
                  className={cn(TOOL, MAP_TOOL)}
                  onClick={fitToVisible}
                  aria-label={t.map.fit}
                />
              }
            >
              <Scan />
            </TooltipTrigger>
            <TooltipContent side="left">{t.map.fitHint}</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  size="icon-lg"
                  variant="outline"
                  className={cn(TOOL, MAP_TOOL)}
                  onClick={locateMe}
                  data-agent-confirm={t.agent.locate}
                  aria-label={locating.failed ?? t.map.locate}
                  aria-busy={located.status === "locating"}
                />
              }
            >
              <LocateIcon
                className={cn(
                  located.status === "locating" &&
                    "animate-pulse motion-reduce:animate-none",
                  located.status === "found" && "text-area",
                )}
              />
            </TooltipTrigger>
            <TooltipContent side="left">
              {locating.failed ?? t.map.locateHint}
            </TooltipContent>
          </Tooltip>

          {/*
           * Everything that changes how the map looks rather than where it
           * looks, behind one "…": the base, the overlays and the tilt – and
           * the language the whole page speaks. They are answered once per
           * visit and then left alone, so they do not earn a button each on
           * a phone screen.
           */}
          <Popover>
            <Tooltip>
              <TooltipTrigger
                render={
                  <PopoverTrigger
                    render={
                      <Button
                        size="icon-lg"
                        variant="outline"
                        className={cn(TOOL, MAP_TOOL)}
                        aria-label={t.map.viewMenu}
                      />
                    }
                  />
                }
              >
                <MoreHorizontal />
              </TooltipTrigger>
              <TooltipContent side="left">{t.map.view}</TooltipContent>
            </Tooltip>
            <PopoverContent align="start" side="left" className="w-60 gap-3">
              <FieldSet className="gap-2">
                <FieldLegend variant="label">{t.map.base}</FieldLegend>
                <RadioGroup
                  value={mapEnv.base}
                  onValueChange={(v) => setBase(String(v))}
                  className="gap-1.5"
                >
                  {[vectorBase(t), ...baseLayers(t)].map((b) => (
                    <Field key={b.id} orientation="horizontal">
                      <RadioGroupItem value={b.id} id={`base-${b.id}`} />
                      <FieldLabel
                        htmlFor={`base-${b.id}`}
                        className="font-normal"
                      >
                        {b.name}
                      </FieldLabel>
                    </Field>
                  ))}
                </RadioGroup>
              </FieldSet>
              <FieldSet className="gap-2">
                <FieldLegend variant="label">{t.map.overlays}</FieldLegend>
                {[
                  { id: "hillshade", name: t.map.hillshade },
                  ...OVERLAYS.map((o) => ({
                    id: o.id,
                    name: overlayName(o.id, t),
                  })),
                ].map((o) => (
                  <Field key={o.id} orientation="horizontal">
                    <Switch
                      size="sm"
                      id={`ov-${o.id}`}
                      checked={overlays.includes(o.id)}
                      onCheckedChange={() => toggleOverlay(o.id)}
                    />
                    <FieldLabel htmlFor={`ov-${o.id}`} className="font-normal">
                      {o.name}
                    </FieldLabel>
                  </Field>
                ))}
              </FieldSet>
              <FieldSet className="gap-2">
                <FieldLegend variant="label">{t.map.terrain}</FieldLegend>
                <Field orientation="horizontal">
                  <Switch
                    size="sm"
                    id="terrain-3d"
                    checked={mapEnv.terrain}
                    onCheckedChange={toggle3d}
                  />
                  <FieldLabel htmlFor="terrain-3d" className="font-normal">
                    {t.map.threeD}
                  </FieldLabel>
                </Field>
              </FieldSet>
              <LanguageField hrefOf={langHref} />
            </PopoverContent>
          </Popover>
        </ButtonGroup>
        {/*
         * Why the button did nothing, said where a finger can read it: a
         * tooltip never opens on touch. It fades on its own; the button keeps
         * the crossed-out icon and the reason in its label.
         */}
        {locating.failed && (
          <p
            role="status"
            className={cn(
              MAP_CLUSTER,
              "text-muted-foreground animate-out fade-out fill-mode-forwards text-2xs pointer-events-none mt-2 max-w-44 px-2 py-1.5 delay-5000 duration-500",
            )}
          >
            {locating.failed}
          </p>
        )}
      </div>
    </div>
  );
};
