/**
 * The tax engine's hand-computed cases, the CSS-oracle cases and the seeded
 * continuity fuzz now live in the main verification suite, as
 * scripts/verify/suites/tax.mjs. Nothing was dropped in the move.
 *
 * This file stays because the README and a year of notes point at it. It runs
 * that suite and nothing else.
 *
 * Run:  node scripts/verify-tax-engine.mjs   (or: npm run verify -- tax)
 */
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const r = spawnSync(process.execPath, [join(here, "verify.mjs"), "tax", "--verbose"], {
  stdio: "inherit",
});
process.exit(r.status ?? 1);
