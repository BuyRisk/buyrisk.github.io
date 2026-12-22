/**
 * src/lib/ssaPia.ts and src/lib/socialSecurity.ts, against the SSA's own
 * published worked examples.
 *
 * Source: ssa.gov/oact/ProgData/retirebenefit1.html and retirebenefit2.html,
 * "Benefit Calculation Examples for Workers Retiring in 2026" (fetched
 * 2026-08-23). Case A: born 1964, steady near-average earner, claims at 62.
 * Case B: born 1959, maximum-taxable earner, claims at full retirement age
 * (66 years 10 months). Nominal earnings 1986–2025 exactly as published.
 *
 * These are the SSA's numbers, not ours: the AIME, both bend points, the PIA
 * at eligibility, the PIA after the 2021–2025 COLAs chain, and the final
 * benefit to the dollar. Inherited from scripts/verify-ssa-pia.mjs (2026-08),
 * which now runs this.
 */
import { suite } from "../harness.mjs";
import { lib } from "../load.mjs";

// Nominal earnings 1986–2025 as published on retirebenefit1.html.
const YEARS = Array.from({ length: 40 }, (_, i) => 1986 + i);
const CASE_A = [
  16196, 17283, 18191, 18971, 19909, 20715, 21850, 22107, 22770, 23755,
  24994, 26533, 28007, 29657, 31392, 32238, 32660, 33558, 35224, 36621,
  38419, 40281, 41330, 40826, 41914, 43354, 44839, 45544, 47298, 49085,
  49783, 51651, 53677, 55848, 57590, 62889, 66421, 69560, 73133, 75868,
];
const CASE_B = [
  42000, 43800, 45000, 48000, 51300, 53400, 55500, 57600, 60600, 61200,
  62700, 65400, 68400, 72600, 76200, 80400, 84900, 87000, 87900, 90000,
  94200, 97500, 102000, 106800, 106800, 106800, 110100, 113700, 117000, 118500,
  118500, 127200, 128400, 132900, 137700, 142800, 147000, 160200, 168600, 176100,
];
const hist = (amts) => YEARS.map((year, i) => ({ year, amount: amts[i] }));

suite("social-security", async (t) => {
  const { computePia } = await lib("ssaPia");
  const { benefitFactor, fraMonths } = await lib("socialSecurity");

  // -------------------------------------------------------------------------
  t.group("SSA Case A — born 1964, average earner, claims at 62");

  const a = computePia(1964, hist(CASE_A));
  t.eq("AIME", a.aime, 5_825);
  t.eq("first bend point (2026)", a.bendPoints.first, 1_286);
  t.eq("second bend point (2026)", a.bendPoints.second, 7_749);
  t.near("PIA at eligibility", a.piaAtEligibility, 2_609.8, 0.001);
  t.near("PIA (no COLAs applicable yet)", a.pia, 2_609.8, 0.001);
  // Claimed at 62 with an FRA of 67: 60 months early → ×0.70, floored.
  t.eq("benefit claimed at 62", Math.floor(a.pia * benefitFactor(62 * 12, fraMonths(1964))), 1_826);

  // -------------------------------------------------------------------------
  t.group("SSA Case B — born 1959, maximum earner, claims at FRA");

  const b = computePia(1959, hist(CASE_B));
  t.eq("AIME", b.aime, 11_463);
  t.eq("first bend point (2021)", b.bendPoints.first, 996);
  t.eq("second bend point (2021)", b.bendPoints.second, 6_002);
  t.near("PIA at eligibility", b.piaAtEligibility, 3_317.4, 0.001);
  t.near("PIA after the 2021–2025 COLAs", b.pia, 4_152.4, 0.001);
  t.eq("benefit claimed at FRA", Math.floor(b.pia * benefitFactor(fraMonths(1959), fraMonths(1959))), 4_152);

  // -------------------------------------------------------------------------
  t.group("claiming age");

  t.eq("FRA is 67 for anyone born 1960 or later", fraMonths(1960), 67 * 12);
  t.eq("FRA is 66 years 10 months for 1959", fraMonths(1959), 66 * 12 + 10);
  t.eq("FRA is 66 years 6 months for 1957", fraMonths(1957), 66 * 12 + 6);
  t.eq("FRA is 66 years 8 months for 1958", fraMonths(1958), 66 * 12 + 8);
  t.eq("FRA is 66 for anyone born 1954 or earlier", fraMonths(1943), 66 * 12);

  const fra67 = fraMonths(1964);
  t.near("claiming at FRA pays the full PIA", benefitFactor(fra67, fra67), 1, 1e-12);
  // 36 months early costs 5/9 of 1% a month, the next 24 cost 5/12 of 1%:
  // 60 months early is 30% off.
  t.near("claiming at 62 with an FRA of 67 pays 70%", benefitFactor(62 * 12, fra67), 0.7, 1e-9);
  t.near("claiming three years early pays 80%", benefitFactor(64 * 12, fra67), 0.8, 1e-9);
  // Delayed credits are 8% a year to 70, so three years late is +24%.
  t.near("claiming at 70 pays 124%", benefitFactor(70 * 12, fra67), 1.24, 1e-9);
  t.near("one month late is two-thirds of a percent", benefitFactor(fra67 + 1, fra67), 1 + 2 / 300, 1e-9);
  t.ok(
    "the factor rises with every month of waiting",
    Array.from({ length: 96 }, (_, i) => benefitFactor(62 * 12 + i, fra67)).every(
      (v, i, arr) => i === 0 || v > arr[i - 1]
    )
  );
  t.near("waiting past 70 adds nothing", benefitFactor(75 * 12, fra67), benefitFactor(70 * 12, fra67), 1e-12);

  // -------------------------------------------------------------------------
  t.group("the PIA formula itself");

  // 90% of the first bend, 32% to the second, 15% above — the published
  // formula, applied to Case A's own bend points.
  const piaFor = (aime, first, second) =>
    0.9 * Math.min(aime, first) +
    0.32 * Math.max(0, Math.min(aime, second) - first) +
    0.15 * Math.max(0, aime - second);
  t.near(
    "Case A's PIA is 90/32/15 across its bend points",
    Math.floor(piaFor(a.aime, a.bendPoints.first, a.bendPoints.second) * 10) / 10,
    a.piaAtEligibility,
    0.051
  );
  t.near(
    "Case B's PIA at eligibility, the same way",
    Math.floor(piaFor(b.aime, b.bendPoints.first, b.bendPoints.second) * 10) / 10,
    b.piaAtEligibility,
    0.051
  );
  t.ok(
    "the replacement rate falls as earnings rise (the formula is progressive)",
    a.piaAtEligibility / a.aime > b.piaAtEligibility / b.aime,
    `${((a.piaAtEligibility / a.aime) * 100).toFixed(0)}% vs ${((b.piaAtEligibility / b.aime) * 100).toFixed(0)}%`
  );

  // A worker with no earnings has no benefit, and the engine must not divide
  // by zero reaching that answer.
  const none = computePia(1964, hist(Array(40).fill(0)));
  t.eq("no earnings, no AIME", none.aime, 0);
  t.eq("no earnings, no PIA", none.pia, 0);
  t.finite("…and no NaN", none);

  // AIME takes the highest 35 indexed years, so extra empty years at the start
  // of a 40-year record change nothing.
  const padded = computePia(1964, [
    { year: 1982, amount: 0 },
    { year: 1983, amount: 0 },
    { year: 1984, amount: 0 },
    { year: 1985, amount: 0 },
    ...hist(CASE_A),
  ]);
  t.eq("extra zero-earning years do not dilute the AIME", padded.aime, a.aime);

  // …but a year better than the record's own 35th does raise it.
  const extra = computePia(1964, [...hist(CASE_A), { year: 1985, amount: 90_000 }]);
  t.ok("a new high-earning year does raise it", extra.aime > a.aime, `${extra.aime} vs ${a.aime}`);

  // Indexing is the step that is easy to get wrong: 1986 dollars are worth
  // more than their face value, measured against wages in the age-60 year.
  const faceValue = CASE_A.reduce((s, x) => s + x, 0) / 420;
  t.ok(
    "early earnings are indexed up, not taken at face value",
    a.aime > faceValue * 1.3,
    `AIME ${a.aime} vs unindexed ${faceValue.toFixed(0)}`
  );
});
