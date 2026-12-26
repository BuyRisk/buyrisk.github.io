/**
 * Numbers written into prose.
 *
 * A figure typed into a sentence is the most perishable thing on the site. The
 * charts regenerate; the paragraph beside them does not. "Prices rose about
 * 4.3% a year since 1987" is right until the next reduce run, and then it is
 * quietly wrong, with nothing to catch it: the page still builds, the chart
 * still draws, and only a reader comparing the two would notice.
 *
 * So every hard-coded figure in copy that a dataset also knows gets pinned
 * here. A pin fails loudly when the data moves and the sentence does not. It
 * fails equally loudly when the sentence is reworded so the pin no longer
 * matches, which is the point: the next person is told where to look.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { suite } from "../harness.mjs";
import { data, lib, ROOT } from "../load.mjs";

const read = (rel) => readFileSync(join(ROOT, rel), "utf8");

suite("copy", async (t) => {
  /**
   * Pull one number out of a file with a regex, and say so clearly when the
   * sentence it lived in is gone.
   */
  const figure = (rel, re) => {
    const text = read(rel);
    const m = text.match(re);
    if (!m) return { ok: false, why: `the sentence this pin watches is gone from ${rel}` };
    return { ok: true, value: Number(String(m[1]).replace(/,/g, "")) };
  };
  /** Pin a prose figure to a number computed from the data. */
  const pin = (name, rel, re, want, tol) => {
    const got = figure(rel, re);
    if (!got.ok) return t.ok(name, false, got.why);
    return t.near(name, got.value, want, tol);
  };

  // -------------------------------------------------------------------------
  t.group("the fees page quotes the fee series");

  const { fees } = await data("fees");
  const active = fees.series.find((s) => s.id === "active-equity").points;
  const index = fees.series.find((s) => s.id === "index-equity").points;
  const at = (pts, year) => pts.find((p) => p.year === year)?.ratio;

  const feesPage = "src/pages/tools/fees.astro";
  const quotedStart = figure(feesPage, /charged ([\d.]+)% in (\d{4})/);
  const quotedStartYear = figure(feesPage, /charged [\d.]+% in (\d{4})/);
  t.ok("the page names a start year the series covers", quotedStartYear.ok && at(active, quotedStartYear.value) != null,
    `${quotedStartYear.value}`);
  pin("“charged X% in <year>” is that year's active-equity ratio", feesPage,
    /charged ([\d.]+)% in \d{4}/, at(active, quotedStartYear.value), 0.005);
  const quotedEndYear = figure(feesPage, /and [\d.]+% in (\d{4})/);
  t.eq("the end year quoted is the latest year on file", quotedEndYear.value, active.at(-1).year);
  pin("“and Y% in <year>” is the latest active-equity ratio", feesPage,
    /and ([\d.]+)% in \d{4}/, fees.latest.activeEquity, 0.005);
  pin("“index equity funds charge about Z%” is the latest index ratio", feesPage,
    /index\s+equity funds charge about ([\d.]+)%/, index.at(-1).ratio, 0.005);
  t.ok("…and the quoted start is well above the quoted end (fees fell)", quotedStart.value > fees.latest.activeEquity);

  // -------------------------------------------------------------------------
  t.group("the rent-vs-buy page quotes the housing series");

  const { housing } = await data("housing");
  const rvb = "src/pages/personal-finance/rent-vs-buy.astro";
  pin("“prices rose about X% a year” is the home-price CAGR", rvb,
    /prices rose\s+about ([\d.]+)% a year/, housing.homePrices.cagr * 100, 0.06);
  pin("“since <year>” is the series start", rvb,
    /a year since (\d{4})/, housing.homePrices.startYear, 0);
  pin("“they fell X%” is the worst national drawdown", rvb,
    /they fell (\d+)% from/, Math.abs(housing.homePrices.worstDrawdown.pct) * 100, 0.6);
  pin("…from the peak year", rvb, /% from (\d{4})–\d{4}/, housing.homePrices.worstDrawdown.peakYear, 0);
  pin("…to the trough year", rvb, /% from \d{4}–(\d{4})/, housing.homePrices.worstDrawdown.troughYear, 0);

  // -------------------------------------------------------------------------
  t.group("the Social Security page quotes the statutory factors");

  const SS = await lib("socialSecurity");
  const ssPage = "src/pages/info/social-security.astro";
  const claimTable = [...read(ssPage).matchAll(/\{ age: (\d+), pct: ([\d.]+)/g)].map((m) => ({
    age: Number(m[1]),
    pct: Number(m[2]),
  }));
  t.eq("the claim table runs 62 to 70", claimTable.length, 9);
  t.every(
    "every row is the statutory benefit factor for an FRA of 67",
    claimTable,
    (row) => Math.abs(row.pct - SS.benefitFactor(row.age * 12, 67 * 12) * 100) < 0.06
  );
  pin("the page's headline “70% of full at 62”", ssPage,
    /from (\d+)% of full at 62/, SS.benefitFactor(62 * 12, 67 * 12) * 100, 0.05);
  pin("…and “124% at 70”", ssPage,
    /of full at 62 to (\d+)% at 70/, SS.benefitFactor(70 * 12, 67 * 12) * 100, 0.05);
  // The delayed credit is 8% a year; the lede says so in words.
  pin("“by about N% a year” is the delayed-retirement credit", ssPage,
    /<strong>(\d+)% a year<\/strong>/,
    (SS.benefitFactor(68 * 12, 67 * 12) - SS.benefitFactor(67 * 12, 67 * 12)) * 100, 0.05);
  pin("“full retirement age is N” matches the table's FRA row", ssPage,
    /full retirement age is <strong>(\d+)<\/strong>/, claimTable.find((r) => r.pct === 100).age, 0);

  // -------------------------------------------------------------------------
  t.group("the retirement page's 25× rule");

  const retPage = "src/pages/tools/retirement.astro";
  const mult = figure(retPage, /about (\d+)× at a? ?([\d.]+)% withdrawal rate/);
  const rate = figure(retPage, /about \d+× at a? ?([\d.]+)% withdrawal rate/);
  t.ok("the page states a multiple and a rate together", mult.ok && rate.ok);
  t.near("the multiple is one divided by the rate", mult.value, 100 / rate.value, 0.01);
  pin("…and the body repeats the same multiple", retPage,
    /nest egg you need \(about (\d+)× at [\d.]+%\)/, 100 / rate.value, 0.01);

  // -------------------------------------------------------------------------
  t.group("the compounding post's table");

  const post = "src/content/blog/the-magic-of-compounding.md";
  const md = read(post);
  const principal = Number(md.match(/invest \$([\d,]+) at/)[1].replace(/,/g, ""));
  const r = Number(md.match(/invest \$[\d,]+ at ([\d.]+)% per year/)[1]) / 100;
  t.eq("the worked example starts from $10,000", principal, 10_000);
  const rows = [...md.matchAll(/^\|\s*(\d+)\s*\|\s*\$([\d,]+)\s*\|/gm)].map((m) => ({
    year: Number(m[1]),
    balance: Number(m[2].replace(/,/g, "")),
  }));
  t.ok("the table has rows to check", rows.length >= 5, `${rows.length} rows`);
  t.every(
    "every balance is the principal compounded at the stated rate",
    rows,
    (row) => Math.abs(row.balance - principal * Math.pow(1 + r, row.year)) < 1
  );
  // The paragraph under the table makes two claims about the table.
  const bal = (y) => rows.find((row) => row.year === y).balance;
  const firstDecade = bal(10) - principal;
  const thirdDecade = bal(30) - bal(20);
  pin("“the first decade adds under $N”", post,
    /first\* decade adds under \$([\d,]+)/, principal, 0);
  t.ok("…and it really does add less than that", firstDecade < principal, `$${Math.round(firstDecade)}`);
  const claimed = Number(md.match(/third\* decade adds more than\s*\$([\d,]+)/)[1].replace(/,/g, ""));
  t.ok(
    "“the third decade adds more than $N” is true and not slack",
    thirdDecade > claimed && thirdDecade < claimed + 2000,
    `claimed $${claimed}, actual $${Math.round(thirdDecade)}`
  );
  // The rule of 72 bullets.
  for (const m of md.matchAll(/At (\d+)%, (?:money doubles in )?about \*\*(\d+) years?\*\*/g)) {
    const pct = Number(m[1]);
    const years = Number(m[2]);
    t.eq(`rule of 72 at ${pct}%: 72 ÷ ${pct}`, years, Math.round(72 / pct));
    t.ok(
      `…and ${years} years really does about double money at ${pct}%`,
      Math.abs(Math.pow(1 + pct / 100, years) - 2) < 0.06,
      `${Math.pow(1 + pct / 100, years).toFixed(3)}×`
    );
  }

  // -------------------------------------------------------------------------
  t.group("the arcade's history is the history on file");

  const { historicalReturns } = await data("historical-returns");
  const yr = (y) => historicalReturns.series.find((s) => s.year === y);
  const hg = "src/components/arcade/HindsightGame.tsx";
  pin("“US stocks fell ~37% in 2008”", hg,
    /US stocks fell ~(\d+)% in 2008/, Math.abs(yr(2008).stocks) * 100, 0.6);
  pin("“10-year Treasuries lost about 18% in 2022”", hg,
    /Treasuries lost about (\d+)% in 2022/, Math.abs(yr(2022).tbonds) * 100, 1.5);
  t.ok("…and 2022 really was their worst year in the modern record",
    historicalReturns.series.filter((s) => s.year >= 1950).every((s) => s.year === 2022 || s.tbonds > yr(2022).tbonds));
  const { bondYields } = await data("bond-yields");
  const gs10 = (y) => bondYields.gs10History.find((p) => p.year === y)?.yield;
  pin("“Ten-year Treasuries … yield just 1.6%” in January 2022", hg,
    /Ten-year Treasuries[^.]*yield just ([\d.]+)%/, gs10(2021), 0.3);
  const vig = "src/components/arcade/vignettes.tsx";
  pin("the 2008 vignette's “the portfolio lost 35%”", vig,
    /That year the portfolio lost (\d+)%/, Math.abs(yr(2008).stocks) * 100 * 0.95, 3);

  // -------------------------------------------------------------------------
  t.group("the burn-rate lab's worst cohort");

  const burn = "src/components/BurnRateLab.tsx";
  const cohort = figure(burn, /useState\((\d{4})\); \/\/ the classic worst 4%-rule cohort/);
  t.ok("the lab names a default retirement year", cohort.ok);
  // Run the 4% rule from every start year with a 30-year run of real returns,
  // 60/40, and check the named cohort is among the worst handful.
  const series = historicalReturns.series;
  const realStock = (s) => (1 + s.stocks) / (1 + s.inflation) - 1;
  const realBond = (s) => (1 + s.tbonds) / (1 + s.inflation) - 1;
  const terminal = (startYear) => {
    const start = series.findIndex((s) => s.year === startYear);
    if (start < 0 || start + 30 > series.length) return null;
    let bal = 1;
    for (let k = 0; k < 30; k++) {
      bal -= 0.04;
      if (bal <= 0) return 0;
      const s = series[start + k];
      bal *= 1 + 0.6 * realStock(s) + 0.4 * realBond(s);
    }
    return bal;
  };
  const outcomes = series
    .map((s) => ({ year: s.year, end: terminal(s.year) }))
    .filter((o) => o.end !== null)
    .sort((a, b) => a.end - b.end);
  const rank = outcomes.findIndex((o) => o.year === cohort.value);
  t.ok(
    `${cohort.value} really is one of the worst 30-year starts for a 4% withdrawal`,
    rank >= 0 && rank < 5,
    `rank ${rank + 1} of ${outcomes.length}; worst is ${outcomes[0].year}`
  );
  t.ok("…and the lab's default is a stress case, not a typical one", outcomes[rank].end < 1);

  // -------------------------------------------------------------------------
  t.group("the superstock lab's comments match CRSP");

  const { crspSuperstock } = await data("crsp-superstock");
  const sl = "src/components/SuperstockLab.tsx";
  pin("the “~2.7% superstock tail” comment", sl,
    /the ~([\d.]+)% "superstock" tail/,
    (crspSuperstock.histogram.overflow / crspSuperstock.nStocks) * 100, 1.5);
  const dots = "src/components/SuperstockDots.tsx";
  pin("“the ≥200× superstocks” legend", dots,
    /the ≥(\d+)× superstocks/, crspSuperstock.histogram?.superstockThreshold ?? 200, 0);

  // -------------------------------------------------------------------------
  t.group("the hero chart's axes still fit the assets it plots");

  const { assetStats } = await data("asset-stats");
  const hero = "src/components/HeroRiskReturn.tsx";
  const heroText = read(hero);
  const xMax = Number(heroText.match(/xMax = ([\d.]+)/)[1]);
  const yMax = Number(heroText.match(/yMax = ([\d.]+)/)[1]);
  const maxSigma = Math.max(...assetStats.ids.map((id) => assetStats.assets[id].sigma));
  const maxMu = Math.max(...assetStats.ids.map((id) => assetStats.assets[id].mu));
  // An axis that no longer reaches the widest asset draws it off the canvas,
  // silently — exactly the failure the comment beside these constants warns of.
  t.ok("the volatility axis still reaches the most volatile asset", xMax >= maxSigma,
    `xMax ${xMax} vs σ ${maxSigma.toFixed(3)}`);
  t.ok("the return axis still reaches the highest-returning asset", yMax >= maxMu,
    `yMax ${yMax} vs μ ${maxMu.toFixed(3)}`);
  t.ok("…and neither axis is so slack the cloud collapses into a corner",
    xMax < maxSigma * 1.6 && yMax < maxMu * 1.6);
  // The comment naming the binding asset has to name the asset that binds.
  const commentSigma = Number(heroText.match(/\((\d+)% vol, [\d.]+% return\)/)[1]) / 100;
  t.near("the comment's quoted volatility is the binding asset's", commentSigma, maxSigma, 0.015);
  const commentMu = Number(heroText.match(/\(\d+% vol, ([\d.]+)% return\)/)[1]) / 100;
  t.near("…and its quoted return too", commentMu, maxMu, 0.015);

  // -------------------------------------------------------------------------
  t.group("the SPIVA page and chart draw the same line");

  const spivaPage = "src/pages/info/active-vs-index.astro";
  const lab = "src/components/SpivaLab.tsx";
  const caption = figure(spivaPage, /Above (\d+)%, more than half/);
  const dashed = figure(lab, /the dashed (\d+)% li/);
  t.ok("the caption and the chart's dashed line agree", caption.ok && dashed.ok && caption.value === dashed.value,
    `caption ${caption.value}, chart ${dashed.value}`);
  t.eq("…and the line is where half the funds fall short", caption.value, 50);

  // -------------------------------------------------------------------------
  t.group("as-of lines are read from the data, not typed");

  // Every info page prints when its data was pulled. A date typed into that
  // line goes stale on the next reduce run and says nothing when it does, so
  // the line has to interpolate — the invariant is "no literal year here",
  // which is checkable even though "is this year right?" is not.
  const infoDir = join(ROOT, "src", "pages", "info");
  const infoPages = readdirSync(infoDir).filter((f) => f.endsWith(".astro") && f !== "index.astro");
  let asOfLines = 0;
  for (const f of infoPages) {
    const text = readFileSync(join(infoDir, f), "utf8");
    const block = text.match(/<p class="ref-asof">([\s\S]*?)<\/p>/)?.[1];
    if (block == null) continue;
    asOfLines++;
    const literalYear = block.replace(/\{[^}]*\}/g, "").match(/\b(19|20)\d{2}\b/);
    t.ok(`${f}: its as-of line carries no typed-in year`, literalYear == null, literalYear?.[0]);
  }
  t.ok("…and most info pages carry one", asOfLines >= 10, `${asOfLines} of ${infoPages.length}`);

  // -------------------------------------------------------------------------
  t.group("American English");

  // The site is written by an American for a US audience, about US accounts,
  // US tax law and US securities. A British spelling here is not a style
  // choice; it is the fingerprint of text that came from somewhere else. A
  // sweep in Dec 2026 found 51 of them across 30 files, in prose students
  // read ("this licence was chosen with you in mind") as well as in comments.
  const BRITISH = [
    // -our
    /\bbehaviour/i, /\bcolour/i, /\bfavour/i, /\bhonour/i, /\blabour\b/i,
    /\bneighbour/i, /\bhumour/i, /\brumour/i, /\bendeavour/i,
    // doubled l
    /\blabell(ed|ing)\b/i, /\bmodell(ed|ing)\b/i, /\bcancell(ed|ing)\b/i,
    /\btravell(ed|ing)\b/i, /\bfuell(ed|ing)\b/i, /\bsignall(ed|ing)\b/i,
    // -ise / -isation
    /\bnormalis/i, /\borganis/i, /\brecognis/i, /\bsummaris/i, /\bminimis/i,
    /\bmaximis/i, /\bspecialis/i, /\bstandardis/i, /\butilis/i, /\bapologis/i,
    // -re and -ce
    /\bcentre/i, /\bmetre\b/i, /\blitre\b/i, /\blicence/i, /\bdefence/i,
    /\boffence/i, /\bpractise\b/i,
    // the rest
    /\bgrey\b/i, /\bwhilst\b/i, /\bamongst\b/i, /\bjudgement\b/i,
    /\bsceptic/i, /\bprogramme\b/i, /\binstalment\b/i, /\bfulfil\b/i,
    /\bstorey\b/i, /\bcheque\b/i, /\baluminium\b/i, /\bplough/i, /\bmould/i,
  ];
  const walk = (dir, out = []) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const p = join(dir, e.name);
      if (e.isDirectory()) walk(p, out);
      else if (/\.(ts|tsx|astro|md|mjs)$/.test(e.name)) out.push(p);
    }
    return out;
  };
  const sources = [
    ...walk(join(ROOT, "src")),
    ...walk(join(ROOT, "scripts")),
    join(ROOT, "README.md"),
    join(ROOT, "CLAUDE.md"),
  ];
  const offenders = [];
  for (const p of sources) {
    const text = readFileSync(p, "utf8");
    for (const re of BRITISH) {
      const m = text.match(re);
      // "Triumph of the Optimists" is a book title, and this suite's own list
      // of patterns is not prose.
      if (m && !p.endsWith("copy.mjs")) offenders.push(`${p.slice(ROOT.length + 1)}: ${m[0]}`);
    }
  }
  t.ok(
    `no British spelling in ${sources.length} source files`,
    offenders.length === 0,
    offenders.slice(0, 6).join("; ")
  );

  // -------------------------------------------------------------------------
  t.group("the diversification lesson's glossary figures");

  // "a century of US stock returns pins the average down only to within about
  // N percentage points": the standard error σ/√T of the dataset behind it.
  const years = assetStats.span[1] - assetStats.span[0] + 1;
  pin("“within about N percentage points” is the standard error of the mean stock return", "src/data/glossary.ts",
    /pins the average down only to within about ([\d.]+) percentage points/,
    (assetStats.assets["us-stocks"].sigma / Math.sqrt(years)) * 100, 0.5);
  t.range("…and the history behind it really is about a century", years, 90, 110);
});
