/**
 * The SSA's published benefit examples now live in the main verification suite,
 * as scripts/verify/suites/socialsecurity.mjs, alongside the claim-age factors,
 * the FRA table and the AIME indexing checks that grew up around them.
 *
 * This file stays because the README and a year of notes point at it. It runs
 * that suite and nothing else.
 *
 * Run:  node scripts/verify-ssa-pia.mjs   (or: npm run verify -- social-security)
 */
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const r = spawnSync(process.execPath, [join(here, "verify.mjs"), "social-security", "--verbose"], {
  stdio: "inherit",
});
process.exit(r.status ?? 1);
