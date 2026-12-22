/**
 * src/lib/monthlyReturns.ts and src/lib/returnBasis.ts — the monthly Shiller
 * series behind the dollar-cost-averaging and market-timing tools, and the one
 * place the site defines "nominal" and "real".
 *
 * The 2026-09-02 audit's open finding was that "7%" meant different things in
 * different tools. The fix was to label every return input with its basis; the
 * checks below are what stop the labels and the numbers drifting apart again:
 * the tooltip's "roughly 10% nominal, about 7% real" is checked against the
 * datasets the site actually ships.
 */
import { suite } from "../harness.mjs";
import { lib, data } from "../load.mjs";

const geometric = (xs) => Math.pow(xs.reduce((p, x) => p * (1 + x), 1), 1 / xs.length) - 1;

suite("returns", async (t) => {
  const M = await lib("monthlyReturns");
  const { shillerMonthly } = await data("shiller-monthly");

  // -------------------------------------------------------------------------
  t.group("the monthly series");

  t.eq("R is the shipped return series", M.N, shillerMonthly.returns.length);
  t.ok("the series is long", M.N > 1800, `${M.N} months`);
  t.finite("no NaN in the monthly returns", M.R);
  t.every(
    "monthly real returns stay inside historical extremes",
    M.R,
    (r) => r > -0.4 && r < 0.6
  );
  t.ok("the series is real, not nominal", shillerMonthly.real === true);

  // -------------------------------------------------------------------------
  t.group("the calendar");

  const first = M.dateAt(0);
  t.eq("month 0 is the stated start year", first.year, shillerMonthly.startYear);
  t.eq("month 0 is the stated start month", first.month, shillerMonthly.startMonth);
  const last = M.dateAt(M.N - 1);
  t.eq("the final month lands on the stated end year", last.year, shillerMonthly.endYear);
  t.eq("the final month lands on the stated end month", last.month, shillerMonthly.endMonth);
  t.every("every month is 1..12", Array.from({ length: M.N }, (_, i) => M.dateAt(i)), (d) => d.month >= 1 && d.month <= 12);
  t.every(
    "the calendar advances exactly one month at a time",
    Array.from({ length: 400 }, (_, i) => i + 1),
    (i) => {
      const a = M.dateAt(i - 1);
      const b = M.dateAt(i);
      return b.year * 12 + b.month === a.year * 12 + a.month + 1;
    }
  );
  // The year must roll over at December, not at the start index's month.
  const dec = Array.from({ length: 24 }, (_, i) => M.dateAt(i)).find((d) => d.month === 12);
  const janAfter = Array.from({ length: 24 }, (_, i) => M.dateAt(i)).find((d) => d.month === 1 && d.year === dec.year + 1);
  t.ok("December is followed by January of the next year", Boolean(janAfter));

  // -------------------------------------------------------------------------
  t.group("the cumulative growth curve");

  t.eq("C has one more point than there are months", M.C.length, M.N + 1);
  t.eq("C starts at $1", M.C[0], 1);
  t.every("the growth curve never touches zero", M.C, (v) => v > 0);
  // C[b]/C[a] must equal the compounded return over [a, b) — the property every
  // window calculation on the site relies on.
  const windows = [[0, 12], [100, 460], [900, 901], [M.N - 36, M.N]];
  t.every(
    "C[b]/C[a] is the compounded window return",
    windows,
    ([a, b]) => {
      let p = 1;
      for (let i = a; i < b; i++) p *= 1 + M.R[i];
      return Math.abs(M.C[b] / M.C[a] - p) < 1e-9 * p;
    }
  );
  t.near(
    "one month of growth is one month of return",
    M.C[1] / M.C[0] - 1,
    M.R[0],
    1e-15
  );

  // Shiller's real total return, annualized over 150+ years, is the number the
  // site quotes as "about 7% real".
  const annualizedReal = Math.pow(M.C[M.N], 12 / M.N) - 1;
  t.range("Shiller's long-run real return annualizes to ~7%", annualizedReal, 0.06, 0.08);

  // -------------------------------------------------------------------------
  t.group("the nominal/real wording the whole site shares");

  const B = await lib("returnBasis");
  t.ok("NOMINAL_TIP says what nominal means", /before inflation/i.test(B.NOMINAL_TIP));
  t.ok("REAL_TIP says what real means", /after inflation/i.test(B.REAL_TIP));
  t.ok("REAL_TIP promises today's dollars", /today's dollars/i.test(B.REAL_TIP));

  // Both tooltips quote the same pair of numbers, and both must match the data.
  const nomClaim = Number(B.NOMINAL_TIP.match(/roughly (\d+)% nominal/)[1]) / 100;
  const realInNom = Number(B.NOMINAL_TIP.match(/about (\d+)% after inflation/)[1]) / 100;
  const realClaim = Number(B.REAL_TIP.match(/roughly (\d+)% real/)[1]) / 100;
  const nomInReal = Number(B.REAL_TIP.match(/about (\d+)% before inflation/)[1]) / 100;
  t.eq("the two tooltips agree on the nominal figure", nomClaim, nomInReal);
  t.eq("the two tooltips agree on the real figure", realClaim, realInNom);

  const { historicalReturns } = await data("historical-returns");
  const S = historicalReturns.series;
  const nominalGeo = geometric(S.map((y) => y.stocks));
  const realGeo = geometric(S.map((y) => (1 + y.stocks) / (1 + y.inflation) - 1));
  t.near("the quoted nominal return matches Damodaran's history", nomClaim, nominalGeo, 0.0075);
  t.near("the quoted real return matches it after inflation", realClaim, realGeo, 0.0075);
  t.near(
    "and the gap between them is the inflation rate it divides out",
    (1 + nominalGeo) / (1 + realGeo) - 1,
    geometric(S.map((y) => y.inflation)),
    0.002
  );
});
