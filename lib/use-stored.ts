"use client";
import { useEffect, useSyncExternalStore } from "react";

import { tabOf, TABS } from "@/lib/app-state";
import type {
  AppState,
  EntityKind,
  ListTab,
  StoredState,
} from "@/lib/app-state";
import { BASEMAP_ID } from "@/lib/basemap";
import { isPeriod } from "@/lib/period";
import type { Period } from "@/lib/types";

/**
 * Web storage with an SSR-safe initial value. Every value is read through
 * `useSyncExternalStore`, so the first client render matches the server HTML
 * and no `setState` in an effect is needed.
 *
 * Two areas, because the two kinds of state have different lifetimes: what the
 * visitor decided about the app (favourites, period, which lists are open)
 * belongs in `localStorage` and outlives the tab; how they arranged one
 * sitting (which detail blocks they folded away) belongs in `sessionStorage`
 * and is forgotten with it.
 */
type StorageArea = "local" | "session";

interface Slot<T> {
  area: StorageArea;
  /** What the key is worth before anybody has stored anything under it. */
  value: T;
}
const slot = <T>(area: StorageArea, value: T): Slot<T> => ({ area, value });

type Favorites = Record<EntityKind, string[]>;
const NO_FAVORITES: Favorites = {
  destination: [],
  pass: [],
  tour: [],
  town: [],
};

/**
 * What this app calls its own in a shared origin. Spelled here and nowhere
 * else, which is what makes the table below the one place a storage key is
 * written down (docs/architecture.md, "Decisions are values").
 */
const PREFIX = "alpenpaesse:";

/**
 * Every slot there is, with its area and its default. `useStored` takes a name
 * of this table and nothing else, which is what keeps a default a module
 * constant: a caller that handed in a fresh array each render only worked
 * because of the cache below, and `useSyncExternalStore` needs a snapshot that
 * keeps its identity.
 */
const STORAGE = {
  /** Which basemap the map draws. */
  base: slot<string>("local", BASEMAP_ID),
  /** Which blocks of the detail panel are folded away, by `Section` id. */
  closedSections: slot<string[]>("session", []),
  favorites: slot<Favorites>("local", NO_FAVORITES),
  /** The tours kept off the map; stored as the hidden ones (`Shown`). */
  hiddenTours: slot<string[]>("local", []),
  /**
   * The last origin of the drive chip (`Filters.origin`), so the panel keeps
   * saying how far a place is from home after the chip is lifted, and on the
   * next visit. Written where a city chip is pressed (`CriterionEditor`),
   * never from the state: an origin a shared link carries is the sender's
   * home, not the visitor's – the reason `ownPeriod` exists for the period.
   */
  homeOrigin: slot<string>("local", ""),
  /** Which of the basemap's overlays are on. */
  overlays: slot<string[]>("local", ["hillshade"]),
  /**
   * The visitor's own last choice of half-month. It beats the server's
   * "today", and a shared link (hash `t`) beats both – opening someone else's
   * link never overwrites the preference, because only the period control
   * writes here (`ownPeriod` in `lib/app-state.ts`).
   */
  period: slot<Period | null>("local", null),
  /**
   * How many history entries the address-bar adapter pushed that are still
   * ahead of the page it opened on (`useHashAdapter`), so closing the panel
   * pops one of them rather than pushing a third – and still does after a
   * reload, which is what makes it a session slot rather than a ref.
   */
  pushed: slot<number>("session", 0),
  /** The destinations' switch: their outlines and the towns under them. */
  showDestinations: slot<boolean>("local", true),
  showPasses: slot<boolean>("local", true),
  /** Whether the desktop sidebar is unfolded. */
  sidebar: slot<boolean>("local", true),
  /**
   * Which of the three lists is on screen. A preference like the sidebar's
   * own fold, so coming back lands where the last visit left off; the first
   * visit lands on the roads (`TABS`).
   */
  tab: slot<ListTab>("local", TABS[0]!),
};

type StorageKey = keyof typeof STORAGE;
type Value<K extends StorageKey> = (typeof STORAGE)[K]["value"];

const listeners = new Set<() => void>();
/** One cached snapshot per key, so a re-read hands back the same reference. */
const cache = new Map<StorageKey, { raw: string | null; value: unknown }>();

const storage = (where: StorageArea) =>
  where === "local" ? localStorage : sessionStorage;

const subscribe = (onChange: () => void) => {
  listeners.add(onChange);
  window.addEventListener("storage", onChange);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onChange);
  };
};

const readStored = <K extends StorageKey>(key: K): Value<K> => {
  const { area, value: initial } = STORAGE[key];
  let raw: string | null = null;
  try {
    raw = storage(area).getItem(PREFIX + key);
  } catch {
    // Blocked storage: still hand back one stable reference per key.
    const blocked = cache.get(key);
    if (blocked) return blocked.value as Value<K>;
    cache.set(key, { raw: null, value: initial });
    return initial;
  }
  const hit = cache.get(key);
  // Keep referentially stable, otherwise useSyncExternalStore renders endlessly.
  if (hit && hit.raw === raw) return hit.value as Value<K>;
  let value: unknown = initial;
  if (raw !== null) {
    try {
      value = JSON.parse(raw);
    } catch {
      value = initial;
    }
  }
  cache.set(key, { raw, value });
  return value as Value<K>;
};

/**
 * Writes one key and tells every reader of it. A value that is already stored
 * under the key is not written again: the adapter below offers every persisted
 * slice on every commit, and a write would wake every `useStored` in the tree
 * for nothing. A blocked storage keeps the value for the tab.
 */
const writeStored = <K extends StorageKey>(key: K, value: Value<K>) => {
  const raw = JSON.stringify(value);
  if (cache.get(key)?.raw === raw) return;
  try {
    storage(STORAGE[key].area).setItem(PREFIX + key, raw);
  } catch {
    /* Private mode or similar – then simply without persistence */
  }
  cache.set(key, { raw, value });
  for (const l of listeners) l();
};

export const useStored = <K extends StorageKey>(key: K) => {
  const value = useSyncExternalStore<Value<K>>(
    subscribe,
    () => readStored(key),
    () => STORAGE[key].value,
  );
  const setValue = (update: Value<K> | ((prev: Value<K>) => Value<K>)) => {
    writeStored(
      key,
      typeof update === "function" ? update(readStored(key)) : update,
    );
  };
  return [value, setValue] as const;
};

/**
 * A kind this build added is missing from what an earlier visit stored, so
 * every read goes through this: a stored object is not trusted to carry every
 * key.
 */
const favoritesOf = (f: Favorites, kind: EntityKind) => f[kind] ?? [];

export const useFavorites = () => {
  const [favorites, setFavorites] = useStored("favorites");
  const isFavorite = (kind: EntityKind, slug: string) =>
    favoritesOf(favorites, kind).includes(slug);
  const toggle = (kind: EntityKind, slug: string) =>
    setFavorites((f) => ({
      ...f,
      [kind]: favoritesOf(f, kind).includes(slug)
        ? favoritesOf(f, kind).filter((s) => s !== slug)
        : [...favoritesOf(f, kind), slug],
    }));
  // Only the two the explorer asks for: a `favorites` array, a `count` and a
  // `clear` were all handed back too, and no caller ever took one.
  return { isFavorite, toggle };
};

/** A stored tab; the towns' own tab of earlier builds is the areas' now (`tabOf`). */
const storedTab = (v: unknown): ListTab =>
  v === "town"
    ? tabOf(v)
    : TABS.includes(v as ListTab)
      ? (v as ListTab)
      : TABS[0]!;

/**
 * The persisted slices the reducer owns, read outside React for the `load`
 * action (`lib/hash-adapter.ts`). What is in storage is not trusted further
 * than its shape: a slug that no longer exists is dropped by `reconcileShown`,
 * a tab name this build does not know falls back to the first list – a kind
 * that lost its own tab, the towns, to the tab it is listed in now – and a
 * half-month that is not one of the 24 is no preference at all.
 */
export const readStoredState = (): StoredState => {
  const tab: unknown = readStored("tab");
  const hidden: unknown = readStored("hiddenTours");
  const period: unknown = readStored("period");
  const passes: unknown = readStored("showPasses");
  const destinations: unknown = readStored("showDestinations");
  return {
    period: isPeriod(period) ? period : null,
    shown: {
      // Anything but an explicit `false` is on: a switch is never off by accident.
      destinations: destinations !== false,
      // The stored array itself when it is one, so a load that changes nothing
      // hands the reducer the reference it already holds.
      hiddenTours:
        Array.isArray(hidden) && hidden.every((s) => typeof s === "string")
          ? hidden
          : STORAGE.hiddenTours.value,
      passes: passes !== false,
    },
    tab: storedTab(tab),
  };
};

/**
 * One persisted slice of the state: which key it is written under and what
 * the state says about it. `undefined` means "nothing to say yet", which is
 * what keeps a shared link's half-month out of the preference.
 */
const slice =
  <K extends StorageKey>(
    key: K,
    from: (state: AppState) => Value<K> | undefined,
  ) =>
  (state: AppState) => {
    const value = from(state);
    if (value !== undefined) writeStored(key, value);
  };

/**
 * Everything the reducer owns that outlives the tab, one row per key, under
 * the keys `readStoredState` reads back. Adding a persisted slice is a row
 * here and a row in `STORAGE`.
 */
const PERSISTED = [
  slice("showPasses", (s) => s.shown.passes),
  slice("showDestinations", (s) => s.shown.destinations),
  slice("hiddenTours", (s) => s.shown.hiddenTours),
  slice("tab", (s) => s.tab),
  // `ownPeriod` rather than `filters.period`: a half-month applied from a
  // shared link is not the visitor's choice and must not become it.
  slice("period", (s) => s.ownPeriod ?? undefined),
];

/**
 * One commit offered to every row of `PERSISTED`, and `writeStored` keeps the
 * ones that did not change. Nothing is written before `load` has run – the
 * first commit holds the defaults, and writing those would overwrite what the
 * last visit left behind before it has been read.
 *
 * Beside the hook rather than inside it so the write path can be driven from
 * a reducer state alone (`lib/use-stored.test.ts`); what the hook adds is the
 * "after every commit".
 */
export const writePersisted = (state: AppState) => {
  if (!state.loaded) return;
  for (const write of PERSISTED) write(state);
};

/** The storage adapter: the state as it is committed, written through. */
export const useStorageAdapter = (state: AppState) => {
  useEffect(() => {
    writePersisted(state);
  }, [state]);
};
