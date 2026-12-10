import { connection } from "next/server";

import { ClosureLine } from "@/components/panel/closure-line";
import { liveClosures } from "@/lib/closures";
import { alpenPaesseHref } from "@/lib/links";

/**
 * The canton's state of one Swiss pass today, streamed into the pass page's
 * slot like the forecast (`components/panel/weather.tsx`): `connection()`
 * first, because a closure baked into the prerender would say "jetzt" about
 * the day of the build. A failure renders nothing – the strip and the badge
 * still say what past years did, and that is all the panel ever said before.
 */
export const Closure = async ({ slug }: { slug: string }) => {
  await connection();
  const closure = await liveClosures()
    .then((all) => all[slug] ?? null)
    .catch(() => null);
  return closure ? (
    <ClosureLine closure={closure} href={alpenPaesseHref(slug)} />
  ) : null;
};
