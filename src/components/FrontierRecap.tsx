import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { axisText, captionText, linePath, niceTicks } from "../lib/chart";
import { efficientAtVol, exactFrontier, type FrontierPoint } from "../lib/portfolio";
import { FRONTIER_ASSETS, histCorr, statsFor, type FrontierId } from "../data/frontier-assets";
import Term from "./Term";

/**
 * Recap at the top of Part 5 (Limits): the efficient frontier from Parts 2 and
 * 3, small, with one what-if control, "if correlations rose".
 *
 * Every correlation moves the same fraction s of the way to +1 (see statsFor),
 * with means and volatilities held fixed, so the only thing changing is the
 * one input diversification lives on. As s grows the curve sinks toward the
 * straight line between the assets (Part 1's ρ = +1 case), the least-risk point
 * slides right until it is simply the least volatile asset held alone, and
 * the return available at a given risk falls. That is the bridge into the
 * limits the five views below take up, starting with crisis correlations.
 *
 * Learning objectives served: recalls O2 (the frontier) and O1 (correlation
 * is what bends it) as the setup for O6 (diversification's limits). See
 * docs/backwards-design-diversification.md.
 */

const IDS: readonly FrontierId[] = ["us-stocks", "treasuries", "gold"];
const W = 560;
const H = 320;
const PAD = { top: 16, right: 20, bottom: 44, left: 50 };
/** At exactly s = 1 the covariance matrix is singular and the mixed portfolios
 *  stop solving; 0.99 is visually the straight line already. */
const MAX_S = 0.99;
/** The risk level the "best return at this risk" readout compares at. */
const REF_VOL = 0.12;
const PRESETS = [
  { s: 0, label: "As estimated" },
  { s: 0.5, label: "Halfway to +1" },
  { s: 0.95, label: "Nearly +1" },
] as const;

const pct = (x: number, dp = 1) => `${(x * 100).toFixed(dp)}%`;
/** Correlations with a true minus sign and no "−0.00". */
const rho = (v: number) => {
  const r = v.toFixed(2);
  return Number(r) === 0 ? "0.00" : r.replace("-", "\u2212");
};
/** Coordinates snapped to 0.01 so server and browser render identical markup. */
const snap = (v: number) => Math.round(v * 100) / 100;
/** Asset names mid-sentence: "stocks", "gold", but Treasuries keeps its capital. */
const lower = (name: string) => (/^Treasur/.test(name) ? name : name.toLowerCase());

const prefersReducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

export default function FrontierRecap() {
  const assets = IDS.map((id) => FRONTIER_ASSETS[id]);
  const [s, setS] = useState(0);

  const base = useMemo(() => statsFor(IDS), []);
  const F0 = useMemo(() => exactFrontier(base.mus, base.cov, 60), [base]);
  const cur = useMemo(() => statsFor(IDS, s), [s]);
  const Fs = useMemo(() => exactFrontier(cur.mus, cur.cov, 60), [cur]);
  const at0 = useMemo(() => efficientAtVol(base.mus, base.cov, REF_VOL, F0.minVar), [base, F0]);
  const atS = useMemo(() => efficientAtVol(cur.mus, cur.cov, REF_VOL, Fs.minVar), [cur, Fs]);
  const shifted = s > 0.005;

  // --- Animation between presets ------------------------------------------------
  const raf = useRef<number | null>(null);
  const sRef = useRef(s);
  sRef.current = s;
  const stop = () => {
    if (raf.current != null) cancelAnimationFrame(raf.current);
    raf.current = null;
  };
  const animateTo = useCallback((target: number, ms = 900) => {
    if (raf.current != null) cancelAnimationFrame(raf.current);
    const from = sRef.current;
    if (prefersReducedMotion()) {
      setS(target);
      return;
    }
    const t0 = performance.now();
    const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
    const tick = (now: number) => {
      const t = Math.min(1, (now - t0) / ms);
      setS(from + (target - from) * ease(t));
      if (t < 1) raf.current = requestAnimationFrame(tick);
      else raf.current = null;
    };
    raf.current = requestAnimationFrame(tick);
  }, []);
  useEffect(() => stop, []);

  // --- Scales ---------------------------------------------------------------------
  const xTicks = niceTicks(Math.max(...base.sigmas) * 1.08, 5);
  const xMax = xTicks[xTicks.length - 1];
  const yLo = Math.floor((Math.min(...base.mus) * 100) / 2) * 0.02;
  const yHi = Math.ceil((Math.max(...base.mus) * 1.05 * 100) / 2) * 0.02;
  const yTicks: number[] = [];
  for (let v = yLo; v <= yHi + 1e-9; v += 0.02) yTicks.push(Number(v.toFixed(4)));
  const x = (v: number) => snap(PAD.left + (v / xMax) * (W - PAD.left - PAD.right));
  const y = (m: number) => snap(H - PAD.bottom - ((m - yLo) / (yHi - yLo)) * (H - PAD.top - PAD.bottom));
  const path = (pts: FrontierPoint[]) =>
    linePath(
      pts,
      (p) => x(p.vol),
      (p) => y(p.mu),
    );

  // The ρ = +1 limit: with every correlation at +1 a long-only portfolio's risk
  // is just the weighted average of its assets' risks, so the efficient set is
  // the straight line from the least volatile asset to the highest-return one.
  // (Gold sits below that line and drops out.) Drawn from the data, not solved.
  const lo = assets.reduce((a, b) => (b.sigma < a.sigma ? b : a));
  const hi = assets.reduce((a, b) => (b.mu > a.mu ? b : a));

  const mixText = (p: FrontierPoint) => {
    const held = assets.map((a, k) => ({ a, w: p.weights[k] })).filter((h) => h.w >= 0.005);
    if (held.length === 1) return `all ${lower(held[0].a.short)}`;
    return held.map((h) => `${pct(h.w, 0)} ${lower(h.a.short)}`).join(", ");
  };
  const pairRho = histCorr("us-stocks", "treasuries");
  const pairNow = pairRho + s * (1 - pairRho);

  return (
    <div className="fr-recap">
      <div className="fr-text">
        <p className="ls-kicker">Recap · Part 2</p>
        <h3>The efficient frontier, and what holds it up</h3>
        <p>
          The same curve as Parts 2 and 3: stocks, Treasuries and gold. It bends left of the straight line between the
          assets, and that bend is the free lunch. The bend comes from one thing,{" "}
          <Term k="Correlation">correlations</Term> below +1. The five views below are about when that fails, so first
          see what failing would cost.
        </p>

        <div className="fr-control">
          <p className="wl-presets-label">If every correlation rose toward +1:</p>
          <div className="fx-chips">
            {PRESETS.map((p) => (
              <button
                key={p.s}
                type="button"
                className="wl-chip"
                aria-pressed={Math.abs(s - p.s) < 0.005}
                onClick={() => animateTo(p.s)}
              >
                {p.label}
              </button>
            ))}
          </div>
          <label className="wl-slider">
            <span className="visually-hidden">How far every correlation moves toward +1</span>
            <input
              type="range"
              min={0}
              max={MAX_S}
              step={0.01}
              value={s}
              aria-valuetext={`${Math.round(s * 100)}% of the way to +1`}
              onChange={(e) => {
                stop();
                setS(Number(e.target.value));
              }}
            />
          </label>
        </div>
      </div>

      <div className="fr-right">
        <div className="fx-chartcard fr-chart">
          <svg
            viewBox={`0 0 ${W} ${H}`}
            className="fx-svg"
            role="img"
            aria-label={`The efficient frontier of ${assets.map((a) => a.name).join(", ")}${
              shifted
                ? `, as estimated and with every correlation moved ${Math.round(s * 100)}% of the way to +1. The shifted curve sits closer to the straight line between the assets; least risk ${pct(
                    Fs.minVar.vol,
                  )} instead of ${pct(F0.minVar.vol)}`
                : `, as estimated; least risk ${pct(F0.minVar.vol)}`
            }.`}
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

            {/* Where the comparison is read: a fixed risk level */}
            <line
              x1={x(REF_VOL)}
              x2={x(REF_VOL)}
              y1={PAD.top}
              y2={H - PAD.bottom}
              stroke="var(--color-muted)"
              strokeWidth={1}
              strokeDasharray="2 4"
            />

            {/* The ρ = +1 limit: no bend, no free lunch */}
            <line
              x1={x(lo.sigma)}
              y1={y(lo.mu)}
              x2={x(hi.sigma)}
              y2={y(hi.mu)}
              stroke="var(--color-muted)"
              strokeWidth={2}
              strokeDasharray="5 4"
            />

            {/* The frontier as estimated: bold until the what-if starts, then a ghost */}
            <path
              d={path(F0.efficient)}
              fill="none"
              stroke="var(--color-accent)"
              strokeWidth={shifted ? 2.25 : 3.5}
              strokeDasharray={shifted ? "6 4" : undefined}
              opacity={shifted ? 0.55 : 1}
              strokeLinejoin="round"
            />
            {shifted && (
              <path
                d={path(Fs.efficient)}
                fill="none"
                stroke="var(--color-warn)"
                strokeWidth={3.25}
                strokeLinejoin="round"
              />
            )}

            {/* Return at the reference risk, before and after */}
            {shifted && at0 && <circle cx={x(at0.vol)} cy={y(at0.mu)} r={4} fill="var(--color-accent)" opacity={0.7} />}
            {atS && (
              <circle
                cx={x(atS.vol)}
                cy={y(atS.mu)}
                r={5}
                fill={shifted ? "var(--color-warn)" : "var(--color-accent)"}
                stroke="var(--color-surface)"
                strokeWidth={1.5}
              />
            )}

            {/* Least-risk point on the curve now showing */}
            <circle
              cx={x(Fs.minVar.vol)}
              cy={y(Fs.minVar.mu)}
              r={9}
              fill="none"
              stroke={shifted ? "var(--color-warn)" : "var(--color-accent)"}
              strokeWidth={2}
            />
            <text
              x={x(Fs.minVar.vol) - 13}
              y={y(Fs.minVar.mu) + 4}
              textAnchor="end"
              style={{ ...captionText, stroke: "var(--color-surface)", strokeWidth: 3, paintOrder: "stroke" }}
            >
              least risk
            </text>

            {/* Assets */}
            {assets.map((as) => {
              const right = x(as.sigma) > W - 110;
              return (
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
                    x={x(as.sigma) + (right ? -10 : 10)}
                    y={y(as.mu) + (as.id === "treasuries" ? 18 : 4)}
                    textAnchor={right ? "end" : "start"}
                    style={{
                      ...captionText,
                      fill: "var(--color-text)",
                      stroke: "var(--color-surface)",
                      strokeWidth: 3,
                      paintOrder: "stroke",
                    }}
                  >
                    {as.short}
                  </text>
                </g>
              );
            })}

            <text x={x(REF_VOL) + 5} y={PAD.top + 10} style={axisText}>
              {pct(REF_VOL, 0)} risk
            </text>
          </svg>
          <div className="fx-legend">
            <span>
              <i className="fx-key" /> Frontier as estimated
            </span>
            {shifted && (
              <span>
                <i className="fx-key fr-key--shift" /> If correlations rose
              </span>
            )}
            <span>
              <i className="fx-key fx-key--chord" /> All correlations +1: a straight line
            </span>
          </div>
        </div>
        <dl className="fr-readouts" aria-live="polite">
          <div>
            <dt>Stocks with Treasuries, ρ</dt>
            <dd>
              <strong>{rho(pairNow)}</strong>
              {shifted && <span> (was {rho(pairRho)})</span>}
            </dd>
          </div>
          <div>
            <dt>Least risk you can reach</dt>
            <dd>
              <strong>{pct(Fs.minVar.vol)}</strong>
              {shifted && <span> (was {pct(F0.minVar.vol)})</span>}
              <small>{mixText(Fs.minVar)}</small>
            </dd>
          </div>
          <div>
            <dt>Best return at {pct(REF_VOL, 0)} risk</dt>
            <dd>
              <strong>{atS ? pct(atS.mu) : "–"}</strong>
              {shifted && at0 && <span> (was {pct(at0.mu)})</span>}
            </dd>
          </div>
        </dl>
      </div>

      <p className="fx-fine fr-fine">
        A what-if, not a forecast: every correlation moves the same share of the way to +1 while returns and
        volatilities stay put. History is messier. In 2008 Treasuries rallied while stocks fell, so this pair helped
        most when it was needed; in 2022 stocks and bonds fell together. Across stock markets, correlations do rise in
        sell-offs, the first view below. <a href="#frontier">Back to Part 2&nbsp;→</a>
      </p>
    </div>
  );
}
