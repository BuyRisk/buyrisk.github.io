import { useCallback, useEffect, useRef, useState } from "react";
import { axisText, captionText, linePath, niceTicks } from "../lib/chart";
import { twoAssetMinVarWeight, twoAssetPoint } from "../lib/portfolio";
import { historicalReturns, type HistoricalYear } from "../data/generated/historical-returns";
import { FRONTIER_ASSETS, FRONTIER_SPAN, histCorr } from "../data/frontier-assets";
import PredictCard from "./PredictCard";
import ResetButton from "./ResetButton";
import Term from "./Term";

/**
 * Part 5, step 1: the curve keeps changing shape.
 *
 * Part 2's frontier rests on one correlation per pair, averaged over a century.
 * This lab splits the stock–Treasury correlation by decade, from the real
 * annual returns, and redraws the two-asset curve with each decade's value.
 * Means and volatilities stay at their full-period values, so the only thing
 * that changes is correlation, and the reader watches the curve they learned
 * bow far left in the 2000s and go nearly straight in the 2020s.
 *
 * Honest about its own precision: a correlation from ten yearly returns is a
 * rough estimate, so every decade carries a 95% range (Fisher's z method), and
 * that range is itself part of the lesson (objective 6, estimates wobble).
 *
 * Learning objective served: O6 (correlations are not constants). Recalls O1–O3
 * (the bend, the least-risk point). See docs/backwards-design-diversification.md.
 */

// --- Pure math, exported for scripts/verify ------------------------------------

/** Pearson correlation of two equal-length samples. */
export function pearson(a: readonly number[], b: readonly number[]): number {
  const n = a.length;
  const ma = a.reduce((s, x) => s + x, 0) / n;
  const mb = b.reduce((s, x) => s + x, 0) / n;
  let c = 0;
  let va = 0;
  let vb = 0;
  for (let i = 0; i < n; i++) {
    c += (a[i] - ma) * (b[i] - mb);
    va += (a[i] - ma) ** 2;
    vb += (b[i] - mb) ** 2;
  }
  return c / Math.sqrt(va * vb);
}

/**
 * Approximate 95% range for a sample correlation r from n pairs, by Fisher's z
 * transform: z = atanh(r) is roughly normal with standard error 1/√(n − 3).
 */
export function fisherRange(r: number, n: number, z = 1.96): [number, number] {
  const h = z / Math.sqrt(n - 3);
  const c = Math.atanh(Math.max(-0.999999, Math.min(0.999999, r)));
  return [Math.tanh(c - h), Math.tanh(c + h)];
}

export interface DecadeCorr {
  id: string;
  /** "1930s", or the full span for the all-years entry. */
  label: string;
  /** Compact label for the strip: "’30s", "All". */
  short: string;
  start: number;
  end: number;
  n: number;
  rho: number;
  range: [number, number];
}

/**
 * Stock–Treasury correlation for each calendar decade with at least `minYears`
 * years of data (the first partial decade, 1928–29, is too short), plus the
 * whole record. The last decade may be partial; its n says so.
 */
export function decadeCorrelations(series: readonly HistoricalYear[], minYears = 5): DecadeCorr[] {
  const out: DecadeCorr[] = [];
  const first = Math.floor(series[0].year / 10) * 10;
  const last = series[series.length - 1].year;
  for (let d = first; d <= last; d += 10) {
    const yrs = series.filter((y) => y.year >= d && y.year < d + 10);
    if (yrs.length < minYears) continue;
    const rho = pearson(
      yrs.map((y) => y.stocks),
      yrs.map((y) => y.tbonds),
    );
    out.push({
      id: String(d),
      label: `${d}s`,
      short: `\u2019${String(d).slice(2)}s`,
      start: yrs[0].year,
      end: yrs[yrs.length - 1].year,
      n: yrs.length,
      rho,
      range: fisherRange(rho, yrs.length),
    });
  }
  return out;
}

/** Years stocks fell by more than `threshold`, with what Treasuries did. */
export function stockDrops(series: readonly HistoricalYear[], threshold = -0.1): HistoricalYear[] {
  return series.filter((y) => y.stocks < threshold);
}

// --- Data ---------------------------------------------------------------------

const SERIES = historicalReturns.series;
const DECADES = decadeCorrelations(SERIES);
const ALL_RHO = pearson(
  SERIES.map((y) => y.stocks),
  SERIES.map((y) => y.tbonds),
);
const ALL: DecadeCorr = {
  id: "all",
  label: FRONTIER_SPAN,
  short: "All",
  start: SERIES[0].year,
  end: SERIES[SERIES.length - 1].year,
  n: SERIES.length,
  rho: ALL_RHO,
  range: fisherRange(ALL_RHO, SERIES.length),
};
const ENTRIES = [...DECADES, ALL];
const LOWEST = DECADES.reduce((a, b) => (b.rho < a.rho ? b : a));
const HIGHEST = DECADES.reduce((a, b) => (b.rho > a.rho ? b : a));

const STOCKS = FRONTIER_ASSETS["us-stocks"];
const BONDS = FRONTIER_ASSETS.treasuries;
// The frontier labs' own correlation for this pair, which the all-years curve
// uses so it is exactly Part 2's; it agrees with ALL_RHO to the data's rounding.
const PART2_RHO = histCorr("us-stocks", "treasuries");

// --- Chart --------------------------------------------------------------------

const W = 560;
const H = 330;
const PAD = { top: 16, right: 20, bottom: 44, left: 50 };
const MIX = 0.6;
const STEP_MS = 1400;

const pct = (x: number, dp = 1) => `${(x * 100).toFixed(dp)}%`;
/** Correlations with a true minus sign and no "−0.00". */
export const fmtRho = (v: number) => {
  const r = v.toFixed(2);
  return Number(r) === 0 ? "0.00" : r.replace("-", "\u2212");
};
const snap = (v: number) => Math.round(v * 100) / 100;
const prefersReducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

function curveAt(rho: number) {
  const pts = Array.from({ length: 101 }, (_, k) => {
    const w = k / 100;
    return { w, ...twoAssetPoint(w, STOCKS.mu, BONDS.mu, STOCKS.sigma, BONDS.sigma, rho) };
  });
  const wMin = twoAssetMinVarWeight(STOCKS.sigma, BONDS.sigma, rho);
  const min = { w: wMin, ...twoAssetPoint(wMin, STOCKS.mu, BONDS.mu, STOCKS.sigma, BONDS.sigma, rho) };
  return {
    min,
    efficient: [min, ...pts.filter((p) => p.w > wMin)],
    inefficient: [...pts.filter((p) => p.w < wMin), min],
    mix: twoAssetPoint(MIX, STOCKS.mu, BONDS.mu, STOCKS.sigma, BONDS.sigma, rho),
  };
}

const mixText = (w: number) =>
  w < 0.005 ? "all Treasuries" : w > 0.995 ? "all stocks" : `${pct(w, 0)} stocks, ${pct(1 - w, 0)} Treasuries`;

export default function CorrelationDriftLab() {
  const [sel, setSel] = useState("all");
  const entry = ENTRIES.find((e) => e.id === sel) ?? ALL;
  const target = sel === "all" ? PART2_RHO : entry.rho;
  const [rho, setRho] = useState(target);
  const [playing, setPlaying] = useState(false);

  // --- Animate the curve toward the selected decade's correlation ------------
  const raf = useRef<number | null>(null);
  const rhoRef = useRef(rho);
  rhoRef.current = rho;
  useEffect(() => {
    if (raf.current != null) cancelAnimationFrame(raf.current);
    const from = rhoRef.current;
    if (prefersReducedMotion() || Math.abs(from - target) < 1e-9) {
      setRho(target);
      return;
    }
    const t0 = performance.now();
    const ms = 700;
    const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
    const tick = (now: number) => {
      const t = Math.min(1, (now - t0) / ms);
      setRho(from + (target - from) * ease(t));
      raf.current = t < 1 ? requestAnimationFrame(tick) : null;
    };
    raf.current = requestAnimationFrame(tick);
  }, [target]);
  useEffect(
    () => () => {
      if (raf.current != null) cancelAnimationFrame(raf.current);
    },
    [],
  );

  // --- Play the decades in order ----------------------------------------------
  const timer = useRef<number | null>(null);
  const stopPlay = useCallback(() => {
    if (timer.current != null) window.clearTimeout(timer.current);
    timer.current = null;
    setPlaying(false);
  }, []);
  const play = useCallback(() => {
    stopPlay();
    setPlaying(true);
    const run = (k: number) => {
      setSel(DECADES[k].id);
      if (k + 1 < DECADES.length) timer.current = window.setTimeout(() => run(k + 1), STEP_MS);
      else {
        timer.current = null;
        setPlaying(false);
      }
    };
    run(0);
  }, [stopPlay]);
  useEffect(() => () => stopPlay(), [stopPlay]);

  const pick = (id: string) => {
    stopPlay();
    setSel(id);
  };

  const cur = curveAt(rho);
  const base = curveAt(PART2_RHO);
  const shown = curveAt(target); // readouts use the decade's value, not the in-flight one
  const isAll = sel === "all";

  // --- Scales -------------------------------------------------------------------
  const xTicks = niceTicks(STOCKS.sigma * 1.1, 5);
  const xMax = xTicks[xTicks.length - 1];
  const yLo = Math.floor((BONDS.mu * 100) / 2) * 0.02;
  const yHi = Math.ceil((STOCKS.mu * 1.08 * 100) / 2) * 0.02;
  const yTicks: number[] = [];
  for (let v = yLo; v <= yHi + 1e-9; v += 0.02) yTicks.push(Number(v.toFixed(4)));
  const x = (v: number) => snap(PAD.left + (v / xMax) * (W - PAD.left - PAD.right));
  const y = (m: number) => snap(H - PAD.bottom - ((m - yLo) / (yHi - yLo)) * (H - PAD.top - PAD.bottom));
  const path = (pts: { mu: number; vol: number }[]) =>
    linePath(
      pts,
      (p) => x(p.vol),
      (p) => y(p.mu),
    );
  const halo = { stroke: "var(--color-surface)", strokeWidth: 3, paintOrder: "stroke" as const };

  // Strip geometry: ρ from −1 (bottom) to +1 (top), as percentages of the track.
  const top = (v: number) => `${(((1 - v) / 2) * 100).toFixed(2)}%`;
  const span = (a: number, b: number) => `${((Math.abs(b - a) / 2) * 100).toFixed(2)}%`;

  return (
    <div className="cd">
      <div className="ls-predicts cd-predicts">
        <PredictCard
          step="before you play"
          objective="Objective 6"
          question={
            <>
              Over {FRONTIER_SPAN} as a whole, stocks and Treasuries had a correlation of {fmtRho(ALL_RHO)}: close to
              zero. Taken one decade at a time, what did it do?
            </>
          }
          options={[
            { label: "Stayed close to zero", correct: false },
            { label: "Swung widely, from strongly negative to strongly positive", correct: true },
            { label: "Rose steadily, decade after decade", correct: false },
          ]}
          onReveal={play}
          explain={
            <>
              It swung from {fmtRho(LOWEST.rho)} in the {LOWEST.label} to {fmtRho(HIGHEST.rho)} in the {HIGHEST.label}.
              The century's near-zero figure is an average of very different decades, so a frontier built on it is a
              picture of no decade in particular. Researchers tie much of the swing to inflation: when inflation is the
              worry, stocks and bonds tend to fall together; when recession is, Treasuries tend to rally.
            </>
          }
        />
      </div>

      <div className="cd-grid">
        <div className="cd-side">
          <div className="cd-strip-head">
            <p className="fx-field-label">
              <span>
                <Term k="Correlation">Correlation</Term>, stocks with Treasuries, by decade
              </span>
            </p>
            <div className="cd-actions">
              <button type="button" className="wl-btn" onClick={playing ? stopPlay : play}>
                {playing ? "Pause" : "Play the decades"}
              </button>
              <ResetButton onReset={() => pick("all")} />
            </div>
          </div>
          <div className="cd-strip" role="group" aria-label="Pick a decade">
            <span className="cd-axis" aria-hidden="true">
              <span>+1</span>
              <span>0</span>
              <span>−1</span>
            </span>
            {ENTRIES.map((e) => {
              const [lo, hi] = e.range;
              return (
                <button
                  key={e.id}
                  type="button"
                  className={`cd-col${e.id === sel ? " is-on" : ""}${e.id === "all" ? " cd-col--all" : ""}`}
                  aria-pressed={e.id === sel}
                  aria-label={`${e.label}: correlation ${fmtRho(e.rho)}, likely between ${fmtRho(lo)} and ${fmtRho(hi)}, from ${e.n} years`}
                  onClick={() => pick(e.id)}
                >
                  <span className="cd-track" aria-hidden="true">
                    <span className="cd-whisker" style={{ top: top(hi), height: span(lo, hi) }} />
                    <span
                      className="cd-bar"
                      style={
                        e.rho >= 0
                          ? { top: top(e.rho), height: span(0, e.rho) }
                          : { top: "50%", height: span(0, e.rho) }
                      }
                    />
                  </span>
                  <span className="cd-val" aria-hidden="true">
                    {fmtRho(e.rho)}
                  </span>
                  <span className="cd-lab" aria-hidden="true">
                    {e.short}
                  </span>
                </button>
              );
            })}
          </div>
          <p className="fx-fine">
            Bars are each decade's correlation; whiskers, its likely range (95%). Ten yearly returns pin a correlation
            down only roughly, and the {DECADES[DECADES.length - 1].label} so far have just{" "}
            {DECADES[DECADES.length - 1].n}.
          </p>
          <p className="fx-fine">
            Each curve keeps stocks' and Treasuries' {FRONTIER_SPAN} average returns and volatilities and changes only
            the correlation, so the shape you see is correlation's doing alone. Annual US total returns (S&amp;P 500 and
            the 10-year Treasury bond), Damodaran.
          </p>
        </div>

        <div className="cd-main">
          <div className="fx-chartcard">
            <svg
              viewBox={`0 0 ${W} ${H}`}
              className="fx-svg"
              role="img"
              aria-label={`Stocks and Treasuries, every mix plotted by risk and expected return, using ${
                isAll ? `the ${FRONTIER_SPAN} correlation` : `the ${entry.label} correlation`
              } of ${fmtRho(target)}. Least risk ${pct(shown.min.vol)}, ${mixText(shown.min.w)}.${
                isAll ? "" : ` With all years' correlation, least risk is ${pct(base.min.vol)}.`
              }`}
            >
              {yTicks.map((t) => (
                <g key={`y${t}`}>
                  <line x1={PAD.left} x2={W - PAD.right} y1={y(t)} y2={y(t)} stroke="var(--color-border)" />
                  <text x={PAD.left - 8} y={y(t) + 4} textAnchor="end" style={axisText}>
                    {Math.round(t * 100)}%
                  </text>
                </g>
              ))}
              {xTicks.map((t) => (
                <text key={`x${t}`} x={x(t)} y={H - PAD.bottom + 18} textAnchor="middle" style={axisText}>
                  {Math.round(t * 100)}%
                </text>
              ))}
              <text x={(PAD.left + W - PAD.right) / 2} y={H - 6} textAnchor="middle" style={captionText}>
                Risk (volatility) →
              </text>
              <text
                x={-(PAD.top + H - PAD.bottom) / 2}
                y={14}
                transform="rotate(-90)"
                textAnchor="middle"
                style={captionText}
              >
                Expected return →
              </text>

              {/* ρ = +1: no bend at all */}
              <line
                x1={x(BONDS.sigma)}
                y1={y(BONDS.mu)}
                x2={x(STOCKS.sigma)}
                y2={y(STOCKS.mu)}
                stroke="var(--color-muted)"
                strokeWidth={1.5}
                strokeDasharray="2 4"
              />
              {/* All years: Part 2's curve, as a ghost once a decade is picked */}
              {!isAll && (
                <path
                  d={path([...base.inefficient, ...base.efficient])}
                  fill="none"
                  stroke="var(--color-muted)"
                  strokeWidth={2}
                  strokeDasharray="6 4"
                />
              )}
              {/* The selected decade's curve */}
              <path
                d={path(cur.inefficient)}
                fill="none"
                stroke="var(--color-warn)"
                strokeWidth={2}
                strokeDasharray="5 4"
              />
              <path
                d={path(cur.efficient)}
                fill="none"
                stroke="var(--color-accent)"
                strokeWidth={3.5}
                strokeLinejoin="round"
              />

              {/* 60/40 */}
              <circle
                cx={x(cur.mix.vol)}
                cy={y(cur.mix.mu)}
                r={4.5}
                fill="var(--color-link)"
                stroke="var(--color-surface)"
                strokeWidth={1.5}
              />
              <text
                x={x(cur.mix.vol) + 9}
                y={y(cur.mix.mu) + 14}
                style={{ ...captionText, fill: "var(--color-link)", ...halo }}
              >
                60/40
              </text>

              {/* Least risk */}
              <circle
                cx={x(cur.min.vol)}
                cy={y(cur.min.mu)}
                r={9}
                fill="none"
                stroke="var(--color-accent)"
                strokeWidth={2}
              />
              <text x={x(cur.min.vol) - 13} y={y(cur.min.mu) - 8} textAnchor="end" style={{ ...captionText, ...halo }}>
                least risk
              </text>

              {/* Assets */}
              {[STOCKS, BONDS].map((as) => (
                <g key={as.id}>
                  <circle
                    cx={x(as.sigma)}
                    cy={y(as.mu)}
                    r={5.5}
                    fill={as.color}
                    stroke="var(--color-surface)"
                    strokeWidth={2}
                  />
                  <text
                    x={x(as.sigma) + 10}
                    y={y(as.mu) + (as.id === BONDS.id ? 16 : 4)}
                    style={{ ...captionText, fill: "var(--color-text)", ...halo }}
                  >
                    {as.short}
                  </text>
                </g>
              ))}

              <text
                x={W - PAD.right}
                y={PAD.top + 12}
                textAnchor="end"
                style={{ ...captionText, fill: "var(--color-accent)" }}
              >
                {isAll ? `All years, ${FRONTIER_SPAN}` : `The ${entry.label}`} · ρ {fmtRho(rho)}
              </text>
            </svg>
            <div className="fx-legend">
              <span>
                <i className="fx-key" /> {isAll ? "All years" : `The ${entry.label}`}
              </span>
              {!isAll && (
                <span>
                  <i className="fx-key fx-key--chord" /> All years (Part 2's curve)
                </span>
              )}
              <span>
                <i className="fx-key cd-key--flat" /> ρ = +1: no bend
              </span>
            </div>
          </div>
          <div className="cd-readouts" aria-live="polite">
            <div>
              <span className="fx-tile-label">{isAll ? `All years, ${FRONTIER_SPAN}` : `The ${entry.label}`}</span>
              <strong className="fx-tile-value">ρ {fmtRho(entry.rho)}</strong>
              <span className="fx-tile-sub">
                likely {fmtRho(entry.range[0])} to {fmtRho(entry.range[1])}, {entry.n} years
              </span>
            </div>
            <div>
              <span className="fx-tile-label">Least risk you could reach</span>
              <strong className="fx-tile-value">{pct(shown.min.vol)}</strong>
              <span className="fx-tile-sub">
                {mixText(shown.min.w)}
                {!isAll && ` · all years: ${pct(base.min.vol)}`}
              </span>
            </div>
            <div>
              <span className="fx-tile-label">Risk of a 60/40 mix</span>
              <strong className="fx-tile-value">{pct(shown.mix.vol)}</strong>
              <span className="fx-tile-sub">
                {isAll ? "60% stocks, 40% Treasuries" : `all years: ${pct(base.mix.vol)}`}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
