"use client";

import {
  Collapsible as CollapsiblePrimitive,
  CollapsiblePanel,
  CollapsibleTrigger as CollapsibleTriggerPrimitive,
} from "@ui-sdk/react/collapsible";
import type * as React from "react";

const Collapsible = (
  props: React.ComponentProps<typeof CollapsiblePrimitive>,
) => <CollapsiblePrimitive {...props} />;

const CollapsibleTrigger = (
  props: React.ComponentProps<typeof CollapsibleTriggerPrimitive>,
) => <CollapsibleTriggerPrimitive {...props} />;

const CollapsibleContent = (
  props: React.ComponentProps<typeof CollapsiblePanel>,
) => <CollapsiblePanel {...props} />;

export { Collapsible, CollapsibleTrigger, CollapsibleContent };
