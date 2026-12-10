import { defineConfig } from "oxfmt";
import ultracite from "ultracite/oxfmt";

/** Deviations from the ultracite preset, each with its reason. */
export default defineConfig({
  ...ultracite,
  ignorePatterns: [
    ...(ultracite.ignorePatterns ?? []),
    // Skills vendored from other repos and pinned by hash in
    // `skills-lock.json`; reformatting them invalidates the lockfile and is
    // lost on the next update anyway.
    ".agents/skills/code-review",
    ".agents/skills/codebase-design",
    ".agents/skills/improve",
    ".agents/skills/improve-codebase-architecture",
    ".agents/skills/next-cache-components-optimizer",
    ".agents/skills/next-dev-loop",
    ".agents/skills/next-partial-prefetching-adoption",
    ".agents/skills/ui-sdk",
    ".agents/skills/vercel-*",
    ".agents/skills/web-design-guidelines",
    // Local, git-ignored personal settings; never worth reformatting.
    ".claude/settings.local.json",
    // Curated content, reviewed with `bun run data:check`; the formatter must
    // not silently reindent it.
    "data",
    // Recorded host answers, written one per line by the transport's record
    // mode (`RECORD_FIXTURES=1`); reformatting them is churn the next
    // recording undoes. The scenario beside them is source and is formatted.
    "scripts/fixtures/**/*.json",
    // A frozen design prototype kept for reference, not living source.
    "docs/prototype.html",
  ],
  // AGENTS.md and docs/ are hard-wrapped by hand so prose diffs stay readable
  // line by line; ultracite's "never" collapses every paragraph into one line.
  proseWrap: "preserve",
  // package.json is grouped by hand (identity, engines, scripts, dependencies)
  // so the file reads top-down; alphabetising it only produces review churn.
  sortPackageJson: false,
  // The code already had trailing commas in multi-line parameter lists, and
  // they keep a future diff to the line that actually changed.
  trailingComma: "all",
});
