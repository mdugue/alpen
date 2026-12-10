"use client";

import { cn } from "cn";
import * as React from "react";

const Label = ({ className, ...props }: React.ComponentProps<"label">) => (
  // A wrapper: the control is associated where it is used (`htmlFor` or a
  // child), which the rule cannot see from here.
  // oxlint-disable-next-line jsx-a11y/label-has-associated-control
  <label
    data-slot="label"
    className={cn(
      "flex items-center gap-2 text-xs/relaxed leading-none font-medium select-none group-data-[disabled=true]:pointer-events-none group-data-[disabled=true]:opacity-50 peer-disabled:cursor-not-allowed peer-disabled:opacity-50",
      className,
    )}
    {...props}
  />
);

export { Label };
