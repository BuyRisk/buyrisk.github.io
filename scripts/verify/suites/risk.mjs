/**
 * The two labs that carry the site's thesis: how many stocks it takes before
 * company-specific risk stops mattering (StockCountLab) and the regression that
 * splits a return into market exposure and the rest (CapmLab).
 *
 * The diversification formula σ√(ρ + (1−ρ)/n) is checked three ways: against
 * the general covariance machinery in src/lib/portfolio.ts, against its own
 * limits, and against the simulated series the lab actually draws on screen.
 * The regression is checked against a hand-computed least-squares fit and
 * against samples whose true beta is known because the suite generated them.
 */
import { suite } from "../harness.mjs";
import { load, lib } from "../load.mjs";

const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;
const sd = (a) => {
  const m = mean(a);
  return Math.sqrt(a.reduce((s, x) => s + (x - m) * (x - m), 0) / (a.length - 1));
};
const corr = (a, b) => {
  const ma = mean(a);
  const mb = mean(b);
  let sab = 0;
  let saa = 0;
  let sbb = 0;
  for (let i = 0; i < a.length; i++) {
    sab += (a[i] - ma) * (b[i] - mb);
    saa += (a[i] - ma) ** 2;
    sbb += (b[i] - mb) ** 2;
  }
  return sab / Math.sqrt(saa * sbb);
};

suite("risk", async (t) => {
  const SC = await load("src/components/StockCountLab.tsx");
  const Capm = await load("src/components/CapmLab.tsx");
  const P = await lib("portfolio");

  // -------------------------------------------------------------------------
  t.group("the diversification formula");

  t.near("one stock is its own volatility", SC.portVol(0.3, 0.2, 1), 0.3, 1e-12);
  t.near("with ρ = 1, more names change nothing", SC.portVol(0.3, 1, 50), 0.3, 1e-12);
  t.near("with ρ = 0, 100 names give σ/10", SC.portVol(0.3, 0, 100), 0.03, 1e-12);
  t.near("the floor is σ√ρ", SC.portVol(0.3, 0.25, 1e9), 0.3 * 0.5, 1e-6);

  // The same number, computed the long way: an equicorrelated covariance matrix
  // through the general portfolio machinery.
  for (const n of [2, 3, 5, 8, 20]) {
    const sigma = 0.3;
    const rho = 0.2;
    const cov = Array.from({ length: n }, (_, i) =>
      Array.from({ length: n }, (_, j) => (i === j ? sigma * sigma : rho * sigma * sigma))
    );
    t.rel(
      `n = ${n}: the shortcut matches the full covariance sum`,
      SC.portVol(sigma, rho, n),
      P.portfolioVol(Array(n).fill(1 / n), cov),
      1e-12
    );
  }

  // The shape of the curve is the lesson: most of the benefit arrives early,
  // and it stops at a floor that no number of holdings removes.
  const curve = Array.from({ length: 50 }, (_, i) => SC.portVol(0.3, 0.2, i + 1));
  t.every("adding a stock never raises risk", curve.slice(1), (v, i) => v <= curve[i] + 1e-15);
  t.every(
    "each extra stock helps less than the one before",
    curve.slice(2),
    (v, i) => curve[i] - curve[i + 1] >= v - curve[i + 1] - 1e-15
  );
  t.ok(
    "the first ten names do most of the work",
    (curve[0] - curve[9]) / (curve[0] - 0.3 * Math.sqrt(0.2)) > 0.8,
    `${(((curve[0] - curve[9]) / (curve[0] - 0.3 * Math.sqrt(0.2))) * 100).toFixed(0)}% of the available reduction`
  );
  t.ok(
    "fifty names still sit above the floor",
    curve[49] > 0.3 * Math.sqrt(0.2),
    `${curve[49].toFixed(4)} vs ${(0.3 * Math.sqrt(0.2)).toFixed(4)}`
  );

  // -------------------------------------------------------------------------
  t.group("the simulated series behind the picture");

  const series = SC.simulateStocks(12, 0.3, 0.2, 20000, 99);
  t.eq("one series per stock", series.length, 12);
  t.eq("each series has the requested length", series[0].length, 20000);
  t.finite("no NaN in the simulated series", series[0]);
  t.near("each series carries the requested volatility", sd(series[3]), 0.3, 0.02);
  t.near("series are centered on zero", mean(series[3]), 0, 0.02);
  // Averaged over all 66 pairs: a single pair of autocorrelated series carries
  // enough sampling noise (±0.03) to make a one-pair check flaky.
  const pairCorrs = [];
  for (let i = 0; i < series.length; i++) {
    for (let j = i + 1; j < series.length; j++) pairCorrs.push(corr(series[i], series[j]));
  }
  t.near("pairs carry the requested correlation", mean(pairCorrs), 0.2, 0.025);
  t.every("no pair is wildly off", pairCorrs, (c) => c > 0.1 && c < 0.3);

  // The equal-weight average of the twelve must land on the formula's number.
  const avg = Array.from({ length: 20000 }, (_, k) => mean(series.map((s) => s[k])));
  t.rel("the simulated portfolio matches the formula", sd(avg), SC.portVol(0.3, 0.2, 12), 0.05);

  const repeat = SC.simulateStocks(3, 0.3, 0.2, 500, 99);
  t.ok("the same seed replays the same series", JSON.stringify(repeat) === JSON.stringify(SC.simulateStocks(3, 0.3, 0.2, 500, 99)));
  t.ok("ρ = 0 leaves the series uncorrelated", Math.abs(corr(...SC.simulateStocks(2, 0.3, 0, 20000, 5))) < 0.03);
  t.ok(
    "ρ near 1 makes them move together",
    corr(...SC.simulateStocks(2, 0.3, 0.95, 20000, 5)) > 0.9
  );

  // -------------------------------------------------------------------------
  t.group("the market regression");

  // Hand-computed least squares on (1,2) (2,4) (3,5) (4,8):
  //   means 2.5 / 4.75; Σdxdy = 9.5; Σdx² = 5 → β = 1.9, α = 0
  //   Σdy² = 18.75 → R² = 9.5² / (5 × 18.75) = 0.962667
  const pts = [
    { m: 1, a: 2 },
    { m: 2, a: 4 },
    { m: 3, a: 5 },
    { m: 4, a: 8 },
  ];
  const fit = Capm.ols(pts);
  t.near("beta (hand-worked)", fit.beta, 1.9, 1e-12);
  t.near("alpha (hand-worked)", fit.alpha, 0, 1e-12);
  t.near("R² (hand-worked)", fit.r2, 9.5 ** 2 / (5 * 18.75), 1e-12);

  t.eq("a single point cannot be fitted", Capm.ols([{ m: 1, a: 1 }]).beta, 0);
  t.eq("an empty sample is not a crash", Capm.ols([]).r2, 0);
  t.eq(
    "a vertical sample (no market variation) gives beta 0, not infinity",
    Capm.ols([{ m: 2, a: 1 }, { m: 2, a: 5 }]).beta,
    0
  );
  const shifted = Capm.ols(pts.map((p) => ({ m: p.m, a: p.a + 3 })));
  t.near("adding a constant moves alpha, not beta", shifted.beta, fit.beta, 1e-12);
  t.near("…by exactly that constant", shifted.alpha - fit.alpha, 3, 1e-12);
  t.range("R² is a fraction", fit.r2, 0, 1);

  // A sample drawn with a known beta must come back with it.
  const clean = Capm.simulateSample(1.4, 0.02, 0, 0.18, 400, 7);
  const cleanFit = Capm.ols(clean);
  t.near("with no idiosyncratic noise, beta is exact", cleanFit.beta, 1.4, 1e-9);
  t.near("…and so is alpha", cleanFit.alpha, 0.02, 1e-9);
  t.near("…and R² is 1", cleanFit.r2, 1, 1e-9);

  const noisy = Capm.ols(Capm.simulateSample(0.8, 0, 0.12, 0.18, 6000, 21));
  t.near("beta survives the noise", noisy.beta, 0.8, 0.03);
  t.near("alpha is still zero on average", noisy.alpha, 0, 0.01);
  t.ok("…but R² is no longer 1", noisy.r2 < 0.95, `R² = ${noisy.r2.toFixed(3)}`);

  // R² must equal the share of variance the market explains:
  //   β²σ_M² / (β²σ_M² + idio²)
  const beta = 1.2;
  const sigM = 0.18;
  const idio = 0.15;
  const predicted = (beta * sigM) ** 2 / ((beta * sigM) ** 2 + idio ** 2);
  const measured = Capm.ols(Capm.simulateSample(beta, 0, idio, sigM, 20000, 33)).r2;
  t.near("R² is the share of variance the market explains", measured, predicted, 0.02);
  t.ok(
    "…so most of a single stock's movement is its own",
    predicted < 0.7,
    `the market explains ${(predicted * 100).toFixed(0)}%`
  );

  const sample = Capm.simulateSample(1, 0, 0.1, 0.2, 500, 3);
  t.eq("the sample has the requested size", sample.length, 500);
  t.ok("the same seed replays the sample", JSON.stringify(sample) === JSON.stringify(Capm.simulateSample(1, 0, 0.1, 0.2, 500, 3)));
  t.near("market returns are centered on zero", mean(sample.map((p) => p.m)), 0, 0.02);
  t.near("…with the requested market volatility", sd(sample.map((p) => p.m)), 0.2, 0.02);
});
