/**
 * The assets the diversification lesson's frontier labs draw from, and how to
 * label them. Statistics come from the generated Damodaran dataset
 * (src/data/generated/asset-stats.ts, annual US nominal returns, 1928 on);
 * this file only names, colors and orders them, and builds the covariance
 * matrix the frontier math needs.
 *
 * Two deliberate omissions and one relabel:
 *  - Damodaran's "real estate" column is a home-price index, not a REIT
 *    total return, so it would understate real estate. Left out, as on the
 *    historical-returns page.
 *  - The dataset id "small-cap-value" carries Damodaran's "US small cap
 *    (bottom decile)" column, which is small caps, not a value tilt. Labeled
 *    here by what it is.
 */
import { assetStats } from "./generated/asset-stats";
import { covarianceMatrix } from "../lib/portfolio";

export const FRONTIER_IDS = ["us-stocks", "small-cap-value", "corporate-bonds", "treasuries", "tbills", "gold"] as const;
export type FrontierId = (typeof FRONTIER_IDS)[number];

export interface FrontierAsset {
  id: FrontierId;
  /** Full label for controls and legends. */
  name: string;
  /** Short label for chart annotations. */
  short: string;
  color: string;
  mu: number;
  sigma: number;
}

const META: Record<FrontierId, { name: string; short: string; color: string }> = {
  "us-stocks": { name: "US stocks (S&P 500)", short: "Stocks", color: "var(--pl-c1)" },
  "small-cap-value": { name: "US small caps", short: "Small caps", color: "var(--pl-c2)" },
  "corporate-bonds": { name: "Corporate bonds (Baa)", short: "Corp. bonds", color: "var(--pl-c8)" },
  treasuries: { name: "10-year Treasuries", short: "Treasuries", color: "var(--pl-c6)" },
  tbills: { name: "T-bills (cash)", short: "T-bills", color: "var(--pl-c9)" },
  gold: { name: "Gold", short: "Gold", color: "var(--pl-c5)" },
};

export const FRONTIER_ASSETS: Record<FrontierId, FrontierAsset> = Object.fromEntries(
  FRONTIER_IDS.map((id) => [id, { id, ...META[id], mu: assetStats.assets[id].mu, sigma: assetStats.assets[id].sigma }])
) as Record<FrontierId, FrontierAsset>;

/** Historical correlation of two assets' annual returns. */
export const histCorr = (a: FrontierId, b: FrontierId): number => assetStats.correlation[a][b];

/**
 * Means, volatilities and covariance matrix for a chosen subset, in order.
 *
 * `towardOne` (0 to 1) is a what-if: every correlation moves that fraction of
 * the way to +1, ρ' = ρ + s(1 − ρ). The blended matrix is (1 − s)·C + s·J,
 * with J the all-ones matrix, a mix of two valid correlation matrices, so it
 * stays a valid one. Means and volatilities are left alone, to isolate what
 * correlation does.
 */
export function statsFor(
  ids: readonly FrontierId[],
  towardOne = 0
): { mus: number[]; sigmas: number[]; cov: number[][] } {
  const mus = ids.map((id) => FRONTIER_ASSETS[id].mu);
  const sigmas = ids.map((id) => FRONTIER_ASSETS[id].sigma);
  const s = Math.min(1, Math.max(0, towardOne));
  const C = ids.map((a) => ids.map((b) => (a === b ? 1 : histCorr(a, b) + s * (1 - histCorr(a, b)))));
  return { mus, sigmas, cov: covarianceMatrix(C, sigmas) };
}

/** "1928–2025": the span the statistics cover, for captions. */
export const FRONTIER_SPAN = `${assetStats.span[0]}–${assetStats.span[1]}`;
/** Years of data behind each estimate: the T in the standard error σ/√T. */
export const FRONTIER_YEARS = assetStats.span[1] - assetStats.span[0] + 1;
