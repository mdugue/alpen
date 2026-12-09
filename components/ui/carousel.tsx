"use client";

import {
  CarouselContent as CarouselContentPrimitive,
  CarouselItem as CarouselItemPrimitive,
  CarouselNext as CarouselNextPrimitive,
  CarouselPrevious as CarouselPreviousPrimitive,
  Carousel as CarouselPrimitive,
  CarouselViewport,
} from "@ui-sdk/react/carousel";
import { cn } from "cn";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import type * as React from "react";

import { Button } from "@/components/ui/button";

type Styled<T extends React.ElementType> = Omit<
  React.ComponentProps<T>,
  "className"
> & { className?: string };

function Carousel({ className, ...props }: Styled<typeof CarouselPrimitive>) {
  return <CarouselPrimitive className={cn("relative", className)} {...props} />;
}

/** The scrolling window and the row of slides in it, one part to the page. */
function CarouselContent({
  className,
  ...props
}: Styled<typeof CarouselContentPrimitive>) {
  return (
    <CarouselViewport className="[scrollbar-width:none]">
      <CarouselContentPrimitive className={cn("flex", className)} {...props} />
    </CarouselViewport>
  );
}

function CarouselItem({
  className,
  ...props
}: Styled<typeof CarouselItemPrimitive>) {
  return (
    <CarouselItemPrimitive
      className={cn("min-w-0 shrink-0 grow-0 basis-full", className)}
      {...props}
    />
  );
}

const STEP =
  "absolute inset-y-0 my-auto touch-manipulation rounded-full data-disabled:pointer-events-none data-disabled:opacity-50";

function CarouselPrevious({
  className,
  ...props
}: Styled<typeof CarouselPreviousPrimitive>) {
  return (
    <CarouselPreviousPrimitive
      render={
        <Button
          className={cn(STEP, "-left-12", className)}
          size="icon-sm"
          variant="outline"
        />
      }
      {...props}
    >
      <ChevronLeftIcon className="rtl:-scale-x-100" />
    </CarouselPreviousPrimitive>
  );
}

function CarouselNext({
  className,
  ...props
}: Styled<typeof CarouselNextPrimitive>) {
  return (
    <CarouselNextPrimitive
      render={
        <Button
          className={cn(STEP, "-right-12", className)}
          size="icon-sm"
          variant="outline"
        />
      }
      {...props}
    >
      <ChevronRightIcon className="rtl:-scale-x-100" />
    </CarouselNextPrimitive>
  );
}

export {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
};
