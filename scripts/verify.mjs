/**
 * BuyRisk's physics suite: every engine on the site, checked against an answer
 * worked out somewhere other than the engine.
 *
 *   npm run verify              every suite
 *   npm run verify -- --list    the suite names
 *   npm run verify -- portfolio tax      only those suites
 *   npm run verify -- --verbose          print every check, not just failures
 *   npm run verify -- --json out.json    machine-readable report
 *
 * It exits non-zero on the first failing check, and CI runs it before the
 * build, so a wrong number cannot reach the site. If it fails, the math is
 * wrong regardless of how the page looks. When you add math, add its check.
 */
import { run, suites } from "./verify/harness.mjs";

import "./verify/suites/portfolio.mjs";
import "./verify/suites/bootstrap.mjs";
import "./verify/suites/returns.mjs";
import "./verify/suites/risk.mjs";
import "./verify/suites/money.mjs";
import "./verify/suites/debt.mjs";
import "./verify/suites/aftertax.mjs";
import "./verify/suites/socialsecurity.mjs";
import "./verify/suites/tax.mjs";
import "./verify/suites/data.mjs";
import "./verify/suites/copy.mjs";

const argv = process.argv.slice(2);

if (argv.includes("--list")) {
  for (const s of suites()) console.log(s.name);
  process.exit(0);
}

const jsonAt = argv.indexOf("--json");
// Everything that is not a flag, and not the path belonging to --json, names a
// suite. (Comparing against argv[jsonAt + 1] unguarded swallowed argv[0] when
// there was no --json at all, so a filter ran the whole suite instead.)
const jsonPath = jsonAt === -1 ? null : argv[jsonAt + 1];
const only = argv.filter((a, i) => !a.startsWith("-") && !(jsonAt !== -1 && i === jsonAt + 1));

const { failed } = await run({
  only: only.length ? only : null,
  verbose: argv.includes("--verbose") || argv.includes("-v"),
  json: jsonAt === -1 ? null : jsonPath ?? "verify-report.json",
});

process.exit(failed === 0 ? 0 : 1);
