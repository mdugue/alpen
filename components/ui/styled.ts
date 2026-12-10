import type * as React from "react";

/**
 * A UI SDK part's props with `className` narrowed to a string: the parts also
 * take a function of their state there, which the wrappers' `cn` cannot merge.
 */
export type Styled<T extends React.ElementType> = Omit<
  React.ComponentProps<T>,
  "className"
> & { className?: string };
