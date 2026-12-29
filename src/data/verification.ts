/**
 * The hand-written half of /verified.
 *
 * The machine half — which checks ran, how many, which passed — is read from
 * `.verify-report.json`, written by the same `npm run verify` the build is
 * blocked on. That file says WHAT ran. This one says what each suite knows
 * that the code does not, which is the part that makes a check worth anything
 * and the part no program can generate.
 *
 * `id` must match a suite name in scripts/verify/suites/. The page fails the
 * build if one is missing on either side, so a new suite cannot appear on the
 * page undescribed, and a described suite cannot vanish from the run.
 */

export interface SuiteNote {
  /** Matches the suite's registered name. */
  id: string;
  /** What it covers, in a reader's words. */
  title: string;
  /** The engine(s) behind it, as a path a reader can open on GitHub. */
  code: string[];
  /** One paragraph: what this suite is actually holding the code to. */
  blurb: string;
  /** Where the answers come from — the independent half. */
  oracles: string[];
}

export const METHOD = `Every check here has to know its answer independently of the code it is
checking. That means one of five things: a closed-form formula written out
separately, a case worked by hand, a figure the original source published, an
invariant that has to hold whatever the implementation does, or a second
implementation of the same model that must agree with the first. A check that
re-runs the engine's own steps and compares the result to itself proves only
that the computer is deterministic, and is not counted.`;

export const SUITE_NOTES: SuiteNote[] = [
  {
    id: "portfolio",
    title: "Portfolio math and the simulators",
    code: ["src/lib/portfolio.ts"],
    blurb:
      "The covariance machinery behind the portfolio lab, the efficient frontier and every Monte Carlo on the site. Correlation matrices, the Cholesky factor used to correlate shocks, the random number generator, the geometric Brownian motion and mean-reverting paths the simulators draw, and the exact long-only frontier and tangency-portfolio solvers behind the diversification lesson.",
    oracles: [
      "Two-asset portfolio variance written out by hand, and the limiting cases: at ρ = +1 the portfolio volatility is the weighted average of the parts; at ρ = −1 a specific weighting cancels it to exactly zero; with N identical independent assets it falls as σ/√N.",
      "The two-asset minimum-variance weight from its closed form, (σ₂² − ρσ₁σ₂)/(σ₁² + σ₂² − 2ρσ₁σ₂), confirmed independently by a numerical derivative that must vanish there.",
      "The efficient frontier against what defines it: of 20,000 random long-only portfolios built from the real asset statistics, none may sit above the curve. Every interior frontier point must also satisfy the Karush–Kuhn–Tucker optimality conditions, a certificate of a true minimum that holds whatever method found it.",
      "With two assets the frontier must lie exactly on the closed-form curve, since the target return fixes the weight.",
      "The tangency portfolio, the risky mix with the steepest line from T-bills, against a two-asset closed form worked by hand, then on the real data against what defines it: no random portfolio may have a higher Sharpe ratio, the capital market line must touch the frontier and never run below it, and the optimality conditions for a long-only maximum Sharpe ratio must hold.",
      "The \"if correlations rose\" what-if against what the model implies: every correlation moved halfway to +1 must read (ρ + 1)/2; the blended matrix must stay positive definite; the least risk you can reach must never fall and the best return at a fixed risk never rise as correlations climb; and at ρ = +1 the safest portfolio must be the least volatile asset alone, with the curve closing in on the straight line between Treasuries and stocks.",
      "The alternate-history resampler against the textbook standard error: 98-year sample means must scatter with spread σ/√T.",
      "The Cholesky factor multiplied back out has to reproduce the matrix it came from.",
      "The pseudo-random generator checked against an independently rewritten reference, and its normal draws against the first four moments of a normal distribution.",
      "Geometric Brownian motion against its two closed forms: an average outcome of S₀·exp(μT) and a median outcome of S₀·exp((μ − σ²/2)·T). The gap between them is volatility drag, which the site teaches.",
      "A single-factor market with 100 assets, where the portfolio volatility must settle just above the undiversifiable floor rather than at zero. That floor is the site's central claim about diversification.",
    ],
  },
  {
    id: "bootstrap",
    title: "Historical resampling",
    code: ["src/lib/bootstrap.ts"],
    blurb:
      "The block bootstrap that resamples real market history for the retirement and withdrawal tools, rather than assuming returns are normal.",
    oracles: [
      "Real returns converted as (1 + nominal)/(1 + inflation) − 1, not by subtracting inflation — a distinction worth more than 1.5 percentage points in 1980.",
      "Block structure: with a block length of five, most consecutive draws must be genuinely consecutive years from history; with a block length of one, almost none may be.",
      "The mean of many bootstrap draws has to come back to the mean of the history being sampled.",
      "A fixed seed must reproduce a run exactly, and no routine may modify the caller's array.",
    ],
  },
  {
    id: "returns",
    title: "Long-run return series",
    code: ["src/lib/monthlyReturns.ts", "src/lib/returnBasis.ts"],
    blurb:
      "The monthly Shiller series behind the market-history charts, and the nominal-versus-real figures quoted in tooltips across the site.",
    oracles: [
      "Robert Shiller's published monthly data, independently of Aswath Damodaran's annual series: the long-run real return computed from one has to agree with the other.",
      "The two tooltips that quote a nominal and a real figure must differ by exactly geometric inflation, which is a different calculation from either.",
      "A cumulative growth window must satisfy the identity that compounding its pieces gives its whole.",
    ],
  },
  {
    id: "risk",
    title: "Diversification and beta",
    code: ["src/components/StockCountLab.tsx", "src/components/CapmLab.tsx"],
    blurb:
      "How quickly adding stocks reduces risk, and the regression of a single stock on the market that produces its beta, alpha and R².",
    oracles: [
      "The equicorrelated shortcut σ√(ρ + (1−ρ)/n) checked against the full covariance sum computed by the general machinery, at 2, 3, 5, 8 and 20 holdings.",
      "An ordinary least-squares fit on data constructed to have a known answer: β = 1.9, α = 0, R² = 0.962667, each computed by hand.",
      "With idiosyncratic risk switched off, the regression has to recover β and α exactly and return R² = 1.",
      "R² must equal β²σ_M²/(β²σ_M² + idio²) — an identity the regression code does not use, and the reason a single stock's market exposure explains less than 70% of its movement.",
    ],
  },
  {
    id: "money",
    title: "Compounding, fees and valuation",
    code: [
      "src/components/CompoundGrowthExplorer.tsx",
      "src/components/FeesLab.tsx",
      "src/components/FairPriceLab.tsx",
    ],
    blurb:
      "Projecting a balance forward with contributions, the drag a fee puts on it, the spend-down in retirement, and the discounted-cash-flow model behind the fair-price tool.",
    oracles: [
      "The ordinary-annuity future-value formula, derived separately, against the month-by-month loop the tools actually run.",
      "Two independent projections on the site — the fees lab and the compound-growth explorer — given identical inputs, must return the same balance.",
      "A two-stage discounted cash flow must collapse to a perpetuity CF/r when growth is zero, and to the Gordon growth formula CF₁/(r−g) when the second stage never ends.",
      "Implied growth must invert the valuation: feed it a price produced by a known growth rate and it has to return that rate, across −10% to +12%.",
    ],
  },
  {
    id: "debt",
    title: "Debt payoff",
    code: ["src/components/DebtLab.tsx", "src/components/DebtPayoffLab.tsx"],
    blurb:
      "Amortization, the credit-card minimum payment trap, and the avalanche-versus-snowball comparison the site uses to argue for paying the highest rate first.",
    oracles: [
      "The closed-form payoff month n = −ln(1 − rB/PMT)/ln(1 + r), against the month-by-month schedule, for four different loans.",
      "A three-month payoff computed by hand, interest and all, to the cent.",
      "Avalanche must never pay more interest than snowball and must never take longer — tested across 120 randomly generated debt sets, with zero violations allowed. The case where the two rules happen to coincide is pinned separately, so a bug that made them always identical would still be caught.",
      "The site's two debt tools must agree with each other on months and total interest, to the cent.",
    ],
  },
  {
    id: "after-tax",
    title: "Taxable accounts and employer match",
    code: [
      "src/components/RothLab.tsx",
      "src/components/TaxDragLab.tsx",
      "src/components/AssetLocationLab.tsx",
    ],
    blurb:
      "What a taxable account actually keeps after dividend tax and capital-gains tax, the drag turnover adds, and the value of an employer's 401(k) match.",
    oracles: [
      "Two separate implementations of the same taxable-account model — one in the Roth comparison, one in the tax-drag lab — must agree to one part in a billion.",
      "A one-year case worked out by hand, dividend by dividend.",
      "Index funds must show less drag than active funds, which must show less than high-turnover funds, and a fund that loses money must never be refunded tax.",
    ],
  },
  {
    id: "social-security",
    title: "Social Security benefits",
    code: ["src/lib/ssaPia.ts", "src/lib/socialSecurity.ts"],
    blurb:
      "The primary insurance amount computed from a lifetime earnings record, and how the benefit changes with the age you claim.",
    oracles: [
      "The Social Security Administration's own published worked examples, Case A and Case B, reproduced to the dime: the indexed average earnings, both bend points, the benefit at eligibility, the cost-of-living adjustments chained on top, and the final rounded check.",
      "The statutory reduction and delayed-credit factors recomputed from the regulation — five-ninths of a percent a month for the first 36 months early, five-twelfths beyond, two-thirds of a percent a month past full retirement age up to 70 and nothing after.",
      "The full-retirement-age table by birth year, against the SSA's published schedule.",
      "Progressivity: a near-average earner must get back a larger share of their earnings than a maximum earner, which is what the bend points exist to do.",
    ],
  },
  {
    id: "tax",
    title: "Federal income tax",
    code: ["src/lib/usTax.ts"],
    blurb:
      "The bracket arithmetic, credits, surtaxes and phase-outs behind the marginal-rate explorer, the Roth conversion tools and the Social Security tax torpedo.",
    oracles: [
      "Hand-computed cases covering every mechanism the engine models: bracket arithmetic, the taxability of Social Security, the capital-gains stacking that produces a 27% effective rate on an ordinary dollar, the net investment income tax, the earned income credit's phase-in, phase-out and investment-income cliff, the saver's credit tiers, credit ordering, the child credit phase-out, and the Medicare premium surcharge schedule.",
      "An independent spreadsheet implementation of the same law, used as a second opinion. This is how a bug in the senior deduction's per-person phase-out was found and fixed; the cases that caught it are still in the suite.",
      "A seeded continuity sweep over 2,400 probes: across random households, every one-dollar step in income must either move by a smooth marginal rate or land within two dollars of a cliff the detector itself reported. That is what stops a silent discontinuity from corrupting the chart.",
    ],
  },
  {
    id: "data",
    title: "The committed datasets",
    code: ["src/data/generated/"],
    blurb:
      "Every dataset on the site is produced by a reducer that runs against licensed source libraries most readers cannot run. For everyone else — and for the build — the committed file is the data. These checks are what stands between a regressed reducer and a wrong chart.",
    oracles: [
      "Structural invariants that hold regardless of the numbers: correlation matrices must be symmetric, have a unit diagonal and be positive semi-definite; survival curves must only fall; shares of a whole must sum to one; a top-1 weight cannot exceed a top-5; effective holdings must equal one divided by the concentration index.",
      "Every file must name a reducer script and an npm command that actually exist, so provenance is a path a reader can follow rather than a claim.",
      "No dataset may carry an observation dated in the future, and none may contain a value that is not a finite number.",
      "The 10-year yield decomposition has to close: the nominal yield must equal the inflation-protected yield plus the breakeven rate, because the page prints that sentence.",
    ],
  },
  {
    id: "copy",
    title: "Numbers written into sentences",
    code: ["src/pages/", "src/content/blog/"],
    blurb:
      "A figure typed into a paragraph is the most perishable thing on a site. The charts regenerate; the sentence beside them does not. These checks pin each one to the data behind it, so a stale number fails the build instead of sitting there being quietly wrong.",
    oracles: [
      "Each quoted figure recomputed from the dataset it came from: the fee series, the home-price growth rate and its worst drawdown, the statutory benefit percentages, the market's 2008 and 2022 returns.",
      "The compounding article's whole balance table recomputed from its own stated principal and rate, and its claims about the table checked against the table.",
      "The hero chart's axis limits must still reach the most volatile and highest-returning asset plotted — an axis that stops short draws a point off the canvas silently.",
      "No British spelling anywhere in the source, since the site is written for a US audience about US accounts and US tax law.",
    ],
  },
];

/** Cross-examinations worth naming on their own. */
export const CROSS_CHECKS = [
  {
    title: "The Social Security Administration's own worked examples",
    body: "The SSA publishes two complete benefit calculations each year, for a steady near-average earner and a maximum earner. The site's engine reproduces both end to end — indexed earnings, both bend points, the benefit before and after cost-of-living adjustments, and the final rounded check — to the dime.",
  },
  {
    title: "An independent spreadsheet implementation of federal tax law",
    body: "The tax engine was cross-examined line by line against a separate implementation of the same law. They disagreed on the senior deduction's phase-out, and the engine was wrong: the phase-out applies per person, not per return. Fixed, with the cases that caught it kept in the suite.",
  },
  {
    title: "The site's own duplicated math, made to agree",
    body: "Several models exist twice on the site, written at different times for different tools. Those pairs are now required to agree: the two debt tools to the cent, the two taxable-account models to one part in a billion, the two compounding projections exactly, and the three separate percentile routines on identical input.",
  },
];

/** Defects the suite found when it was first written. Kept, not quietly fixed. */
export const FINDINGS = [
  {
    date: "2026-12-22",
    title: "The Roth lab reported a $0 employer match at a 0% return",
    body: "The future value of the employer's contributions was computed as (growth − 1) / rate, which is zero divided by zero when the return slider sits at its own minimum of 0%. Set the slider there and the match vanished instead of showing the contributions themselves. Now an annuity factor with the zero-rate limit handled explicitly.",
  },
  {
    date: "2026-12-22",
    title: "The 10-year yield decomposition did not add up on screen",
    body: "The treasury page printed “4.47% ≈ 2.44% real + 2.20% expected inflation”, which does not add up. The nominal yield is published as a monthly average while the other two legs are daily, so taking the latest of each mixed three different dates across two frequencies. All three legs now come from the same month, the reducer refuses to write a decomposition that misses by more than two basis points, and the figures close: 4.47 = 2.18 + 2.29.",
  },
];
