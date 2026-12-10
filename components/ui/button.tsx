"use client";

import { Button as ButtonPrimitive } from "@ui-sdk/react/button";
import type { VariantProps } from "class-variance-authority";
import { cn } from "cn";

import { buttonVariants } from "@/components/ui/button-variants";
import type { Styled } from "@/components/ui/styled";

function Button({
  className,
  variant = "default",
  size = "default",
  ...props
}: Styled<typeof ButtonPrimitive> & VariantProps<typeof buttonVariants>) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

/**
 * The part without the look, for a control that draws itself (a list row, a
 * fan label): still a UI SDK part, so the agent bridge lists and presses it.
 */
const BareButton = ButtonPrimitive;

export { BareButton, Button };
