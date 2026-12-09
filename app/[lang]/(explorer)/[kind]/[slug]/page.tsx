import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { Closure } from "@/components/panel/closure";
import { Weather } from "@/components/panel/weather";
import { WeatherSkeleton } from "@/components/panel/weather-forecast";
import { WeatherSlot } from "@/components/panel/weather-slot";
import { entityAt, prerenderParams } from "@/lib/data";
import { langOf } from "@/lib/i18n";
import { getDictionary } from "@/lib/i18n/server";
import { alternatesOf, hrefFor } from "@/lib/routes";
import { entityDescription, entityTitle, openGraphOf } from "@/lib/share-text";
import { passPlaces, townPlaces } from "@/lib/weather-places";

/**
 * One route per entity (plan 02), prerendered for every entity in German and
 * for a sample in English, which renders the rest on first request
 * (`prerenderParams`): `/pass/x`, `/tour/x`, `/ort/x`,
 * `/ziel/x`. The explorer around it is the layout's; what this page adds is
 * the entity's own title, description and share image – so a shared link
 * unfurls to the pass rather than to the site – and, for a pass or a town,
 * the forecast streamed into the panel's weather block.
 *
 * The slug list is the data, so an unknown path is a 404 – `notFound()` below,
 * because Cache Components allow no `dynamicParams = false`. It streams with
 * a 200 like every route here, so its metadata says `noindex` itself, and the
 * panel says "not found" rather than opening empty (`DetailPanel`).
 */
export const generateStaticParams = ({
  params,
}: {
  params: { lang: string };
}) => prerenderParams(langOf(params.lang));

type Props = PageProps<"/[lang]/[kind]/[slug]">;

/** The entity a path names, in the page's language, or nothing – which the page turns into a 404. */
const entityOf = async (params: Props["params"]) => {
  const [{ kind, slug }, w] = await Promise.all([params, getDictionary()]);
  const found = entityAt(kind, slug, w.lang);
  return found && { ...found, w };
};

export const generateMetadata = async ({
  params,
}: Props): Promise<Metadata> => {
  const found = await entityOf(params);
  // A path that names nothing is streamed with a 200 like every route here
  // (the page's `notFound()` comes after the shell), so it says `noindex`
  // itself rather than inheriting the start page's `index`.
  if (!found) return { robots: { follow: false, index: false } };
  const { entity, selection, w } = found;
  const { lang } = w;
  const title = entityTitle(entity, w);
  const description = entityDescription(entity, w);
  return {
    alternates: alternatesOf(lang, (l) => hrefFor(selection, l)),
    description,
    openGraph: openGraphOf(lang, {
      description,
      title,
      url: hrefFor(selection, lang),
    }),
    // The site name is appended by the title template in app/[lang]/layout.tsx.
    title,
  };
};

const EntityPage = async ({ params }: Props) => {
  const found = await entityOf(params);
  if (!found) notFound();
  const { entity, selection } = found;
  // A pass is forecast at its top and at the start of each ascent, a town
  // where it is; a loop and an area are made of those and have no weather of
  // their own.
  const places =
    entity.kind === "pass"
      ? passPlaces(entity.pass)
      : entity.kind === "town"
        ? townPlaces(entity.town)
        : null;
  if (!places) return null;
  return (
    <WeatherSlot selection={selection}>
      {entity.kind === "pass" && entity.pass.alpenPaesse && (
        // Its own boundary, without a fallback: the line is short, and the
        // forecast's skeleton below already says something is on its way.
        <Suspense>
          <Closure slug={entity.pass.alpenPaesse} />
        </Suspense>
      )}
      <Suspense fallback={<WeatherSkeleton />}>
        <Weather places={places} />
      </Suspense>
    </WeatherSlot>
  );
};

export default EntityPage;
