/**
 * Portfolio math for the Modern Portfolio Theory lab.
 *
 * Pure and deterministic given a seed. Correlations are expressed as a full
 * correlation matrix so the tool can support both a single common "market"
 * factor (N assets) and a directly-set pairwise correlation (2-asset mode).
 * The matrix is turned into a covariance matrix for the mean-variance math and
 * Cholesky-factored to drive correlated Monte Carlo paths.
 */

export type Asset = {
  id: string;
  name: string;
  /** Expected annual return, as a decimal (0.10 = 10%). */
  mu: number;
  /** Annual volatility (standard deviation), as a decimal. */
  sigma: number;
  /** Correlation with the common market factor, in [-1, 1]. */
  marketCorr: number;
  /** Chart color (a CSS custom property or literal). */
  color: string;
  custom?: boolean;
};

const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));

// ---------------------------------------------------------------------------
// Correlation / covariance
// ---------------------------------------------------------------------------

/**
 * Correlation matrix for the current assets. With exactly two assets and a
 * `pairCorr` supplied, that value is used directly (so students can dial the
 * correlation across the full -1..+1 range). Otherwise correlations come from
 * the single market factor: corr(i, j) = marketCorr_i * marketCorr_j.
 */
export function correlationMatrix(assets: Asset[], pairCorr: number | null): number[][] {
  const n = assets.length;
  const C: number[][] = Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (_, j) => (i === j ? 1 : 0))
  );
  if (n === 2 && pairCorr != null) {
    const r = clamp(pairCorr, -0.999, 0.999);
    C[0][1] = C[1][0] = r;
    return C;
  }
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      if (i !== j) C[i][j] = clamp(assets[i].marketCorr * assets[j].marketCorr, -0.999, 0.999);
    }
  }
  return C;
}

export function covarianceMatrix(C: number[][], sigmas: number[]): number[][] {
  const n = sigmas.length;
  return Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (_, j) => C[i][j] * sigmas[i] * sigmas[j])
  );
}

/** Lower-triangular Cholesky factor L with A = L·Lᵀ (A must be PSD). */
export function cholesky(A: number[][]): number[][] {
  const n = A.length;
  const L = Array.from({ length: n }, () => new Array(n).fill(0));
  for (let i = 0; i < n; i++) {
    for (let j = 0; j <= i; j++) {
      let sum = 0;
      for (let k = 0; k < j; k++) sum += L[i][k] * L[j][k];
      if (i === j) {
        L[i][j] = Math.sqrt(Math.max(1e-12, A[i][i] - sum));
      } else {
        L[i][j] = (A[i][j] - sum) / (L[j][j] || 1e-9);
      }
    }
  }
  return L;
}

// ---------------------------------------------------------------------------
// Portfolio statistics
// ---------------------------------------------------------------------------

export function portfolioReturn(weights: number[], mus: number[]): number {
  return weights.reduce((s, w, i) => s + w * mus[i], 0);
}

export function portfolioVariance(weights: number[], cov: number[][]): number {
  let v = 0;
  for (let i = 0; i < weights.length; i++) {
    for (let j = 0; j < weights.length; j++) v += weights[i] * weights[j] * cov[i][j];
  }
  return Math.max(v, 0);
}

export function portfolioVol(weights: number[], cov: number[][]): number {
  return Math.sqrt(portfolioVariance(weights, cov));
}

/** Weighted average of individual vols: the "no diversification" benchmark. */
export function weightedAverageVol(weights: number[], sigmas: number[]): number {
  return weights.reduce((s, w, i) => s + w * sigmas[i], 0);
}

export function sharpe(mu: number, vol: number, riskFree: number): number {
  return vol <= 1e-9 ? 0 : (mu - riskFree) / vol;
}

/** Normalize raw weights to sum to 1. Falls back to equal weights. */
export function normalizeWeights(raw: number[]): number[] {
  const total = raw.reduce((s, w) => s + Math.max(0, w), 0);
  if (total <= 0) return raw.map(() => 1 / raw.length);
  return raw.map((w) => Math.max(0, w) / total);
}

// ---------------------------------------------------------------------------
// Randomness: a small seeded PRNG so runs are reproducible.
// ---------------------------------------------------------------------------

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Standard-normal generator (Box–Muller) backed by a uniform RNG. */
export function makeNormal(rng: () => number): () => number {
  let spare: number | null = null;
  return function (): number {
    if (spare !== null) {
      const s = spare;
      spare = null;
      return s;
    }
    let u = 0;
    let v = 0;
    let s = 0;
    do {
      u = rng() * 2 - 1;
      v = rng() * 2 - 1;
      s = u * u + v * v;
    } while (s === 0 || s >= 1);
    const mul = Math.sqrt((-2 * Math.log(s)) / s);
    spare = v * mul;
    return u * mul;
  };
}

// ---------------------------------------------------------------------------
// Efficient frontier: a cloud of random long-only portfolios.
// ---------------------------------------------------------------------------

export type PortfolioPoint = { weights: number[]; mu: number; vol: number };

/** Sample a weight vector uniformly from the simplex (Dirichlet(1,...,1)). */
function randomSimplex(n: number, rng: () => number): number[] {
  const w = new Array(n);
  let total = 0;
  for (let i = 0; i < n; i++) {
    const e = -Math.log(1 - rng());
    w[i] = e;
    total += e;
  }
  return w.map((x) => x / total);
}

export function randomPortfolios(
  mus: number[],
  cov: number[][],
  count: number,
  seed: number
): PortfolioPoint[] {
  const rng = mulberry32(seed);
  const points: PortfolioPoint[] = [];
  for (let k = 0; k < count; k++) {
    const weights = randomSimplex(mus.length, rng);
    points.push({
      weights,
      mu: portfolioReturn(weights, mus),
      vol: portfolioVol(weights, cov),
    });
  }
  return points;
}

export function minVariance(points: PortfolioPoint[]): PortfolioPoint {
  return points.reduce((best, p) => (p.vol < best.vol ? p : best), points[0]);
}

export function maxSharpe(points: PortfolioPoint[], riskFree: number): PortfolioPoint {
  return points.reduce(
    (best, p) =>
      sharpe(p.mu, p.vol, riskFree) > sharpe(best.mu, best.vol, riskFree) ? p : best,
    points[0]
  );
}

/**
 * The efficient part of the frontier: the upper-left boundary of the cloud,
 * from the minimum-variance point up-and-right. Returns points sorted by vol.
 */
export function efficientFrontier(points: PortfolioPoint[]): { vol: number; mu: number }[] {
  const sorted = [...points].sort((a, b) => a.vol - b.vol);
  const out: { vol: number; mu: number }[] = [];
  let maxMu = -Infinity;
  for (const p of sorted) {
    if (p.mu > maxMu + 1e-9) {
      out.push({ vol: p.vol, mu: p.mu });
      maxMu = p.mu;
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Monte Carlo simulation of correlated asset price paths + portfolio value.
// ---------------------------------------------------------------------------

/**
 * Correlated geometric-Brownian price paths for each asset. Correlated shocks
 * are produced from independent normals via z = L·ε, where L is the Cholesky
 * factor of the correlation matrix.
 */
export function simulateAssetPaths(
  mus: number[],
  sigmas: number[],
  L: number[][],
  years: number,
  stepsPerYear: number,
  seed: number,
  start = 100
): { steps: number; stepsPerYear: number; assetPaths: number[][] } {
  const n = mus.length;
  const rng = mulberry32(seed);
  const normal = makeNormal(rng);
  const steps = Math.round(years * stepsPerYear);
  const dt = 1 / stepsPerYear;
  const sqrtDt = Math.sqrt(dt);
  const assetPaths = mus.map(() => new Array(steps + 1).fill(start));
  const drift = mus.map((m, i) => (m - 0.5 * sigmas[i] * sigmas[i]) * dt);
  const eps = new Array(n);
  const z = new Array(n);

  for (let t = 1; t <= steps; t++) {
    for (let i = 0; i < n; i++) eps[i] = normal();
    for (let i = 0; i < n; i++) {
      let s = 0;
      for (let k = 0; k <= i; k++) s += L[i][k] * eps[k];
      z[i] = s;
    }
    for (let i = 0; i < n; i++) {
      const logRet = drift[i] + sigmas[i] * sqrtDt * z[i];
      assetPaths[i][t] = assetPaths[i][t - 1] * Math.exp(logRet);
    }
  }
  return { steps, stepsPerYear, assetPaths };
}

/** Value path of a continuously-rebalanced portfolio, from asset price paths. */
export function rebalancedPortfolioPath(
  assetPaths: number[][],
  weights: number[],
  start = 100
): number[] {
  if (assetPaths.length === 0) return [start];
  const steps = assetPaths[0].length - 1;
  const out = new Array(steps + 1).fill(start);
  for (let t = 1; t <= steps; t++) {
    let r = 0;
    for (let i = 0; i < assetPaths.length; i++) {
      r += weights[i] * (assetPaths[i][t] / assetPaths[i][t - 1] - 1);
    }
    out[t] = out[t - 1] * (1 + r);
  }
  return out;
}

/** A few full portfolio paths: the visible "fan" of alternate outcomes. */
export function simulatePortfolioFan(
  mus: number[],
  sigmas: number[],
  L: number[][],
  weights: number[],
  years: number,
  stepsPerYear: number,
  runs: number,
  seed: number,
  start = 100
): number[][] {
  const paths: number[][] = [];
  for (let r = 0; r < runs; r++) {
    const sim = simulateAssetPaths(mus, sigmas, L, years, stepsPerYear, seed + r * 7919, start);
    paths.push(rebalancedPortfolioPath(sim.assetPaths, weights, start));
  }
  return paths;
}

/**
 * Correlated mean-reverting (Ornstein–Uhlenbeck) series, centered at zero: the
 * noisy analog of a wave. Each series has stationary std ≈ sigma_i and the
 * cross-correlations of the correlation matrix behind L. Used to show that with
 * real randomness, diversification never cancels variance perfectly.
 */
export function simulateOU(
  sigmas: number[],
  L: number[][],
  length: number,
  seed: number,
  theta = 0.07,
  warmup = 200
): number[][] {
  const n = sigmas.length;
  const rng = mulberry32(seed);
  const normal = makeNormal(rng);
  const persist = 1 - theta;
  const shock = sigmas.map((s) => s * Math.sqrt(2 * theta - theta * theta));
  const X = new Array(n).fill(0);
  const series = sigmas.map(() => new Array(length).fill(0));
  const eps = new Array(n);
  const z = new Array(n);
  const total = warmup + length;
  for (let t = 0; t < total; t++) {
    for (let i = 0; i < n; i++) eps[i] = normal();
    for (let i = 0; i < n; i++) {
      let s = 0;
      for (let k = 0; k <= i; k++) s += L[i][k] * eps[k];
      z[i] = s;
    }
    for (let i = 0; i < n; i++) {
      X[i] = X[i] * persist + shock[i] * z[i];
      if (t >= warmup) series[i][t - warmup] = X[i];
    }
  }
  return series;
}

export type OutcomeStats = {
  terminals: number[]; // ending portfolio value per run (start = 100)
  drawdowns: number[]; // worst peak-to-trough drop per run, as a fraction
  probLoss: number; // fraction of runs ending below the starting value
};

/**
 * Many portfolio runs, summarized to terminal values and max drawdowns,
 * without keeping every full path in memory.
 */
export function simulateOutcomeStats(
  mus: number[],
  sigmas: number[],
  L: number[][],
  weights: number[],
  years: number,
  stepsPerYear: number,
  runs: number,
  seed: number,
  start = 100
): OutcomeStats {
  const terminals: number[] = [];
  const drawdowns: number[] = [];
  let losses = 0;
  for (let r = 0; r < runs; r++) {
    const sim = simulateAssetPaths(mus, sigmas, L, years, stepsPerYear, seed + r * 6113, start);
    const path = rebalancedPortfolioPath(sim.assetPaths, weights, start);
    const terminal = path[path.length - 1];
    terminals.push(terminal);
    if (terminal < start) losses++;
    let peak = path[0];
    let maxDd = 0;
    for (const v of path) {
      if (v > peak) peak = v;
      const dd = (peak - v) / peak;
      if (dd > maxDd) maxDd = dd;
    }
    drawdowns.push(maxDd);
  }
  return { terminals, drawdowns, probLoss: losses / runs };
}

/** Value at percentile p (0..1) of an array (linear interpolation). */
export function percentile(values: number[], p: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = clamp(p, 0, 1) * (sorted.length - 1);
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return sorted[lo];
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
}

// ---------------------------------------------------------------------------
// Two assets, in closed form: the diversification lesson's centerpiece.
// ---------------------------------------------------------------------------

/** Expected return and volatility of weight w in asset 1 and 1 − w in asset 2. */
export function twoAssetPoint(
  w: number,
  mu1: number,
  mu2: number,
  s1: number,
  s2: number,
  rho: number
): { mu: number; vol: number } {
  const v = w * w * s1 * s1 + (1 - w) * (1 - w) * s2 * s2 + 2 * w * (1 - w) * rho * s1 * s2;
  return { mu: w * mu1 + (1 - w) * mu2, vol: Math.sqrt(Math.max(0, v)) };
}

/**
 * The three terms of two-asset variance, σp² = w₁²σ₁² + w₂²σ₂² + 2w₁w₂ρσ₁σ₂,
 * kept separate so the page can draw them as a stacked bar. Only `cross` can be
 * negative, and it is negative exactly when ρ < 0.
 */
export function twoAssetVarianceTerms(
  w: number,
  s1: number,
  s2: number,
  rho: number
): { own1: number; own2: number; cross: number } {
  return {
    own1: w * w * s1 * s1,
    own2: (1 - w) * (1 - w) * s2 * s2,
    cross: 2 * w * (1 - w) * rho * s1 * s2,
  };
}

/**
 * Long-only minimum-variance weight in asset 1, from setting dσp²/dw = 0:
 * w* = (σ₂² − ρσ₁σ₂) / (σ₁² + σ₂² − 2ρσ₁σ₂), clamped to [0, 1]. At ρ = −1 this
 * is σ₂ / (σ₁ + σ₂), the weighting that cancels risk completely.
 */
export function twoAssetMinVarWeight(s1: number, s2: number, rho: number): number {
  const den = s1 * s1 + s2 * s2 - 2 * rho * s1 * s2;
  if (den <= 1e-14) return s1 <= s2 ? 1 : 0;
  return clamp((s2 * s2 - rho * s1 * s2) / den, 0, 1);
}

// ---------------------------------------------------------------------------
// The exact long-only efficient frontier.
//
// The random-cloud frontier above traces the upper-left edge of sampled
// portfolios, which is close but never exact. This one solves the actual
// problem: least variance for a target return, weights ≥ 0 and summing to 1.
//
// Method: the optimum's nonzero weights also solve the same problem restricted
// to those assets with only the two equality constraints, which has a closed
// form through Lagrange multipliers. So enumerate every subset of assets, solve
// each in closed form, discard any with a negative weight, and keep the least
// variance. With N ≤ 10 that is at most 1,023 tiny linear solves per target,
// and it is exact rather than iterative.
// ---------------------------------------------------------------------------

/** Solve A·x = b by Gaussian elimination with partial pivoting; null if singular. */
export function solveLinear(A: number[][], b: number[]): number[] | null {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    if (Math.abs(M[p][c]) < 1e-14) return null;
    if (p !== c) [M[p], M[c]] = [M[c], M[p]];
    for (let r = c + 1; r < n; r++) {
      const f = M[r][c] / M[c][c];
      for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k];
    }
  }
  const x = new Array(n).fill(0);
  for (let r = n - 1; r >= 0; r--) {
    let s = M[r][n];
    for (let k = r + 1; k < n; k++) s -= M[r][k] * x[k];
    x[r] = s / M[r][r];
  }
  return x;
}

export type FrontierPoint = { mu: number; vol: number; weights: number[] };

/**
 * Long-only minimum-variance portfolio hitting expected return `target`, or the
 * global minimum-variance portfolio when `target` is null. Returns null only if
 * the target lies outside the range of the assets' own expected returns.
 */
export function minVariancePortfolio(
  mus: number[],
  cov: number[][],
  target: number | null
): FrontierPoint | null {
  const n = mus.length;
  const tol = 1e-10;
  let best: FrontierPoint | null = null;
  for (let mask = 1; mask < 1 << n; mask++) {
    const S: number[] = [];
    for (let i = 0; i < n; i++) if (mask & (1 << i)) S.push(i);
    const covS = S.map((i) => S.map((j) => cov[i][j]));
    const muS = S.map((i) => mus[i]);
    const a = solveLinear(covS, S.map(() => 1));
    if (!a) continue;
    const A = a.reduce((s, x) => s + x, 0);
    let wS: number[] | null = null;
    if (target == null) {
      if (Math.abs(A) > 1e-14) wS = a.map((x) => x / A);
    } else {
      const m = solveLinear(covS, muS);
      if (!m) continue;
      const B = m.reduce((s, x) => s + x, 0);
      const C = muS.reduce((s, x, k) => s + x * m[k], 0);
      const D = A * C - B * B;
      if (Math.abs(D) < 1e-14 * Math.max(1, Math.abs(A * C))) {
        // Every asset in the subset has the same expected return (always true
        // for a single asset): feasible only if that return is the target.
        if (muS.every((x) => Math.abs(x - target) <= 1e-9) && Math.abs(A) > 1e-14) wS = a.map((x) => x / A);
      } else {
        const lam = (C - B * target) / D;
        const gam = (A * target - B) / D;
        wS = a.map((x, k) => lam * x + gam * m[k]);
      }
    }
    if (!wS || wS.some((x) => x < -tol)) continue;
    const weights = new Array(n).fill(0);
    S.forEach((i, k) => (weights[i] = Math.max(0, wS![k])));
    const vol = portfolioVol(weights, cov);
    if (!best || vol < best.vol - 1e-15) best = { mu: portfolioReturn(weights, mus), vol, weights };
  }
  return best;
}

export type ExactFrontier = {
  /** The global minimum-variance portfolio: the frontier's leftmost point. */
  minVar: FrontierPoint;
  /** Upper branch, from the minimum-variance point to the highest-return asset. */
  efficient: FrontierPoint[];
  /** Lower branch, from the lowest-return asset up to the minimum-variance point. */
  inefficient: FrontierPoint[];
};

/** The whole long-only minimum-variance frontier, split at its leftmost point. */
export function exactFrontier(mus: number[], cov: number[][], points = 60): ExactFrontier {
  const minVar = minVariancePortfolio(mus, cov, null)!;
  const muMax = Math.max(...mus);
  const muMin = Math.min(...mus);
  const sweep = (lo: number, hi: number, k: number) => {
    const out: FrontierPoint[] = [];
    for (let i = 0; i <= k; i++) {
      const t = lo + ((hi - lo) * i) / k;
      const p = i === 0 && lo === minVar.mu ? minVar : minVariancePortfolio(mus, cov, t);
      if (p) out.push(p);
    }
    return out;
  };
  const efficient = muMax - minVar.mu > 1e-12 ? sweep(minVar.mu, muMax, points) : [minVar];
  const inefficient =
    minVar.mu - muMin > 1e-12 ? sweep(muMin, minVar.mu, Math.max(8, Math.round(points / 2))) : [minVar];
  return { minVar, efficient, inefficient };
}

/**
 * The efficient portfolio with the most expected return at volatility `vol`:
 * the point directly above a portfolio on the chart. Found by bisection on the
 * target return, since volatility rises monotonically along the upper branch.
 * Null when `vol` is left of the minimum-variance point (nothing is that safe).
 */
export function efficientAtVol(
  mus: number[],
  cov: number[][],
  vol: number,
  minVar: FrontierPoint
): FrontierPoint | null {
  if (vol < minVar.vol - 1e-12) return null;
  const muMax = Math.max(...mus);
  const top = minVariancePortfolio(mus, cov, muMax)!;
  if (vol >= top.vol) return top;
  let lo = minVar.mu;
  let hi = muMax;
  let best = minVar;
  for (let k = 0; k < 50; k++) {
    const mid = (lo + hi) / 2;
    const p = minVariancePortfolio(mus, cov, mid)!;
    if (p.vol <= vol) {
      best = p;
      lo = mid;
    } else hi = mid;
  }
  return best;
}

// ---------------------------------------------------------------------------
// Adding a risk-free asset: the capital market line and the tangency portfolio.
//
// Mix a riskless asset (return rf, zero volatility) with any risky portfolio P
// and the combinations fall on a straight line: holding a fraction `a` in P
// gives return rf + a·(μP − rf) and volatility a·σP exactly, because the
// riskless part neither swings nor co-moves. The line's slope is P's Sharpe
// ratio. The steepest such line touches the frontier at one point, the
// tangency portfolio, and that line (the capital market line) beats every
// all-risky portfolio except the tangency portfolio itself.
// ---------------------------------------------------------------------------

/** A mix of the riskless asset and risky portfolio P, `a` of it in P. */
export function riskFreeMix(a: number, rf: number, p: { mu: number; vol: number }): { mu: number; vol: number } {
  return { mu: rf + a * (p.mu - rf), vol: a * p.vol };
}

/**
 * Long-only tangency portfolio: the fully invested, no-short portfolio with the
 * highest Sharpe ratio against `rf`. Null if no asset earns more than `rf`.
 *
 * Method: maximizing (μ−rf)ᵀw / √(wᵀΣw) over w ≥ 0, Σw = 1 is the same as
 * minimizing zᵀΣz subject to (μ−rf)ᵀz = 1 and z ≥ 0, then rescaling w = z/Σz.
 * On any subset S of held assets the equality-only problem has the closed form
 * z_S ∝ Σ_S⁻¹(μ−rf)_S. Enumerate subsets, keep the nonnegative solutions, and
 * take the least variance, which is exact for the same reason as
 * minVariancePortfolio above.
 */
export function tangencyPortfolio(mus: number[], cov: number[][], rf: number): FrontierPoint | null {
  const n = mus.length;
  const tol = 1e-10;
  const ex = mus.map((m) => m - rf);
  if (ex.every((e) => e <= 0)) return null;
  let best: { z: number[]; v: number } | null = null;
  for (let mask = 1; mask < 1 << n; mask++) {
    const S: number[] = [];
    for (let i = 0; i < n; i++) if (mask & (1 << i)) S.push(i);
    const covS = S.map((i) => S.map((j) => cov[i][j]));
    const exS = S.map((i) => ex[i]);
    const y = solveLinear(covS, exS);
    if (!y) continue;
    const q = exS.reduce((s, e, k) => s + e * y[k], 0); // (μ−rf)ᵀΣ⁻¹(μ−rf) on S
    if (q <= 1e-14) continue;
    const zS = y.map((v) => v / q); // scaled so (μ−rf)ᵀz = 1
    if (zS.some((v) => v < -tol)) continue;
    const v = 1 / q; // zᵀΣz at the optimum
    if (!best || v < best.v - 1e-18) {
      const z = new Array(n).fill(0);
      S.forEach((i, k) => (z[i] = Math.max(0, zS[k])));
      best = { z, v };
    }
  }
  if (!best) return null;
  const total = best.z.reduce((s, v) => s + v, 0);
  const weights = best.z.map((v) => v / total);
  return { mu: portfolioReturn(weights, mus), vol: portfolioVol(weights, cov), weights };
}

/**
 * Alternate histories for the "how sure are we?" view. Each draws `years`
 * annual returns from a multivariate normal with the given means and
 * covariance, then re-estimates the means and covariance from that sample, as
 * an analyst holding only that history would. Michaud's resampling idea: the
 * spread across these is the uncertainty hiding inside one drawn frontier.
 */
export function resampledMoments(
  mus: number[],
  cov: number[][],
  years: number,
  count: number,
  seed: number
): { mus: number[]; cov: number[][] }[] {
  const n = mus.length;
  const L = cholesky(cov);
  const normal = makeNormal(mulberry32(seed));
  const out: { mus: number[]; cov: number[][] }[] = [];
  for (let c = 0; c < count; c++) {
    const draws: number[][] = [];
    for (let t = 0; t < years; t++) {
      const eps = Array.from({ length: n }, () => normal());
      draws.push(mus.map((m, i) => m + L[i].reduce((s, l, k) => s + l * eps[k], 0)));
    }
    const mean = mus.map((_, i) => draws.reduce((s, d) => s + d[i], 0) / years);
    const cv = Array.from({ length: n }, (_, i) =>
      Array.from({ length: n }, (_, j) => draws.reduce((s, d) => s + (d[i] - mean[i]) * (d[j] - mean[j]), 0) / (years - 1))
    );
    out.push({ mus: mean, cov: cv });
  }
  return out;
}
