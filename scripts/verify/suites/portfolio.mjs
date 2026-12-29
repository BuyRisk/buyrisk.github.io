/**
 * src/lib/portfolio.ts — the mean-variance math behind the Portfolio
 * Playground, the CAPM lab, the frontier chart and the Monte Carlo fans.
 *
 * Every expectation here is worked out independently of the implementation:
 * the two-asset variance from its closed form, the diversification limit from
 * σ/√N, the market-factor floor from the single-factor decomposition, Cholesky
 * from L·Lᵀ = A, the PRNG from the published mulberry32 algorithm rewritten
 * here, and the Monte Carlo from the analytic moments of geometric Brownian
 * motion.
 */
import { suite } from "../harness.mjs";
import { data, lib, load } from "../load.mjs";

/** Sample Pearson correlation of two equal-length series. */
function corr(a, b) {
  const n = a.length;
  const ma = a.reduce((s, x) => s + x, 0) / n;
  const mb = b.reduce((s, x) => s + x, 0) / n;
  let sab = 0;
  let saa = 0;
  let sbb = 0;
  for (let i = 0; i < n; i++) {
    const da = a[i] - ma;
    const db = b[i] - mb;
    sab += da * db;
    saa += da * da;
    sbb += db * db;
  }
  return sab / Math.sqrt(saa * sbb);
}

const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;
const sd = (a) => {
  const m = mean(a);
  return Math.sqrt(a.reduce((s, x) => s + (x - m) * (x - m), 0) / (a.length - 1));
};

suite("portfolio", async (t) => {
  const P = await lib("portfolio");

  // -------------------------------------------------------------------------
  t.group("correlation and covariance");

  const twoAssets = [
    { id: "a", name: "A", mu: 0.1, sigma: 0.2, marketCorr: 0.8, color: "" },
    { id: "b", name: "B", mu: 0.05, sigma: 0.1, marketCorr: 0.5, color: "" },
  ];

  const C2 = P.correlationMatrix(twoAssets, 0.3);
  t.eq("2-asset: diagonal is 1", C2[0][0], 1);
  t.eq("2-asset: pairCorr used directly", C2[0][1], 0.3);
  t.eq("2-asset: matrix is symmetric", C2[1][0], 0.3);

  const Cclamp = P.correlationMatrix(twoAssets, 1);
  t.eq("perfect correlation is clamped off the singular edge", Cclamp[0][1], 0.999);
  t.eq("perfect anti-correlation is clamped too", P.correlationMatrix(twoAssets, -1)[0][1], -0.999);

  // With three assets the pair value is ignored and correlations come from the
  // single market factor: corr(i,j) = c_i · c_j.
  const three = [
    { id: "a", name: "A", mu: 0.1, sigma: 0.2, marketCorr: 0.8, color: "" },
    { id: "b", name: "B", mu: 0.05, sigma: 0.1, marketCorr: 0.5, color: "" },
    { id: "c", name: "C", mu: 0.08, sigma: 0.15, marketCorr: -0.4, color: "" },
  ];
  const C3 = P.correlationMatrix(three, 0.9);
  t.near("market factor: corr(A,B) = 0.8 × 0.5", C3[0][1], 0.4, 1e-12);
  t.near("market factor: corr(A,C) = 0.8 × −0.4", C3[0][2], -0.32, 1e-12);
  t.eq("market factor: still symmetric", C3[2][1], C3[1][2]);
  t.every("market factor: diagonal stays 1", [0, 1, 2], (i) => C3[i][i] === 1);

  const cov = P.covarianceMatrix(C2, [0.2, 0.1]);
  t.near("cov diagonal is σ²", cov[0][0], 0.04, 1e-12);
  t.near("cov off-diagonal is ρ·σ₁·σ₂", cov[0][1], 0.3 * 0.2 * 0.1, 1e-12);

  // -------------------------------------------------------------------------
  t.group("portfolio statistics, against closed forms");

  // w = (0.6, 0.4), σ = (0.2, 0.1), ρ = 0.3
  //   σ²_p = 0.36(0.04) + 0.16(0.01) + 2(0.6)(0.4)(0.3)(0.2)(0.1)
  //        = 0.0144 + 0.0016 + 0.00288 = 0.01888
  const w = [0.6, 0.4];
  t.near("two-asset variance (hand-worked)", P.portfolioVariance(w, cov), 0.01888, 1e-12);
  t.near("two-asset volatility (hand-worked)", P.portfolioVol(w, cov), Math.sqrt(0.01888), 1e-12);
  t.near("portfolio return is the weighted mean", P.portfolioReturn(w, [0.1, 0.05]), 0.08, 1e-12);

  // ρ = +1 is the no-diversification case: vol collapses to the weighted average.
  const covPerfect = P.covarianceMatrix(
    [
      [1, 1],
      [1, 1],
    ],
    [0.2, 0.1]
  );
  t.near("ρ = +1: vol equals the weighted-average vol", P.portfolioVol(w, covPerfect), 0.16, 1e-12);
  t.near("weightedAverageVol agrees", P.weightedAverageVol(w, [0.2, 0.1]), 0.16, 1e-12);

  // ρ = −1 with w₁σ₁ = w₂σ₂ is the textbook perfect hedge: zero variance.
  const covOpposite = P.covarianceMatrix(
    [
      [1, -1],
      [-1, 1],
    ],
    [0.2, 0.1]
  );
  t.near("ρ = −1 at w = (1/3, 2/3): variance vanishes", P.portfolioVol([1 / 3, 2 / 3], covOpposite), 0, 1e-12);

  // N independent assets, equally weighted: σ_p = σ/√N. This is the site's
  // thesis in one line — idiosyncratic risk is free to shed.
  const n = 25;
  const idCov = Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (_, j) => (i === j ? 0.09 : 0))
  );
  t.near(
    "25 independent assets: σ/√N",
    P.portfolioVol(Array(n).fill(1 / n), idCov),
    0.3 / Math.sqrt(25),
    1e-12
  );

  // One market factor, 100 identical assets (σ = 0.2, c = 0.6):
  //   σ²_p = (1/N)σ² + (1−1/N)c²σ² = 0.0004 + 0.99(0.0144) = 0.014656
  // and the N → ∞ floor is cσ = 0.12: the part no amount of holdings removes.
  const hundred = Array.from({ length: 100 }, (_, i) => ({
    id: `x${i}`,
    name: `X${i}`,
    mu: 0.08,
    sigma: 0.2,
    marketCorr: 0.6,
    color: "",
  }));
  const cov100 = P.covarianceMatrix(P.correlationMatrix(hundred, null), hundred.map((a) => a.sigma));
  const vol100 = P.portfolioVol(Array(100).fill(0.01), cov100);
  t.near("100-asset single-factor variance (hand-worked)", vol100 ** 2, 0.014656, 1e-9);
  t.near("…and it sits just above the undiversifiable floor cσ = 0.12", vol100, 0.1210619, 1e-6);
  t.ok("compensated risk survives diversification", vol100 > 0.6 * 0.2, `${vol100.toFixed(5)} > 0.12`);

  t.near("Sharpe ratio: (μ − rf)/σ", P.sharpe(0.1, 0.2, 0.03), 0.35, 1e-12);
  t.eq("Sharpe guards against zero volatility", P.sharpe(0.1, 0, 0.03), 0);

  t.ok(
    "normalizeWeights clips negatives and sums to 1",
    JSON.stringify(P.normalizeWeights([2, -1, 2])) === JSON.stringify([0.5, 0, 0.5])
  );
  t.ok(
    "normalizeWeights falls back to equal weights",
    JSON.stringify(P.normalizeWeights([0, 0])) === JSON.stringify([0.5, 0.5])
  );

  // -------------------------------------------------------------------------
  t.group("Cholesky factorization");

  const A = [
    [1, 0.3, -0.2],
    [0.3, 1, 0.5],
    [-0.2, 0.5, 1],
  ];
  const L = P.cholesky(A);
  let worstCholesky = 0;
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) {
      let s = 0;
      for (let k = 0; k < 3; k++) s += L[i][k] * L[j][k];
      worstCholesky = Math.max(worstCholesky, Math.abs(s - A[i][j]));
    }
  }
  t.near("L·Lᵀ reproduces the correlation matrix", worstCholesky, 0, 1e-12);
  t.ok("L is lower triangular", L[0][1] === 0 && L[0][2] === 0 && L[1][2] === 0);

  // A singular (ρ = 1) matrix must not produce NaN — the UI can reach it.
  const Lsing = P.cholesky([
    [1, 1],
    [1, 1],
  ]);
  t.finite("Cholesky of a singular matrix stays finite", Lsing);

  // -------------------------------------------------------------------------
  t.group("random number generation");

  // mulberry32, rewritten from the published algorithm rather than imported.
  const reference = (seed) => {
    let a = seed >>> 0;
    return () => {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let x = Math.imul(a ^ (a >>> 15), 1 | a);
      x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
      return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
    };
  };
  const mine = reference(12345);
  const theirs = P.mulberry32(12345);
  const first10 = Array.from({ length: 10 }, () => [mine(), theirs()]);
  t.every("mulberry32 matches the reference algorithm", first10, ([a, b]) => Object.is(a, b));

  const u = Array.from({ length: 200000 }, P.mulberry32(7));
  t.near("uniform draws have mean ½", mean(u), 0.5, 0.004);
  t.near("uniform draws have variance 1/12", sd(u) ** 2, 1 / 12, 0.002);
  t.every("uniform draws stay in [0,1)", u, (x) => x >= 0 && x < 1);
  t.ok(
    "the same seed replays the same sequence",
    P.mulberry32(99)() === P.mulberry32(99)() && P.mulberry32(99)() !== P.mulberry32(100)()
  );

  const normal = P.makeNormal(P.mulberry32(42));
  const z = Array.from({ length: 200000 }, normal);
  const mz = mean(z);
  const sz = sd(z);
  t.near("normal draws have mean 0", mz, 0, 0.01);
  t.near("normal draws have standard deviation 1", sz, 1, 0.01);
  t.near("normal draws are symmetric (skew 0)", mean(z.map((x) => ((x - mz) / sz) ** 3)), 0, 0.03);
  t.near("normal draws have kurtosis 3", mean(z.map((x) => ((x - mz) / sz) ** 4)), 3, 0.1);

  // Correlated draws: z = L·ε must reproduce the target correlation.
  const Lc = P.cholesky([
    [1, 0.3],
    [0.3, 1],
  ]);
  const nrm = P.makeNormal(P.mulberry32(2024));
  const xs = [];
  const ys = [];
  for (let i = 0; i < 100000; i++) {
    const e0 = nrm();
    const e1 = nrm();
    xs.push(Lc[0][0] * e0);
    ys.push(Lc[1][0] * e0 + Lc[1][1] * e1);
  }
  t.near("correlated shocks reproduce ρ = 0.3", corr(xs, ys), 0.3, 0.01);
  t.near("…and each marginal keeps unit variance", sd(ys), 1, 0.01);

  // -------------------------------------------------------------------------
  t.group("the random-portfolio cloud");

  const mus = three.map((a) => a.mu);
  const cov3 = P.covarianceMatrix(C3, three.map((a) => a.sigma));
  const cloud = P.randomPortfolios(mus, cov3, 4000, 11);
  t.every("every weight vector sums to 1", cloud, (p) => Math.abs(p.weights.reduce((s, x) => s + x, 0) - 1) < 1e-12);
  t.every("weights are long-only", cloud, (p) => p.weights.every((x) => x >= 0));
  t.near(
    "uniform on the simplex: mean weight is 1/3",
    mean(cloud.map((p) => p.weights[0])),
    1 / 3,
    0.01
  );
  t.every(
    "each point's μ and σ match its own weights",
    cloud.slice(0, 200),
    (p) =>
      Math.abs(p.mu - P.portfolioReturn(p.weights, mus)) < 1e-12 &&
      Math.abs(p.vol - P.portfolioVol(p.weights, cov3)) < 1e-12
  );

  const mv = P.minVariance(cloud);
  t.ok("minVariance really is the lowest-vol point", cloud.every((p) => p.vol >= mv.vol - 1e-15));
  const ms = P.maxSharpe(cloud, 0.03);
  const msSharpe = P.sharpe(ms.mu, ms.vol, 0.03);
  t.ok(
    "maxSharpe really is the highest-Sharpe point",
    cloud.every((p) => P.sharpe(p.mu, p.vol, 0.03) <= msSharpe + 1e-15)
  );

  const frontier = P.efficientFrontier(cloud);
  t.ok("the frontier is not empty", frontier.length > 2, `${frontier.length} points`);
  t.every(
    "the frontier rises to the right (σ and μ both increase)",
    frontier.slice(1),
    (p, i) => p.vol >= frontier[i].vol && p.mu > frontier[i].mu
  );
  t.near("the frontier starts at the minimum-variance point", frontier[0].vol, mv.vol, 1e-12);
  t.every(
    "every frontier point is a real portfolio from the cloud",
    frontier,
    (f) => cloud.some((p) => p.vol === f.vol && p.mu === f.mu)
  );
  t.every(
    "no cloud point beats the frontier (nothing above and to the left)",
    cloud,
    (p) => {
      // The best μ available at or below this point's σ must be ≥ its own μ.
      let best = -Infinity;
      for (const f of frontier) if (f.vol <= p.vol + 1e-15 && f.mu > best) best = f.mu;
      return best >= p.mu - 1e-9;
    }
  );

  // -------------------------------------------------------------------------
  t.group("Monte Carlo price paths");

  // The site's convention, pinned: μ is the continuously-compounded expected
  // return, so E[S_T] = S₀·e^{μT}; the log drift carries the −σ²/2 Itô term.
  const noVol = P.simulateAssetPaths([0.07], [0], [[1]], 10, 12, 1, 100);
  t.eq("zero volatility gives one path of 121 monthly points", noVol.assetPaths[0].length, 121);
  t.rel(
    "zero volatility: terminal value is exactly 100·e^{0.07×10}",
    noVol.assetPaths[0][120],
    100 * Math.exp(0.7),
    1e-12
  );

  const many = P.simulateAssetPaths([0.08], [0.2], [[1]], 1, 252, 5, 100);
  t.eq("steps = years × stepsPerYear", many.steps, 252);
  t.finite("price paths contain no NaN", many.assetPaths);
  t.every("prices stay positive (geometric, never crosses zero)", many.assetPaths[0], (v) => v > 0);

  // Terminal distribution of GBM after 1 year, σ = 0.3, μ = 0.08:
  //   E[S_T] = 100·e^{0.08} = 108.33 and median = 100·e^{0.08−0.045} = 103.56
  const terminals = [];
  for (let r = 0; r < 4000; r++) {
    const s = P.simulateAssetPaths([0.08], [0.3], [[1]], 1, 52, 1000 + r, 100);
    terminals.push(s.assetPaths[0][52]);
  }
  terminals.sort((a, b) => a - b);
  const median = terminals[Math.floor(terminals.length / 2)];
  t.rel("GBM mean terminal ≈ 100·e^{μT}", mean(terminals), 100 * Math.exp(0.08), 0.02);
  t.rel("GBM median terminal ≈ 100·e^{(μ−σ²/2)T}", median, 100 * Math.exp(0.08 - 0.045), 0.02);
  t.ok(
    "volatility drag: the median path lags the mean",
    median < mean(terminals),
    `median ${median.toFixed(2)} < mean ${mean(terminals).toFixed(2)}`
  );

  // Rebalanced portfolio path, hand-worked:
  //   t=1: 0.5(+10%) + 0.5(−10%) = 0      → 100
  //   t=2: 0.5(99/110−1) + 0.5(108/90−1) = 0.05 → 105
  const hand = P.rebalancedPortfolioPath(
    [
      [100, 110, 99],
      [100, 90, 108],
    ],
    [0.5, 0.5],
    100
  );
  t.near("rebalanced path, step 1 (hand-worked)", hand[1], 100, 1e-12);
  t.near("rebalanced path, step 2 (hand-worked)", hand[2], 105, 1e-12);

  const single = P.simulateAssetPaths([0.05], [0.15], [[1]], 3, 12, 77, 100);
  const asPortfolio = P.rebalancedPortfolioPath(single.assetPaths, [1], 100);
  t.every(
    "a one-asset portfolio is that asset",
    asPortfolio,
    (v, i) => Math.abs(v - single.assetPaths[0][i]) < 1e-9
  );

  const fan = P.simulatePortfolioFan([0.07, 0.03], [0.18, 0.06], P.cholesky([[1, 0.2], [0.2, 1]]), [0.6, 0.4], 10, 12, 5, 3);
  t.eq("the fan has one path per run", fan.length, 5);
  t.ok("fan paths differ from one another", new Set(fan.map((p) => p[p.length - 1])).size === 5);

  const stats = P.simulateOutcomeStats(
    [0.07, 0.03],
    [0.18, 0.06],
    P.cholesky([[1, 0.2], [0.2, 1]]),
    [0.6, 0.4],
    10,
    12,
    600,
    5
  );
  t.eq("one terminal value per run", stats.terminals.length, 600);
  t.range("probability of loss is a probability", stats.probLoss, 0, 1);
  t.every("drawdowns are fractions in [0,1)", stats.drawdowns, (d) => d >= 0 && d < 1);
  t.eq(
    "probLoss counts exactly the runs that ended below the start",
    stats.probLoss,
    stats.terminals.filter((x) => x < 100).length / 600
  );

  const calm = P.simulateOutcomeStats([0.07], [0.05], [[1]], [1], 10, 12, 400, 9);
  const wild = P.simulateOutcomeStats([0.07], [0.35], [[1]], [1], 10, 12, 400, 9);
  t.ok(
    "more volatility means more losing runs",
    wild.probLoss > calm.probLoss,
    `${(wild.probLoss * 100).toFixed(1)}% vs ${(calm.probLoss * 100).toFixed(1)}%`
  );
  t.ok(
    "more volatility means deeper drawdowns",
    mean(wild.drawdowns) > mean(calm.drawdowns),
    `${mean(wild.drawdowns).toFixed(3)} vs ${mean(calm.drawdowns).toFixed(3)}`
  );

  // -------------------------------------------------------------------------
  t.group("mean-reverting series (the waveform lab)");

  const ou = P.simulateOU([0.3, 0.2], P.cholesky([[1, 0.6], [0.6, 1]]), 40000, 13, 0.07);
  t.near("OU series 1 keeps its stationary σ", sd(ou[0]), 0.3, 0.02);
  t.near("OU series 2 keeps its stationary σ", sd(ou[1]), 0.2, 0.015);
  t.near("OU series are centered on zero", mean(ou[0]), 0, 0.02);
  t.near(
    "OU lag-1 autocorrelation is 1 − θ",
    corr(ou[0].slice(0, -1), ou[0].slice(1)),
    1 - 0.07,
    0.02
  );
  t.near("OU cross-correlation matches the matrix", corr(ou[0], ou[1]), 0.6, 0.02);

  // -------------------------------------------------------------------------
  t.group("percentiles");

  t.near("median of [1,2,3,4] is 2.5", P.percentile([1, 2, 3, 4], 0.5), 2.5, 1e-12);
  t.near("p25 of [1,2,3,4] interpolates to 1.75", P.percentile([1, 2, 3, 4], 0.25), 1.75, 1e-12);
  t.near("p0 is the minimum", P.percentile([5, 1, 3], 0), 1, 1e-12);
  t.near("p100 is the maximum", P.percentile([5, 1, 3], 1), 5, 1e-12);
  t.near("percentile does not care about input order", P.percentile([4, 1, 3, 2], 0.5), 2.5, 1e-12);
  t.near("p outside [0,1] is clamped", P.percentile([1, 2, 3, 4], 2), 4, 1e-12);
  t.eq("percentile of an empty array returns 0", P.percentile([], 0.5), 0);
  const before = [4, 1, 3, 2];
  P.percentile(before, 0.5);
  t.ok("percentile does not sort its caller's array", JSON.stringify(before) === "[4,1,3,2]");

  // -------------------------------------------------------------------------
  t.group("two assets in closed form (the diversification hero)");

  // σ = (0.2, 0.1), μ = (0.10, 0.05), ρ = 0.3, w = 0.6, worked by hand:
  //   σp² = 0.36(0.04) + 0.16(0.01) + 2(0.6)(0.4)(0.3)(0.2)(0.1) = 0.01888
  const p2 = P.twoAssetPoint(0.6, 0.1, 0.05, 0.2, 0.1, 0.3);
  t.near("two-asset return is the weighted average: 0.6(10%) + 0.4(5%)", p2.mu, 0.08, 1e-12);
  t.near("two-asset volatility is √0.01888", p2.vol, Math.sqrt(0.01888), 1e-12);
  const terms = P.twoAssetVarianceTerms(0.6, 0.2, 0.1, 0.3);
  t.near("variance terms: w₁²σ₁² = 0.0144", terms.own1, 0.0144, 1e-12);
  t.near("variance terms: w₂²σ₂² = 0.0016", terms.own2, 0.0016, 1e-12);
  t.near("variance terms: 2w₁w₂ρσ₁σ₂ = 0.00288", terms.cross, 0.00288, 1e-12);
  t.ok("the cross term is negative when ρ < 0, and only then",
    P.twoAssetVarianceTerms(0.5, 0.2, 0.1, -0.4).cross < 0 && P.twoAssetVarianceTerms(0.5, 0.2, 0.1, 0.4).cross > 0);
  t.near("at ρ = +1 volatility is exactly the weighted average (no free lunch)",
    P.twoAssetPoint(0.3, 0.1, 0.05, 0.2, 0.1, 1).vol, 0.3 * 0.2 + 0.7 * 0.1, 1e-12);

  // Minimum-variance weight, hand-worked: den = 0.04 + 0.01 − 2(0.3)(0.02) = 0.038,
  // num = 0.01 − 0.3(0.02) = 0.004, so w* = 0.004 / 0.038.
  const wStar = P.twoAssetMinVarWeight(0.2, 0.1, 0.3);
  t.near("min-variance weight is 0.004 / 0.038", wStar, 0.004 / 0.038, 1e-12);
  // Independent of the formula: the slope of variance in w is ~0 there.
  const varAt = (w) => P.twoAssetPoint(w, 0.1, 0.05, 0.2, 0.1, 0.3).vol ** 2;
  t.near("…and variance is flat there (numerical derivative ≈ 0)", (varAt(wStar + 1e-6) - varAt(wStar - 1e-6)) / 2e-6, 0, 1e-8);
  t.ok("…and it is a minimum, not a maximum", varAt(wStar) < varAt(wStar + 0.05) && varAt(wStar) < varAt(wStar - 0.05));
  t.near("at ρ = −1 the weight σ₂/(σ₁+σ₂) cancels risk to zero",
    P.twoAssetPoint(0.1 / 0.3, 0.1, 0.05, 0.2, 0.1, -1).vol, 0, 1e-9);
  t.near("…and that is the min-variance weight the formula gives at ρ = −1",
    P.twoAssetMinVarWeight(0.2, 0.1, -1), 0.1 / 0.3, 1e-12);
  t.eq("at ρ = +1 with unequal risks, long-only min variance is all in the safer asset",
    P.twoAssetMinVarWeight(0.2, 0.1, 1), 0);

  // -------------------------------------------------------------------------
  t.group("linear solver");

  const lin = P.solveLinear([[2, 1, -1], [-3, -1, 2], [-2, 1, 2]], [8, -11, -3]);
  t.ok("solves the textbook 3×3 system to (2, 3, −1)",
    lin && Math.abs(lin[0] - 2) < 1e-12 && Math.abs(lin[1] - 3) < 1e-12 && Math.abs(lin[2] + 1) < 1e-12, JSON.stringify(lin));
  t.eq("a singular matrix returns null", P.solveLinear([[1, 2], [2, 4]], [1, 2]), null);

  // -------------------------------------------------------------------------
  t.group("the exact long-only frontier, against closed forms and invariants");

  // Two assets: the return pins the weight, so every frontier point must sit on
  // the closed-form curve at w = (t − μ₂)/(μ₁ − μ₂).
  const cov2 = P.covarianceMatrix([[1, 0.3], [0.3, 1]], [0.2, 0.1]);
  const F2 = P.exactFrontier([0.1, 0.05], cov2, 40);
  t.near("2-asset global min variance matches the closed-form weight", F2.minVar.weights[0], wStar, 1e-9);
  t.every("2-asset frontier points lie on the closed-form curve", F2.efficient, (p) => {
    const w = (p.mu - 0.05) / 0.05;
    return Math.abs(p.vol - P.twoAssetPoint(w, 0.1, 0.05, 0.2, 0.1, 0.3).vol) < 1e-9;
  });

  // Real six-asset statistics: the dataset the frontier lab draws.
  const { assetStats } = await data("asset-stats");
  const ids = ["us-stocks", "small-cap-value", "corporate-bonds", "treasuries", "tbills", "gold"];
  const rMus = ids.map((id) => assetStats.assets[id].mu);
  const sig = ids.map((id) => assetStats.assets[id].sigma);
  const Creal = ids.map((a) => ids.map((b) => assetStats.correlation[a][b]));
  const covR = P.covarianceMatrix(Creal, sig);
  const F = P.exactFrontier(rMus, covR, 50);

  t.every("frontier weights are long-only and sum to 1", F.efficient.concat(F.inefficient), (p) =>
    p.weights.every((w) => w >= 0) && Math.abs(p.weights.reduce((s, w) => s + w, 0) - 1) < 1e-9);
  t.every("each point's stated return and risk match its weights", F.efficient, (p) =>
    Math.abs(P.portfolioReturn(p.weights, rMus) - p.mu) < 1e-12 && Math.abs(P.portfolioVol(p.weights, covR) - p.vol) < 1e-12);
  t.ok("the global minimum is no riskier than the safest single asset", F.minVar.vol <= Math.min(...sig) + 1e-12,
    `${F.minVar.vol} vs ${Math.min(...sig)}`);
  t.every("the efficient branch climbs: more risk always buys more return", F.efficient.slice(1), (p, i) =>
    p.mu > F.efficient[i].mu && p.vol >= F.efficient[i].vol - 1e-12);
  t.near("the efficient branch ends at the highest-return asset", F.efficient.at(-1).mu, Math.max(...rMus), 1e-12);

  // The invariant that defines "efficient", independent of how it was found:
  // no long-only portfolio, however chosen, lands above the frontier.
  const rCloud = P.randomPortfolios(rMus, covR, 20000, 424242);
  const muAtVol = (v) => {
    // Upper-branch return at risk v, by interpolation on a dense frontier.
    const e = F.efficient;
    if (v <= e[0].vol) return e[0].mu;
    for (let k = 1; k < e.length; k++) {
      if (v <= e[k].vol) return e[k - 1].mu + ((e[k].mu - e[k - 1].mu) * (v - e[k - 1].vol)) / (e[k].vol - e[k - 1].vol);
    }
    return e.at(-1).mu;
  };
  // Interpolating between frontier points cuts the (concave) curve's chord, so
  // allow the chord's sag; the dense 50-point grid keeps that well under 0.05pp.
  t.every("no random long-only portfolio sits above the frontier (20,000 tried)", rCloud, (p) => p.mu <= muAtVol(p.vol) + 5e-4);
  t.every("no random portfolio is less risky than the frontier at its return", rCloud.slice(0, 400), (p) =>
    p.vol >= P.minVariancePortfolio(rMus, covR, p.mu).vol - 1e-12);

  // Optimality certificate (KKT). At a true minimum, the marginal variance
  // (Σw)ᵢ of every held asset equals λ + γμᵢ for one pair (λ, γ), and no unheld
  // asset would lower variance if added: (Σw)ᵢ ≥ λ + γμᵢ. This is a property of
  // the optimum, not of the algorithm that found it.
  const kkt = (p) => {
    const g = covR.map((row) => row.reduce((s, c, j) => s + c * p.weights[j], 0));
    const held = p.weights.map((w, i) => (w > 1e-7 ? i : -1)).filter((i) => i >= 0);
    if (held.length < 2) return true;
    const [i, j] = held;
    const gam = (g[i] - g[j]) / (rMus[i] - rMus[j]);
    const lam = g[i] - gam * rMus[i];
    const heldOk = held.every((k) => Math.abs(g[k] - (lam + gam * rMus[k])) < 1e-9);
    const unheldOk = p.weights.every((w, k) => w > 1e-7 || g[k] >= lam + gam * rMus[k] - 1e-9);
    return heldOk && unheldOk && gam >= -1e-9;
  };
  t.every("every interior efficient point satisfies the KKT optimality conditions", F.efficient.slice(1, -1), kkt);

  const above = P.efficientAtVol(rMus, covR, 0.12, F.minVar);
  t.near("efficientAtVol lands on the requested risk", above.vol, 0.12, 1e-6);
  t.ok("…and nothing on the frontier at that risk pays more", F.efficient.every((p) => p.vol > 0.12 + 1e-6 || p.mu <= above.mu + 1e-9));
  t.eq("efficientAtVol refuses a risk left of the minimum-variance point", P.efficientAtVol(rMus, covR, F.minVar.vol / 2, F.minVar), null);

  // -------------------------------------------------------------------------
  t.group("resampled histories (how sure is the frontier?)");

  // The spread of a 98-year sample mean must be the standard error σ/√T:
  // a textbook result that knows nothing about this code.
  const T = 98;
  const draws = P.resampledMoments(rMus, covR, T, 1500, 77);
  const stockMeans = draws.map((d) => d.mus[0]);
  t.near("resampled stock means center on the true mean", mean(stockMeans), rMus[0], 0.003);
  t.rel("their spread is the standard error σ/√T", sd(stockMeans), sig[0] / Math.sqrt(T), 0.06);
  t.rel("resampled stock volatility centers on the true σ", mean(draws.map((d) => Math.sqrt(d.cov[0][0]))), sig[0], 0.02);

  // -------------------------------------------------------------------------
  t.group("a safe asset: the capital market line and the tangency portfolio");

  // Riskless mixes are linear in the share held: worked by hand.
  const mix = P.riskFreeMix(0.6, 0.03, { mu: 0.09, vol: 0.15 });
  t.near("60% in a 9%/15% portfolio, 40% at 3%: return 6.6%", mix.mu, 0.066, 1e-12);
  t.near("…and risk exactly 60% of 15%, i.e. 9%", mix.vol, 0.09, 1e-12);

  // Two assets, worked by hand from the closed form
  //   w₁ = (e₁σ₂² − e₂ρσ₁σ₂) / (e₁σ₂² + e₂σ₁² − (e₁+e₂)ρσ₁σ₂),  e = μ − rf.
  // σ 0.2/0.1, μ 0.10/0.05, ρ 0.3, rf 0.02: 0.00062 / 0.00134.
  const T2 = P.tangencyPortfolio([0.1, 0.05], cov2, 0.02);
  t.near("2-asset tangency weight matches the closed form 0.00062/0.00134", T2.weights[0], 0.00062 / 0.00134, 1e-9);
  t.ok("…and no 2-asset mix on a fine grid has a steeper line", Array.from({ length: 1001 }, (_, k) => k / 1000).every((w) => {
    const q = P.twoAssetPoint(w, 0.1, 0.05, 0.2, 0.1, 0.3);
    return P.sharpe(q.mu, q.vol, 0.02) <= P.sharpe(T2.mu, T2.vol, 0.02) + 1e-12;
  }));
  t.eq("no tangency when nothing beats the safe rate", P.tangencyPortfolio([0.01, 0.015], cov2, 0.02), null);

  // Real data, as the lesson's safe-asset lab uses it: T-bills become the
  // riskless rate and the other five assets are the risky menu.
  const rf = assetStats.assets.tbills.mu;
  const keep = ids.map((id, i) => (id === "tbills" ? -1 : i)).filter((i) => i >= 0);
  const kMus = keep.map((i) => rMus[i]);
  const kCov = keep.map((i) => keep.map((j) => covR[i][j]));
  const TR = P.tangencyPortfolio(kMus, kCov, rf);
  const sT = P.sharpe(TR.mu, TR.vol, rf);
  t.near("tangency weights are long-only and sum to 1", TR.weights.reduce((s, w) => s + w, 0), 1, 1e-12);
  t.ok("…with no negative weight", TR.weights.every((w) => w >= 0));

  // Invariant 1: no sampled portfolio has a steeper line from the safe rate.
  const kCloud = P.randomPortfolios(kMus, kCov, 20000, 4242);
  t.ok("none of 20,000 random portfolios has a higher Sharpe ratio", kCloud.every((p) => P.sharpe(p.mu, p.vol, rf) <= sT + 1e-9));

  // Invariant 2: the line touches the frontier and never runs below it, which
  // is what "tangent" means and holds whatever the solver does.
  const KF = P.exactFrontier(kMus, kCov, 80);
  t.every("the capital market line lies on or above every frontier point", [...KF.efficient, ...KF.inefficient], (p) => p.mu <= rf + sT * p.vol + 1e-9);
  t.near("…and the tangency portfolio sits on the frontier itself", P.minVariancePortfolio(kMus, kCov, TR.mu).vol, TR.vol, 1e-9);

  // Invariant 3: KKT for max Sharpe, long-only. With λ = wᵀe / wᵀΣw, every
  // held asset has e_i = λ(Σw)_i and every unheld one e_i ≤ λ(Σw)_i.
  const ex = kMus.map((m) => m - rf);
  const g = kCov.map((row) => row.reduce((s, c, j) => s + c * TR.weights[j], 0));
  const lamT = TR.weights.reduce((s, w, i) => s + w * ex[i], 0) / TR.weights.reduce((s, w, i) => s + w * g[i], 0);
  t.every("held assets satisfy e_i = λ(Σw)_i", TR.weights.map((w, i) => [w, i]).filter(([w]) => w > 1e-7), ([, i]) => Math.abs(ex[i] - lamT * g[i]) < 1e-9);
  t.every("unheld assets satisfy e_i ≤ λ(Σw)_i", TR.weights.map((w, i) => [w, i]).filter(([w]) => w <= 1e-7), ([, i]) => ex[i] <= lamT * g[i] + 1e-9);
  t.group("if correlations rose (the Part 5 recap's what-if)");
  // statsFor(ids, s) moves every correlation the fraction s of the way to +1.
  // Each check below follows from the model, not from the code.
  const FA = await load("src/data/frontier-assets.ts");
  const rIds = ["us-stocks", "treasuries", "gold"];
  const corrOf = (cov, i, j) => cov[i][j] / Math.sqrt(cov[i][i] * cov[j][j]);
  const half = FA.statsFor(rIds, 0.5);
  t.every("at s = 0.5 every correlation is halfway to +1, (ρ + 1) / 2", [[0, 1], [0, 2], [1, 2]], ([i, j]) =>
    Math.abs(corrOf(half.cov, i, j) - (FA.histCorr(rIds[i], rIds[j]) + 1) / 2) < 1e-12);
  t.ok("means and volatilities are untouched", half.mus.every((m, i) => m === FA.FRONTIER_ASSETS[rIds[i]].mu) &&
    half.sigmas.every((v, i) => Math.abs(Math.sqrt(half.cov[i][i]) - v) < 1e-12));
  t.ok("s outside [0, 1] is clamped", FA.statsFor(rIds, 2).cov[0][1] === FA.statsFor(rIds, 1).cov[0][1] &&
    FA.statsFor(rIds, -1).cov[0][1] === FA.statsFor(rIds, 0).cov[0][1]);
  // At exactly s = 1 the matrix is singular and only one-asset portfolios
  // solve, so the recap stops at 0.99 (its MAX_S) and so does this grid.
  const grid = [0, 0.1, 0.25, 0.5, 0.75, 0.9, 0.95, 0.99];
  // (1−s)C + sJ mixes two valid correlation matrices, so it stays positive
  // semidefinite; strictly definite below s = 1, where Cholesky must succeed.
  // The library's cholesky floors a non-positive pivot instead of failing, so
  // the test is that L·Lᵀ rebuilds the matrix: a floored pivot would not.
  t.every("the blended covariance stays positive definite for s < 1 (L·Lᵀ rebuilds it)", grid, (v) => {
    const C = FA.statsFor(rIds, v).cov;
    const L = P.cholesky(C);
    return C.every((row, i) => row.every((c, j) => Math.abs(L[i].reduce((acc, l, k) => acc + l * L[j][k], 0) - c) < 1e-12));
  });
  // For any long-only w, σ²(w; s) = (1−s)·wᵀΣw + s·(wᵀσ)², and (wᵀσ)² ≥ wᵀΣw
  // because no correlation exceeds 1. So every portfolio's risk rises with s,
  // and so must the minimum risk and fall the best return at a fixed risk.
  const curves = grid.map((v) => {
    const st = FA.statsFor(rIds, v);
    const Fv = P.exactFrontier(st.mus, st.cov, 40);
    return { mv: Fv.minVar, at12: P.efficientAtVol(st.mus, st.cov, 0.12, Fv.minVar) };
  });
  t.every("least reachable risk never falls as correlations rise", curves.slice(1), (c, k) => c.mv.vol >= curves[k].mv.vol - 1e-12);
  t.every("best return at 12% risk never rises as correlations rise", curves.slice(1), (c, k) => c.at12.mu <= curves[k].at12.mu + 1e-9);
  // At s = 1 a long-only portfolio's risk is the weighted average of its
  // assets' risks, so nothing is safer than the least volatile asset alone.
  const tIdx = rIds.indexOf("treasuries");
  const st1 = FA.statsFor(rIds, 1);
  const mv1 = P.minVariancePortfolio(st1.mus, st1.cov, null);
  t.near("at s = 1 the least-risk portfolio is the least volatile asset, alone", mv1.weights[tIdx], 1, 1e-9);
  t.near("…with exactly that asset's volatility", mv1.vol, FA.FRONTIER_ASSETS.treasuries.sigma, 1e-9);
  // …and the efficient set closes in on the straight chord from Treasuries to
  // stocks (gold sits below it). At 12% risk the chord's return is read off
  // the line between the two points. At s = 0.99 the curve's remaining bow is
  // about w(1−w)σ₁σ₂(1−ρ')/σ in risk, under 0.1 point here, so it must sit
  // above the chord by less than that, and above it, never below.
  const [st0, tr0] = [FA.FRONTIER_ASSETS["us-stocks"], FA.FRONTIER_ASSETS.treasuries];
  const chord = tr0.mu + ((0.12 - tr0.sigma) / (st0.sigma - tr0.sigma)) * (st0.mu - tr0.mu);
  const gap99 = curves[curves.length - 1].at12.mu - chord;
  t.ok("at s = 0.99, return at 12% risk is within 0.1 point above the Treasuries–stocks chord", gap99 >= -1e-12 && gap99 < 0.001);
  t.every("…and the gap over the chord shrinks as correlations rise", curves.slice(1), (c, k) => c.at12.mu - chord <= curves[k].at12.mu - chord + 1e-9);
});
