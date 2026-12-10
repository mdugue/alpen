"use client";

import {
  DrawerContent as DrawerContentPrimitive,
  DrawerHandle as DrawerHandlePrimitive,
  Drawer as DrawerPrimitive,
  DrawerTitle as DrawerTitlePrimitive,
  DrawerTrigger,
} from "@ui-sdk/react/drawer";
import { cn } from "cn";
import type * as React from "react";

import type { Styled } from "@/components/ui/styled";

/**
 * `nested`: this drawer is opened by state inside another one's content and
 * should stack on it. UI SDK finds the drawer behind through the trigger's
 * place in the DOM, and a drawer opened by state has no trigger – so a hidden
 * one, rendered where this root stands, tells it.
 */
function Drawer({
  nested = false,
  children,
  ...props
}: React.ComponentProps<typeof DrawerPrimitive> & { nested?: boolean }) {
  return (
    <DrawerPrimitive {...props}>
      {nested && <DrawerTrigger aria-hidden className="hidden" tabIndex={-1} />}
      {children}
    </DrawerPrimitive>
  );
}

/**
 * A bottom sheet as a card: inset from the three edges by `--drawer-inset`,
 * rounded on all four corners. The drawer owns `translate`; the card owns the
 * rest. A sheet with drawers stacked on it steps back by `--drawer-stack`.
 */
function DrawerContent({
  className,
  ...props
}: Styled<typeof DrawerContentPrimitive>) {
  return (
    <DrawerContentPrimitive
      className={cn(
        "border-popover bg-popover text-popover-foreground dark:border-border m-0 mx-(--drawer-inset) mb-(--drawer-inset) flex max-h-none min-h-0 w-[calc(100%-2*var(--drawer-inset))] max-w-none flex-col rounded-xl border p-0 text-xs/relaxed shadow-xl outline-none [--drawer-inset:--spacing(2)]",
        "origin-top [scale:calc(1-var(--drawer-stack,0)*0.05)] data-dragging:select-none data-nested-open:brightness-95",
        className,
      )}
      {...props}
    />
  );
}

/** The grabber: a button that moves the sheet to its next snap point. */
function DrawerHandle({
  className,
  ...props
}: Styled<typeof DrawerHandlePrimitive>) {
  return (
    <DrawerHandlePrimitive
      className={cn(
        "after:bg-muted focus-visible:after:bg-ring flex h-5 w-full shrink-0 cursor-grab touch-none items-center justify-center outline-none after:block after:h-1 after:w-12 after:rounded-full active:cursor-grabbing",
        className,
      )}
      {...props}
    />
  );
}

function DrawerTitle({
  className,
  ...props
}: Styled<typeof DrawerTitlePrimitive>) {
  return (
    <DrawerTitlePrimitive
      className={cn(
        "font-heading text-foreground text-sm font-medium",
        className,
      )}
      {...props}
    />
  );
}

export { Drawer, DrawerContent, DrawerHandle, DrawerTitle };
