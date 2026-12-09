"use client";

import { createContext, use, useSyncExternalStore } from "react";

import {
  Drawer,
  DrawerContent,
  DrawerHandle,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";
import { cn } from "@/lib/utils";

/**
 * What a drawer keeps free of the viewport edge, in pixels.
 *
 * The camera padding is arithmetic and cannot read a custom property, and the
 * sheet in front of the map is the largest thing that padding is made of – so
 * the number has to exist in JavaScript. It is *measured* off a mounted popup
 * rather than written down twice: the token is `--drawer-inset` in
 * `components/ui/drawer.tsx`, and a copy of it here would go quietly stale the
 * first time the card's spacing changed.
 *
 * What is measured is the sheet's own bottom margin, which is what
 * `--drawer-inset` is spent on and the one form of it the browser resolves to
 * pixels. It is read once, the first time a sheet is on screen, and the shell
 * is told through `useSheetInset`.
 *
 * The sheet used to be pinned flush to the three edges, which is the one shape
 * a drawer on a map should not have: full-bleed reads as a new page, and this
 * one is a card lying on a map that stays visible beside it. The inset (and
 * with it the rounded corners on all four sides) says that much before
 * anything in the sheet is read.
 */
let sheetInset = 0;
const watchers = new Set<() => void>();

const measureInset = (el: HTMLElement | null) => {
  const popup = el?.closest("[data-slot=drawer-content]");
  if (!popup || sheetInset) return;
  // A used value, so it is always "<n>px" – the one form of the token the
  // browser resolves for us.
  const px = Number(getComputedStyle(popup).marginBottom.replace(/px$/u, ""));
  if (!Number.isFinite(px) || px === 0) return;
  sheetInset = px;
  for (const notify of watchers) notify();
};

/** The measured inset; `0` until a sheet has been on screen once. */
export const useSheetInset = (): number =>
  useSyncExternalStore(
    (onChange) => {
      watchers.add(onChange);
      return () => {
        watchers.delete(onChange);
      };
    },
    () => sheetInset,
    () => 0,
  );

/** What the sheet a subtree is in knows about itself. */
export interface EnclosingSheet {
  /**
   * Whether the sheet has been pulled all the way up – `true` outside a
   * sheet, where nothing is in the way of a scroll.
   *
   * **The content does not scroll until the sheet is at its topmost snap
   * point.** That is the one rule that makes a sheet over a map draggable at
   * all, and it is what Apple Maps, Komoot and Strava all do. The drag and
   * the scroll are the same gesture, so something has to arbitrate. The
   * drawer's `expandOnScroll` moves the sheet first on a drag up, but only
   * from a scroll container it can see; one nested deeper, or a carousel
   * that scrolls sideways, still takes the gesture. On a detail sheet whose
   * top half is a photo that would leave the 20 px grabber as the only way
   * up.
   *
   * Locking the scroll removes the ambiguity rather than dividing the screen
   * up into regions that behave differently: below the top snap point there
   * is no scroll container at all, so the whole sheet is a drag handle, and
   * the gesture that enlarges it is the same one everywhere on it. Once it is
   * up, the content scrolls and a swipe down from its top edge puts it back.
   *
   * It is `overflow: hidden` rather than a handler, because the arbitration
   * happens in the browser's own gesture routing: what is not scrollable is
   * not offered the gesture in the first place.
   */
  expanded: boolean;
  /**
   * This sheet lies on another one, which comes back when it goes away. The
   * detail panel reads it for the one word on its leftmost control: rendered
   * inside the list drawer, leaving means going back to the list; over the
   * bare map it simply closes, and says that instead. Naming the wrong
   * destination is worse than naming none – and the panel now learns both
   * facts from the sheet it is in, rather than one from a context and one
   * from a prop threaded down through the explorer.
   */
  over: boolean;
}

/**
 * Two contexts rather than one carrying an object: a provider value that is
 * built in the render is a new object every frame, and a sheet re-renders on
 * every drag frame. Both facts are booleans, so they travel as booleans and
 * are put back together on the reading side.
 */
const Expanded = createContext(true);
const Over = createContext(false);

export const useSheet = (): EnclosingSheet => ({
  expanded: use(Expanded),
  over: use(Over),
});

interface Props {
  /** Names the sheet for screen readers. */
  label: string;
  /** What the tap target on the swipe handle says, collapsed and expanded ("Liste ausklappen"). */
  handle: { expand: string; collapse: string };
  /** Rendered inside another sheet, which it stacks on; see `EnclosingSheet`. */
  over?: boolean;
  /**
   * The snap point of the sheet stacked on this one, while there is one. The
   * sheet behind steps back to just above it – `--front-offset` is how far
   * its top edge has to travel for that – so it peeks above the one in front
   * whichever of the two is taller.
   */
  front?: number | null;
  open: boolean;
  /** A swipe down past the lowest snap point, or Escape: the sheet goes away. */
  onClose: () => void;
  /** Lowest first, at least two; a tap on the handle moves to the next one. */
  snapPoints: readonly [number, number, ...number[]];
  snap: number;
  onSnapChange: (snap: number) => void;
  children: React.ReactNode;
}

/**
 * The bottom sheet of the mobile layout. Non-modal – the map stays visible
 * above it and keeps its taps, which is why an outside press must not dismiss
 * it – with snap points, so the same sheet is half a screen or nearly the
 * whole one.
 *
 * There are two of them (`explorer.tsx`), the list and the detail, and neither
 * is mounted until it is asked for: the map is the page on a phone as much as
 * on a desktop, so nothing covers it at rest. A detail opened from the map has
 * bare map behind it and closes; one opened from a row is rendered *inside*
 * the list's drawer, so the drawer stacks the two – the list scales back and
 * peeks above the detail – and dismissing the front one uncovers a list that
 * never moved.
 */
export const MobileSheet = ({
  label,
  handle,
  over = false,
  front = null,
  open,
  onClose,
  snapPoints,
  snap,
  onSnapChange,
  children,
}: Props) => {
  const [collapsed, ...rest] = snapPoints;
  const top = rest.at(-1) ?? collapsed;
  const isCollapsed = snap === collapsed;

  return (
    <Drawer
      open={open}
      modal={false}
      closeOnOutsidePress={false}
      // The pointer driver is the one that keeps the sheet a card with a
      // margin under it; native scroll snapping would pin it to the edge.
      driver="pointer"
      snapPoints={[...snapPoints]}
      snapPoint={snap}
      onSnapPointChange={(next) => {
        if (typeof next === "number") onSnapChange(next);
      }}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      {/*
        A drawer stacks on the one its trigger stands in, and this one is
        opened by the state rather than a trigger. A trigger nobody sees,
        rendered inside the sheet behind, is how it learns where it stands.
      */}
      {over && <DrawerTrigger aria-hidden className="hidden" tabIndex={-1} />}
      <DrawerContent
        finalFocus="none"
        initialFocus="none"
        className={cn(
          // As tall as the topmost snap point allows: a snap point can never
          // be larger than the sheet, so this is what makes 0.92 reachable.
          "h-[calc(var(--sheet-top)*100dvh-var(--drawer-inset))]",
          // Behind a sheet stacked on it: up or down to just above that one.
          // Keyed to the attribute, not scaled by `--drawer-stack`: that
          // value settles well short of 1 for one sheet in front (≈ 0.6), so
          // the sheet behind would stop level with the front one's top.
          "[transition:transform_450ms_cubic-bezier(0.22,1,0.36,1)] data-nested-open:[transform:translateY(var(--front-offset,0px))]",
        )}
        style={
          {
            "--sheet-top": top,
            ...(front !== null && {
              "--front-offset": `calc(${snap - front} * 100dvh - 1rem)`,
            }),
          } as React.CSSProperties
        }
      >
        <DrawerTitle className="sr-only">{label}</DrawerTitle>
        {/* Tap target for everyone who does not swipe: collapsed ↔ expanded. */}
        <DrawerHandle
          aria-label={isCollapsed ? handle.expand : handle.collapse}
        />
        {/* Inside the sheet, which is what carries the inset the shell needs. */}
        <div
          ref={measureInset}
          className="flex min-h-0 flex-1 flex-col pb-[env(safe-area-inset-bottom,0px)]"
        >
          <Expanded value={snap >= top}>
            <Over value={over}>{children}</Over>
          </Expanded>
        </div>
      </DrawerContent>
    </Drawer>
  );
};
