"use client";
import { ExternalLink } from "lucide-react";

import { useT } from "@/components/i18n";
import type { LiveClosure } from "@/lib/closure-cards";
import { localeOf } from "@/lib/i18n";
import type { Lang } from "@/lib/i18n";
import { fill } from "@/lib/i18n/fill";
import { cn } from "@/lib/utils";

/**
 * "18.11., 10:09" – when the canton set the state, in the canton's own clock.
 * The site writes Swiss local time without a zone, so the value is read as
 * if it were UTC and formatted in UTC: the wall-clock time survives whatever
 * zone the visitor is in.
 */
const WHEN_OPTIONS: Intl.DateTimeFormatOptions = {
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  month: "numeric",
  timeZone: "UTC",
};
const WHEN_FORMAT: Record<Lang, Intl.DateTimeFormat> = {
  de: new Intl.DateTimeFormat(localeOf("de"), WHEN_OPTIONS),
  en: new Intl.DateTimeFormat(localeOf("en"), WHEN_OPTIONS),
};

/**
 * The live line over the forecast: open or closed now, the canton's own
 * words, since when, and where it comes from. It says nothing about the
 * half-month the strip is set to – the strip is the record of past years,
 * this is today.
 */
export const ClosureLine = ({
  closure,
  href,
}: {
  closure: LiveClosure;
  href: string;
}) => {
  const { t, lang } = useT();
  const say = t.panel.closure;
  return (
    <p className="mb-3 flex flex-wrap items-baseline gap-x-1.5 text-xs leading-relaxed">
      <span
        aria-hidden
        className={cn(
          "size-2 shrink-0 translate-y-px self-center rounded-full",
          closure.open ? "bg-status-open" : "bg-status-closed",
        )}
      />
      <span className="font-medium">
        {closure.open ? say.open : say.closed}
      </span>
      <span>{fill(say.quote, { label: closure.label })}</span>
      {closure.since && (
        <span className="text-muted-foreground">
          {fill(say.since, {
            when: WHEN_FORMAT[lang].format(new Date(`${closure.since}Z`)),
          })}
        </span>
      )}
      <a
        className="text-muted-foreground inline-flex items-center gap-0.5 underline-offset-2 hover:underline"
        href={href}
        rel="noreferrer"
        target="_blank"
        title={say.sourceLabel}
      >
        {say.source}
        <ExternalLink aria-hidden className="size-3" />
      </a>
    </p>
  );
};
