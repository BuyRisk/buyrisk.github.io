/**
 * Compounding, contributions, withdrawal survival and the two-stage DCF — the
 * growth math that lives inside the tool components rather than in src/lib.
 *
 * These functions are exported from their components purely so this suite can
 * reach them: the site runs exactly the code checked here.
 *
 * Independent answers come from the closed forms — the ordinary-annuity future
 * value, the perpetuity CF/r, the Gordon growth model — and from identities the
 * implementation cannot satisfy by accident (a 10-year DCF with g = g∞ must
 * equal Gordon exactly; the inverse solver must round-trip).
 */
import { suite } from "../harness.mjs";
import { load } from "../load.mjs";

/** FV of a starting balance plus an end-of-period annuity. */
const annuityFV = (principal, pmt, i, n) =>
  principal * Math.pow(1 + i, n) + (i === 0 ? pmt * n : pmt * ((Math.pow(1 + i, n) - 1) / i));

suite("money", async (t) => {
  const Fees = await load("src/components/FeesLab.tsx");
  const Growth = await load("src/components/CompoundGrowthExplorer.tsx");
  const DCF = await load("src/components/FairPriceLab.tsx");

  // -------------------------------------------------------------------------
  t.group("future value with monthly contributions (FeesLab)");

  const series = Fees.project(10_000, 500, 30, 7);
  t.eq("one point per year plus the start", series.length, 31);
  t.eq("the first point is the opening balance", series[0].value, 10_000);
  t.eq("years are labeled 0..30", series[30].year, 30);

  const fv = series[30].value;
  t.rel(
    "30 years at 7% matches the ordinary-annuity closed form",
    fv,
    annuityFV(10_000, 500, 0.07 / 12, 360),
    1e-12
  );
  t.near("…which is about $691,150 (regression anchor)", fv, 691_150, 5);

  t.rel(
    "a zero return just stacks the contributions",
    Fees.project(1_000, 100, 10, 0)[10].value,
    1_000 + 100 * 120,
    1e-12
  );
  t.rel(
    "with no contributions it is plain compounding",
    Fees.project(5_000, 0, 20, 6)[20].value,
    5_000 * Math.pow(1 + 0.06 / 12, 240),
    1e-12
  );
  t.ok(
    "a fee is a straight subtraction from the gross return",
    Math.abs(Fees.project(10_000, 500, 30, 7 - 0.5)[30].value - annuityFV(10_000, 500, 0.065 / 12, 360)) < 1e-6
  );

  // The fee gap the lab reports: index (0.05%) against active (0.60%) on the
  // same gross return. The number must come out of the two projections, and the
  // cheaper fund must always win by exactly the difference in ending balances.
  const gross = Fees.project(10_000, 500, 30, 7)[30].value;
  const cheap = Fees.project(10_000, 500, 30, 7 - 0.05)[30].value;
  const dear = Fees.project(10_000, 500, 30, 7 - 0.6)[30].value;
  t.ok("a lower fee always ends higher", cheap > dear && dear < gross);
  t.ok(
    "half a percent of fee costs more than a tenth of the pot over 30 years",
    (cheap - dear) / gross > 0.1,
    `${(((cheap - dear) / gross) * 100).toFixed(1)}% of the fee-free balance`
  );

  // -------------------------------------------------------------------------
  t.group("the growth explorer's projection");

  // Same inputs, same answer: two tools must not disagree about compounding.
  const g30 = Growth.project(10_000, 500, 7, 0, 30);
  t.rel(
    "the growth explorer agrees with the fees lab",
    g30.finalBalance,
    Fees.project(10_000, 500, 30, 7)[30].value,
    1e-12
  );
  t.rel("…and with the closed form", g30.finalBalance, annuityFV(10_000, 500, 0.07 / 12, 360), 1e-12);
  t.eq("contributions are counted, not compounded", g30.totalContributed, 10_000 + 500 * 360);
  t.rel("growth is the balance minus what went in", g30.totalGrowth, g30.finalBalance - g30.totalContributed, 1e-12);
  t.eq("nothing is depleted while contributing", g30.depletedYear, null);

  // A fee is the same subtraction here.
  t.rel(
    "a 1% fee is 1% off the gross rate",
    Growth.project(10_000, 500, 8, 1, 30).finalBalance,
    Growth.project(10_000, 500, 7, 0, 30).finalBalance,
    1e-12
  );

  // Withdrawals: a phase with a negative contribution can empty the account,
  // and the account must stop at zero rather than going negative.
  const drain = Growth.project(100_000, 0, 0, 0, 20, [{ startYear: 0, monthly: -1_000 }]);
  t.ok("a withdrawal-only account empties", drain.depletedYear !== null);
  // $100k at $1,000/month with no growth is exactly 100 full withdrawals; the
  // flag marks month 101, the first one that cannot be paid.
  t.near("100k at 1k/month empties on the 101st withdrawal", drain.depletedYear * 12, 101, 1e-9);
  t.eq("the balance never goes negative", drain.finalBalance, 0);
  t.every("no negative balance at any yearly point", drain.points, (p) => p.balance >= 0);
  t.near(
    "only the money actually withdrawn is counted",
    drain.totalContributed,
    100_000 - 100_000,
    1e-6
  );

  // Phases apply from their start year onward, later phases winning.
  const phased = Growth.project(0, 100, 6, 0, 10, [
    { startYear: 5, monthly: 200 },
    { startYear: 8, monthly: 0 },
  ]);
  const manual = (() => {
    let bal = 0;
    const i = 0.06 / 12;
    for (let m = 1; m <= 120; m++) {
      const y = (m - 1) / 12;
      const c = y >= 8 ? 0 : y >= 5 ? 200 : 100;
      bal = bal * (1 + i) + c;
    }
    return bal;
  })();
  t.rel("phased contributions apply from their start year", phased.finalBalance, manual, 1e-12);

  // -------------------------------------------------------------------------
  t.group("the inverse: what must I save?");

  for (const [target, principal, rate, years] of [
    [1_000_000, 0, 7, 30],
    [250_000, 50_000, 5, 15],
    [100_000, 0, 0, 10],
  ]) {
    const pmt = Growth.requiredMonthly(target, principal, rate, years);
    const reached = Growth.project(principal, pmt, rate, 0, years).finalBalance;
    t.rel(`requiredMonthly round-trips (${target} in ${years}y at ${rate}%)`, reached, target, 1e-9);
  }
  t.near(
    "a zero rate is just the shortfall spread over the months",
    Growth.requiredMonthly(100_000, 40_000, 0, 10),
    (100_000 - 40_000) / 120,
    1e-9
  );
  t.ok(
    "an overshooting start needs a negative contribution",
    Growth.requiredMonthly(50_000, 100_000, 7, 20) < 0
  );

  // -------------------------------------------------------------------------
  t.group("human capital");

  t.near(
    "one year from retirement it is one year's income",
    Growth.humanCapital(64, 64, 100_000, 0, 3, 65),
    100_000,
    1e-9
  );
  t.eq("at retirement it is zero", Growth.humanCapital(65, 25, 100_000, 2, 3, 65), 0);
  t.eq("past retirement it is still zero", Growth.humanCapital(70, 25, 100_000, 2, 3, 65), 0);
  t.near(
    "two years, 2% growth discounted at 3% (hand-worked)",
    Growth.humanCapital(63, 63, 100_000, 2, 3, 65),
    100_000 + (100_000 * 1.02) / 1.03,
    1e-6
  );
  t.ok(
    "it falls as retirement approaches",
    Growth.humanCapital(30, 25, 100_000, 2, 3, 65) > Growth.humanCapital(55, 25, 100_000, 2, 3, 65)
  );
  t.ok(
    "a higher discount rate values it less",
    Growth.humanCapital(30, 25, 100_000, 2, 6, 65) < Growth.humanCapital(30, 25, 100_000, 2, 3, 65)
  );

  // -------------------------------------------------------------------------
  t.group("withdrawal survival");

  const flat = (rate, paths, years) =>
    Array.from({ length: paths }, () => Array.from({ length: years }, () => rate));

  t.eq("zero withdrawals always survive", Growth.survivalFrom(flat(0, 10, 30), 0, 30), 1);
  t.eq(
    "4% of a static pot lasts 24 years but not 25",
    Growth.survivalFrom(flat(0, 1, 25), 4, 24) - Growth.survivalFrom(flat(0, 1, 25), 4, 25),
    1
  );
  t.eq("spending the whole pot in year one fails", Growth.survivalFrom(flat(0.05, 5, 30), 100, 30), 0);
  t.ok(
    "survival falls as the withdrawal rate rises",
    (() => {
      const r = flat(0.05, 200, 30);
      const rates = [3, 4, 5, 6, 8, 10].map((w) => Growth.survivalFrom(r, w, 30));
      return rates.every((v, i) => i === 0 || v <= rates[i - 1]);
    })()
  );
  // A 4% withdrawal against a steady 5% real return must never fail; against
  // 3% it must always fail over a long enough horizon.
  t.eq("4% spending with 5% returns survives", Growth.survivalFrom(flat(0.05, 50, 40), 4, 40), 1);
  // 6% a year against a 3% return needs 1.43× the starting pot (an annuity-due
  // of 40 payments at 3%), so every path must fail; 4% needs 0.95×, so none do.
  t.eq("6% spending with 3% returns cannot last 40 years", Growth.survivalFrom(flat(0.03, 50, 40), 6, 40), 0);
  t.eq("4% spending with 3% returns lasts 40 years", Growth.survivalFrom(flat(0.03, 50, 40), 4, 40), 1);

  // -------------------------------------------------------------------------
  t.group("two-stage DCF (FairPriceLab)");

  // With no growth anywhere, a stream of 5 discounted at 10% is the perpetuity
  // CF/r = 50, exactly.
  t.near("flat cash flows discount to the perpetuity value", DCF.fairValue(5, 0, 0, 0.1), 50, 1e-9);

  // When the first-stage growth equals the terminal growth, the two-stage model
  // must collapse to Gordon: CF₁/(r − g).
  for (const [cf1, g, r] of [
    [5, 0.03, 0.09],
    [2, 0.05, 0.08],
    [10, -0.02, 0.07],
  ]) {
    t.rel(`g = g∞ collapses to Gordon (g=${g})`, DCF.fairValue(cf1, g, g, r), cf1 / (r - g), 1e-9);
  }

  t.eq("r at or below terminal growth is infinite, not negative", DCF.fairValue(5, 0.08, 0.09, 0.09), Infinity);
  t.ok("faster growth is worth more", DCF.fairValue(5, 0.1, 0.02, 0.09) > DCF.fairValue(5, 0.05, 0.02, 0.09));
  t.ok("a higher discount rate is worth less", DCF.fairValue(5, 0.08, 0.02, 0.12) < DCF.fairValue(5, 0.08, 0.02, 0.09));

  // The terminal share: how much of today's price is a guess about year 11+.
  const share = DCF.terminalShare(5, 0.08, 0.025, 0.09);
  t.range("the terminal value is a share of the price", share, 0, 1);
  t.ok(
    "the terminal share is the majority of a growth stock's value",
    share > 0.5,
    `${(share * 100).toFixed(1)}%`
  );
  t.ok(
    "a higher terminal growth makes the tail matter more",
    DCF.terminalShare(5, 0.08, 0.04, 0.09) > DCF.terminalShare(5, 0.08, 0.01, 0.09)
  );

  // The inverse solve must return the growth that produces the quoted price.
  for (const trueG of [-0.1, 0, 0.05, 0.12]) {
    const price = DCF.fairValue(5, trueG, 0.025, 0.09);
    const implied = DCF.impliedGrowth(5, 0.025, 0.09, price);
    t.near(`implied growth recovers g = ${trueG}`, implied, trueG, 1e-6);
  }
  t.eq("a price outside the solvable range returns null", DCF.impliedGrowth(5, 0.025, 0.09, 1e9), null);
  t.eq("…and so does a price below the floor", DCF.impliedGrowth(5, 0.025, 0.09, 0.01), null);

  // -------------------------------------------------------------------------
  t.group("percentiles (third implementation, in the DCA lab)");

  const Dca = await load("src/components/DcaLab.tsx");
  t.near("median of a sorted [1,2,3,4]", Dca.quantile([1, 2, 3, 4], 0.5), 2.5, 1e-12);
  t.near("p25 interpolates the same way as the libs", Dca.quantile([1, 2, 3, 4], 0.25), 1.75, 1e-12);
  const P = await load("src/lib/portfolio.ts");
  const sorted = [1, 1, 2, 3, 4, 5, 6, 9];
  t.ok(
    "the DCA lab's quantile agrees with the shared one",
    [0, 0.1, 0.25, 0.5, 0.75, 0.9, 1].every(
      (p) => Math.abs(Dca.quantile(sorted, p) - P.percentile(sorted, p)) < 1e-12
    )
  );
});
