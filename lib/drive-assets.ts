import { canonicalJson, derivedDir } from "./derived-file";
import type { DriveTimes } from "./types";

/**
 * The drive times as one static file per origin (plan 36): what the visitor
 * chose as home is asked for when it is chosen, never part of the page –
 * forty rows of ~950 times would ride along on every prerendered route for
 * a chip most visits never press. The same rule as the detail files
 * (`lib/detail-assets.ts`): content-hashed, immutable, a year in the cache.
 *
 * Never imported by client code (`node:crypto` behind `derivedDir`);
 * relative imports, because `next.config.ts` loads it outside the bundler.
 */
export const DRIVE_FILES = derivedDir({
  dir: "drive",
  ext: "json",
  param: "origin",
  stem: "[a-z0-9-]+",
});

export interface DriveFile {
  name: string;
  body: string;
}

/** One file per origin, and the URL of each by origin slug. */
export const driveAssets = (
  drive: DriveTimes,
): { files: DriveFile[]; urls: Record<string, string> } => {
  const files: DriveFile[] = [];
  const urls: Record<string, string> = {};
  for (const [origin, row] of Object.entries(drive)) {
    const body = canonicalJson(row);
    const name = DRIVE_FILES.name(origin, body);
    files.push({ body, name });
    urls[origin] = DRIVE_FILES.url(name);
  }
  return { files, urls };
};
