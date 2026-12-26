import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { axisText, captionText, linePath, niceTicks, svgPoint } from "../lib/chart";
import { twoAssetMinVarWeight, twoAssetPoint, twoAssetVarianceTerms } from "../lib/portfolio";
import {
  FRONTIER_ASSETS,
  FRONTIER_IDS,
  FRONTIER_SPAN,
  histCorr,
  type FrontierId,
} from "../data/frontier-assets";
import PredictCard from "./PredictCard";
import ResetButton from "./ResetButton";
import Term from "./Term";

/**
 * The free lunch, in one picture: the hero of the diversification lesson.
 *
 * Two real asset classes (Damodaran annual US returns), one weight, one
 * correlation. The chart plots every mix by risk and expected return:
 *  - the dashed straight line is what you would get if risk simply averaged
 *    (that is the ρ = +1 case);
 *  - the solid curve is what you actually get at the chosen ρ;
 *  - the shaded gap between them is the free lunch, and the arrow measures it
 *    for the current mix at the same expected return.
 * The curve splits at its leftmost point, the minimum-variance mix: above it
 * is efficient, below it every mix is beaten by one directly above.
 *
 * Below the chart, the two formulas side by side carry the whole lesson:
 * return has no cross term (it always averages), variance has one, and that
 * term is where correlation removes risk. A waterfall draws the terms so the
 * reader can watch the cross term shrink, vanish or turn negative.
 *
 * Learning objectives served (see docs/backwards-design-diversification.md):
 * O1 return averages but risk doesn't; O2 how ρ reshapes the curve; and a
 * first look at O3 (an inefficient mix, the minimum-variance point).
 */

const DEFAULT_A: FrontierId = "us-stocks";
const DEFAULT_B: FrontierId = "treasuries";
const W = 640;
const H = 400;
const PAD = { top: 22, right: 26, bottom: 48, left: 58 };
const SAMPLES = 200;

/** Fixed decimals with a true minus sign, rounded before the sign is read so
 *  floating-point dust (−1e-17) never prints as "−0.0". */
const num = (v: number, dp: number) => {
  const r = Number(v.toFixed(dp));
  return (r < 0 ? "\u2212" : "") + Math.abs(r).toFixed(dp);
};
const pct = (x: number, dp = 1) => `${num(x * 100, dp)}%`;
const pts = (x: number, dp = 1) => num(x * 100, dp);
const sq = (x: number) => num(x * 1e4, 1); // variance in percent squared

type Mix = { w: number; vol: number; mu: number };

function curveFor(sA: number, sB: number, mA: number, mB: number, rho: number) {
  const wStar = twoAssetMinVarWeight(sA, sB, rho);
  const all: Mix[] = [];
  for (let i = 0; i <= SAMPLES; i++) {
    const w = i / SAMPLES;
    all.push({ w, ...twoAssetPoint(w, mA, mB, sA, sB, rho) });
  }
  const star: Mix = { w: wStar, ...twoAssetPoint(wStar, mA, mB, sA, sB, rho) };
  // Return is linear in w, so the efficient branch is the contiguous run of
  // mixes at or above the minimum-variance mix's return.
  const eff = [star, ...all.filter((p) => p.mu > star.mu + 1e-12)].sort((p, q) => p.mu - q.mu);
  const ineff = [...all.filter((p) => p.mu < star.mu - 1e-12), star].sort((p, q) => p.mu - q.mu);
  return { all, star, eff, ineff };
}

const prefersReducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

export default function TwoAssetFrontierLab() {
  const [a, setA] = useState<FrontierId>(DEFAULT_A);
  const [b, setB] = useState<FrontierId>(DEFAULT_B);
  const [rho, setRho] = useState(() => histCorr(DEFAULT_A, DEFAULT_B));
  const [w, setW] = useState(0.5);
  const [family, setFamily] = useState(false);

  const A = FRONTIER_ASSETS[a];
  const B = FRONTIER_ASSETS[b];
  const hist = histCorr(a, b);

  // --- Animation: the predict cards drive the chart to their scenario -------
  const raf = useRef<number | null>(null);
  const stateRef = useRef({ w, rho });
  stateRef.current = { w, rho };
  const animateTo = useCallback((target: { w?: number; rho?: number }, ms = 1100) => {
    if (raf.current != null) cancelAnimationFrame(raf.current);
    const from = { ...stateRef.current };
    const to = { w: target.w ?? from.w, rho: target.rho ?? from.rho };
    if (prefersReducedMotion()) {
      setW(to.w);
      setRho(to.rho);
      return;
    }
    const t0 = performance.now();
    const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
    const tick = (now: number) => {
      const t = Math.min(1, (now - t0) / ms);
      const e = ease(t);
      setW(from.w + (to.w - from.w) * e);
      setRho(from.rho + (to.rho - from.rho) * e);
      if (t < 1) raf.current = requestAnimationFrame(tick);
      else raf.current = null;
    };
    raf.current = requestAnimationFrame(tick);
  }, []);
  useEffect(() => () => {
    if (raf.current != null) cancelAnimationFrame(raf.current);
  }, []);

  const choosePair = (na: FrontierId, nb: FrontierId) => {
    setA(na);
    setB(nb);
    setRho(histCorr(na, nb));
  };

  // --- Geometry ---------------------------------------------------------------
  const cur = useMemo(() => curveFor(A.sigma, B.sigma, A.mu, B.mu, rho), [A, B, rho]);
  const ghosts = useMemo(
    () => [-1, 0, 1].map((r) => ({ r, ...curveFor(A.sigma, B.sigma, A.mu, B.mu, r) })),
    [A, B]
  );
  const P = twoAssetPoint(w, A.mu, B.mu, A.sigma, B.sigma, rho);
  const naiveVol = w * A.sigma + (1 - w) * B.sigma; // the ρ = +1 chord at this weight
  const freeLunch = Math.max(0, naiveVol - P.vol);
  const terms = twoAssetVarianceTerms(w, A.sigma, B.sigma, rho);
  const crossAtOne = twoAssetVarianceTerms(w, A.sigma, B.sigma, 1).cross;
  const onLowerBranch = P.mu < cur.star.mu - 1e-6 && Math.abs(w - cur.star.w) > 0.005;
  const hiName = A.mu >= B.mu ? A.short : B.short;

  const xTicks = niceTicks(Math.max(A.sigma, B.sigma) * 1.08, 5);
  const yTicks = niceTicks(Math.max(A.mu, B.mu) * 1.1, 5);
  const xMax = xTicks.at(-1)!;
  const yMax = yTicks.at(-1)!;
  const x = (v: number) => PAD.left + (v / xMax) * (W - PAD.left - PAD.right);
  const y = (m: number) => H - PAD.bottom - (m / yMax) * (H - PAD.top - PAD.bottom);
  const path = (ps: Mix[]) => linePath(ps, (p) => x(p.vol), (p) => y(p.mu));

  // The free-lunch region: along the chord from B to A, back along the curve.
  const lunchPoly =
    `M${x(B.sigma)},${y(B.mu)} L${x(A.sigma)},${y(A.mu)} ` +
    [...cur.all].reverse().map((p) => `L${x(p.vol).toFixed(1)},${y(p.mu).toFixed(1)}`).join(" ") +
    " Z";

  // --- Direct manipulation: drag the dot along the curve -------------------
  const svgRef = useRef<SVGSVGElement>(null);
  const dragging = useRef(false);
  const pickFromPointer = (e: React.PointerEvent) => {
    const svg = svgRef.current;
    if (!svg) return;
    const p = svgPoint(svg, e.clientX, e.clientY);
    if (!p) return;
    let best = cur.all[0];
    let bd = Infinity;
    for (const m of cur.all) {
      const d = (x(m.vol) - p.x) ** 2 + (y(m.mu) - p.y) ** 2;
      if (d < bd) {
        bd = d;
        best = m;
      }
    }
    if (raf.current != null) cancelAnimationFrame(raf.current);
    setW(best.w);
  };

  // --- Predict-card scenarios (always on stocks and Treasuries) -------------
  const S = FRONTIER_ASSETS["us-stocks"];
  const T = FRONTIER_ASSETS.treasuries;
  const rST = histCorr("us-stocks", "treasuries");
  const wMinST = twoAssetMinVarWeight(S.sigma, T.sigma, rST);
  const minST = twoAssetPoint(wMinST, S.mu, T.mu, S.sigma, T.sigma, rST);
  const wZero = T.sigma / (S.sigma + T.sigma);
  const toStocksTreasuries = () => {
    if (a !== "us-stocks" || b !== "treasuries") {
      setA("us-stocks");
      setB("treasuries");
    }
  };

  return (
    <div className="fx">
      <div className="fx-controls">
        <ResetButton
          onReset={() => {
            if (raf.current != null) cancelAnimationFrame(raf.current);
            choosePair(DEFAULT_A, DEFAULT_B);
            setW(0.5);
            setFamily(false);
          }}
        />
        <div className="fx-pair">
          <label className="fx-field">
            <span className="fx-field-label">
              <span className="wl-swatch" style={{ background: A.color }} /> Asset 1
            </span>
            <select className="wl-select" value={a} onChange={(e) => choosePair(e.target.value as FrontierId, b)}>
              {FRONTIER_IDS.filter((id) => id !== b).map((id) => (
                <option key={id} value={id}>
                  {FRONTIER_ASSETS[id].name}
                </option>
              ))}
            </select>
          </label>
          <label className="fx-field">
            <span className="fx-field-label">
              <span className="wl-swatch" style={{ background: B.color }} /> Asset 2
            </span>
            <select className="wl-select" value={b} onChange={(e) => choosePair(a, e.target.value as FrontierId)}>
              {FRONTIER_IDS.filter((id) => id !== a).map((id) => (
                <option key={id} value={id}>
                  {FRONTIER_ASSETS[id].name}
                </option>
              ))}
            </select>
          </label>
        </div>

        <label className="wl-slider">
          <span>
            <Term k="Portfolio weight">Weight</Term> in {A.short} <strong>{pct(w, 0)}</strong>
            <span className="fx-slider-aside"> · {B.short} {pct(1 - w, 0)}</span>
          </span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={w}
            aria-label={`Weight in ${A.name}`}
            onChange={(e) => {
              if (raf.current != null) cancelAnimationFrame(raf.current);
              setW(Number(e.target.value));
            }}
          />
        </label>

        <label className="wl-slider">
          <span>
            <Term k="Correlation">Correlation</Term> ρ <strong>{num(rho, 2)}</strong>
          </span>
          <input
            type="range"
            min={-1}
            max={1}
            step={0.01}
            value={rho}
            aria-label="Correlation between the two assets"
            onChange={(e) => {
              if (raf.current != null) cancelAnimationFrame(raf.current);
              setRho(Number(e.target.value));
            }}
          />
          <span className="fx-rho-scale" aria-hidden="true">
            <span>−1 opposite</span>
            <span>0</span>
            <span>+1 lockstep</span>
          </span>
        </label>
        <p className="fx-hist">
          Historical ρ, {FRONTIER_SPAN}: <strong>{num(hist, 2)}</strong>
          {Math.abs(rho - hist) > 0.005 && (
            <button type="button" className="fx-linkbtn" onClick={() => animateTo({ rho: hist }, 600)}>
              back to history
            </button>
          )}
        </p>

        <button type="button" className="wl-chip" aria-pressed={family} onClick={() => setFamily((f) => !f)}>
          Compare ρ = −1, 0, +1
        </button>

        <div className="fx-assetcards">
          {[A, B].map((as) => (
            <div key={as.id} className="fx-assetcard">
              <span className="wl-swatch" style={{ background: as.color }} />
              <span className="fx-assetcard-name">{as.short}</span>
              <span className="fx-assetcard-stat">
                return {pct(as.mu)} · risk {pct(as.sigma)}
              </span>
            </div>
          ))}
          <p className="fx-fine">
            Average annual returns, nominal, and the volatility of those returns, {FRONTIER_SPAN} (Damodaran).
          </p>
        </div>
      </div>

      <div className="fx-stage">
        <div className="fx-chartcard">
          <svg
            ref={svgRef}
            viewBox={`0 0 ${W} ${H}`}
            className="fx-svg fx-svg--drag"
            role="img"
            aria-label={`Every mix of ${A.name} and ${B.name}, by risk and expected return. Your mix: ${pct(P.mu)} return at ${pct(P.vol)} risk.`}
            onPointerDown={(e) => {
              dragging.current = true;
              try {
                (e.currentTarget as Element).setPointerCapture(e.pointerId);
              } catch {
                /* pointer already gone; the drag works without capture */
              }
              pickFromPointer(e);
            }}
            onPointerMove={(e) => dragging.current && pickFromPointer(e)}
            onPointerUp={() => (dragging.current = false)}
            onPointerCancel={() => (dragging.current = false)}
          >
            {/* Grid */}
            {yTicks.map((t) => (
              <g key={`y${t}`}>
                <line x1={PAD.left} x2={W - PAD.right} y1={y(t)} y2={y(t)} stroke="var(--color-border)" />
                <text x={PAD.left - 8} y={y(t) + 4} textAnchor="end" style={axisText}>
                  {pts(t, 0)}%
                </text>
              </g>
            ))}
            {xTicks.map((t) => (
              <g key={`x${t}`}>
                <line x1={x(t)} x2={x(t)} y1={PAD.top} y2={H - PAD.bottom} stroke="var(--color-border)" opacity={0.5} />
                <text x={x(t)} y={H - PAD.bottom + 18} textAnchor="middle" style={axisText}>
                  {pts(t, 0)}%
                </text>
              </g>
            ))}
            <text x={(PAD.left + W - PAD.right) / 2} y={H - 8} textAnchor="middle" style={captionText}>
              Risk (volatility) →
            </text>
            <text x={-(PAD.top + H - PAD.bottom) / 2} y={16} transform="rotate(-90)" textAnchor="middle" style={captionText}>
              Expected return →
            </text>

            {/* The free lunch: between "if risk averaged" and what you get */}
            <path d={lunchPoly} fill="var(--color-accent)" opacity={0.1} />

            {/* Family of curves at ρ = −1, 0, +1 */}
            {family &&
              ghosts.map((g) => (
                <g key={g.r} opacity={0.55}>
                  <path d={path(g.all)} fill="none" stroke="var(--color-text-soft)" strokeWidth={1.25} strokeDasharray="2 4" />
                  <text x={x(g.star.vol) + (g.r === 1 ? 8 : -8)} y={y(g.star.mu) + (g.r === 1 ? 14 : 4)} textAnchor={g.r === 1 ? "start" : "end"} style={{ ...axisText, fontSize: 11 }}>
                    ρ = {g.r === 1 ? "+1" : g.r === -1 ? "−1" : "0"}
                  </text>
                </g>
              ))}

            {/* If risk simply averaged: the straight chord */}
            <line x1={x(A.sigma)} y1={y(A.mu)} x2={x(B.sigma)} y2={y(B.mu)} stroke="var(--color-muted)" strokeWidth={1.5} strokeDasharray="6 5" />

            {/* The curve: inefficient branch dashed, efficient branch solid */}
            <path d={path(cur.ineff)} fill="none" stroke="var(--color-warn)" strokeWidth={2.25} strokeDasharray="5 4" />
            <path d={path(cur.eff)} fill="none" stroke="var(--color-accent)" strokeWidth={3.25} strokeLinejoin="round" />

            {/* Minimum-variance point */}
            <circle cx={x(cur.star.vol)} cy={y(cur.star.mu)} r={6} fill="var(--color-surface)" stroke="var(--color-link)" strokeWidth={2.5} />
            <text x={x(cur.star.vol) - 10} y={y(cur.star.mu) + 4} textAnchor="end" style={{ ...axisText, fill: "var(--color-link)", fontWeight: 600 }}>
              least risk
            </text>

            {/* Asset endpoints */}
            {[A, B].map((as) => {
              const right = x(as.sigma) > W - 150;
              return (
                <g key={as.id}>
                  <circle cx={x(as.sigma)} cy={y(as.mu)} r={7} fill={as.color} stroke="var(--color-surface)" strokeWidth={2} />
                  <text x={x(as.sigma) + (right ? -12 : 12)} y={y(as.mu) - 10} textAnchor={right ? "end" : "start"} style={{ ...captionText, fill: "var(--color-text)" }}>
                    100% {as.short}
                  </text>
                </g>
              );
            })}

            {/* The free-lunch arrow: same return, less risk than the chord */}
            {freeLunch > 0.002 && (
              <g>
                <line x1={x(naiveVol)} y1={y(P.mu)} x2={x(P.vol) + 12} y2={y(P.mu)} stroke="var(--color-accent)" strokeWidth={2} markerEnd="url(#fx-arrow)" />
                <circle cx={x(naiveVol)} cy={y(P.mu)} r={3.5} fill="var(--color-muted)" />
                {/* Below the arrow and clear of the dot: the curve above it is where
                    the eye already is. The halo keeps it legible over the chord. */}
                <text
                  x={x(P.vol) + 16}
                  y={y(P.mu) + 17}
                  style={{ ...captionText, fill: "var(--color-accent)", stroke: "var(--color-surface)", strokeWidth: 3, paintOrder: "stroke" }}
                >
                  −{pts(freeLunch)} pts of risk
                </text>
              </g>
            )}
            <defs>
              <marker id="fx-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                <path d="M0,0 L10,5 L0,10 z" fill="var(--color-accent)" />
              </marker>
            </defs>

            {/* Your mix */}
            <circle cx={x(P.vol)} cy={y(P.mu)} r={14} fill="none" stroke="var(--color-accent)" strokeWidth={1.5} opacity={0.45} />
            <circle cx={x(P.vol)} cy={y(P.mu)} r={8} fill="var(--color-accent)" stroke="var(--color-surface)" strokeWidth={2} />
          </svg>
          <div className="fx-legend" aria-hidden="true">
            <span><i className="fx-key fx-key--eff" /> efficient mixes</span>
            <span><i className="fx-key fx-key--ineff" /> inefficient mixes</span>
            <span><i className="fx-key fx-key--chord" /> if risk simply averaged</span>
            <span><i className="fx-key fx-key--lunch" /> the free lunch</span>
          </div>
          <p className="fx-hint">Drag the dot along the curve, or use the sliders.</p>
        </div>

        <div className="fx-tiles">
          <div className="fx-tile">
            <span className="fx-tile-label"><Term k="Expected return" /></span>
            <span className="fx-tile-value">{pct(P.mu)}</span>
            <span className="fx-tile-sub">exactly the weighted average</span>
          </div>
          <div className="fx-tile">
            <span className="fx-tile-label">Risk (<Term k="Volatility">volatility</Term>)</span>
            <span className="fx-tile-value">{pct(P.vol)}</span>
            <span className="fx-tile-sub">the weighted average is {pct(naiveVol)}</span>
          </div>
          <div className="fx-tile fx-tile--accent">
            <span className="fx-tile-label">The free lunch</span>
            <span className="fx-tile-value">{pts(freeLunch)} pts</span>
            <span className="fx-tile-sub">less risk, same expected return</span>
          </div>
        </div>
        {onLowerBranch && (
          <p className="fx-alert">
            This mix is <Term k="Inefficient portfolio">inefficient</Term>: moving toward the least-risk point,
            with more in {hiName}, lowers risk <em>and</em> raises expected return. Nobody should stop on the dashed
            part of the curve.
          </p>
        )}
      </div>

      <div className="fx-formulas">
        <div className="fx-formula">
          <p className="fx-formula-title">Return: a plain weighted average</p>
          <p className="fx-eq">
            <Term k="Expected return">μ<sub>p</sub></Term> = <Term k="Portfolio weight">w<sub>1</sub></Term>μ<sub>1</sub> + w<sub>2</sub>μ<sub>2</sub>
          </p>
          <p className="fx-eq-num">
            = {w.toFixed(2)} × {pts(A.mu)} + {(1 - w).toFixed(2)} × {pts(B.mu)} = <strong>{pct(P.mu)}</strong>
          </p>
          <p className="fx-formula-note">
            No term for how the two move together. Correlation cannot touch expected return, which is why it is free.
          </p>
        </div>
        <div className="fx-formula">
          <p className="fx-formula-title">Risk: a weighted average plus one more term</p>
          <p className="fx-eq">
            <Term k="Variance">σ<sub>p</sub><sup>2</sup></Term> = w<sub>1</sub><sup>2</sup>
            <Term k="Volatility">σ<sub>1</sub></Term>
            <sup>2</sup> + w<sub>2</sub><sup>2</sup>σ<sub>2</sub><sup>2</sup> +{" "}
            <Term k="Covariance">
              <span className="fx-eq-cross">2w<sub>1</sub>w<sub>2</sub>ρσ<sub>1</sub>σ<sub>2</sub></span>
            </Term>
          </p>
          <VarianceWaterfall
            own1={terms.own1}
            own2={terms.own2}
            cross={terms.cross}
            crossAtOne={crossAtOne}
            nameA={A.short}
            nameB={B.short}
            colorA={A.color}
            colorB={B.color}
          />
          <p className="fx-formula-note">
            The last term is the only place <Term k="Correlation">ρ</Term> appears. At ρ = +1 it would add{" "}
            {sq(crossAtOne)} (the dashed bar); at ρ = {num(rho, 2)} it adds {sq(terms.cross)}. Take the square
            root of the total to get back to risk: √{sq(Math.max(0, terms.own1 + terms.own2 + terms.cross))} = {pct(P.vol)}.
          </p>
        </div>
      </div>

      <div className="ls-predicts">
        <PredictCard
          step="1 of 3"
          objective="Objectives 1 and 3"
          question={
            <>
              Start with 100% Treasuries, the safest asset here. Can moving some money into stocks, which swing{" "}
              {(S.sigma / T.sigma).toFixed(1)} times as much, make the portfolio <em>less</em> risky?
            </>
          }
          options={[
            { label: "No: adding a riskier asset can only add risk", correct: false },
            { label: "Yes", correct: true },
          ]}
          onReveal={() => {
            toStocksTreasuries();
            setW(0);
            setRho(rST);
            setTimeout(() => animateTo({ w: wMinST, rho: rST }, 1400), 350);
          }}
          explain={
            <p>
              Yes. With about {pct(wMinST, 0)} in stocks, risk falls from {pct(T.sigma)} to {pct(minST.vol)} while
              expected return rises from {pct(T.mu)} to {pct(minST.mu)}. The two barely move together (ρ ={" "}
              {num(rST, 2)}), so stocks' swings partly cancel the bonds'. That makes 100% Treasuries{" "}
              <strong>inefficient</strong>: another mix beats it on both counts. The safest asset is not the safest
              portfolio.
            </p>
          }
        />
        <PredictCard
          step="2 of 3"
          objective="Objective 2"
          question={<>What happens to the curve if stocks and Treasuries moved in perfect lockstep, ρ = +1?</>}
          options={[
            { label: "It bows out further to the left", correct: false },
            { label: "It straightens into the dashed line", correct: true },
            { label: "Nothing: correlation only changes returns", correct: false },
          ]}
          onReveal={() => {
            toStocksTreasuries();
            setFamily(true);
            animateTo({ rho: 1, w: 0.5 });
          }}
          explain={
            <p>
              It straightens. At ρ = +1 the two rise and fall together, nothing cancels, and risk is just the weighted
              average: the curve lies on the dashed line and the free lunch is zero. Watch the dot: it slid
              sideways, never up or down. Correlation moves risk and never expected return.
            </p>
          }
        />
        <PredictCard
          step="3 of 3"
          objective="Objective 2"
          question={<>Now the opposite extreme, ρ = −1. Is there a mix with no risk at all?</>}
          options={[
            { label: "Yes", correct: true },
            { label: "No: some risk always remains", correct: false },
          ]}
          onReveal={() => {
            toStocksTreasuries();
            setFamily(true);
            animateTo({ rho: -1, w: wZero });
          }}
          explain={
            <p>
              Yes. At about {pct(wZero, 0)} stocks, every swing in one is met by an equal and opposite swing in the
              other, and the curve touches zero risk. The weight is σ<sub>2</sub> / (σ<sub>1</sub> + σ<sub>2</sub>),
              so the calmer asset gets more. No two real risky assets are perfectly opposed, so this is a limit you
              can approach but never buy. Every real correlation sits somewhere between the two dashed extremes.
            </p>
          }
        />
      </div>
    </div>
  );
}

/**
 * The variance formula, drawn: each term a bar, stacked left to right, ending
 * at the portfolio's variance. The cross term runs backward when ρ < 0. A
 * dashed ghost shows what the cross term would be at ρ = +1, which is the
 * whole free lunch in one comparison.
 */
function VarianceWaterfall({
  own1,
  own2,
  cross,
  crossAtOne,
  nameA,
  nameB,
  colorA,
  colorB,
}: {
  own1: number;
  own2: number;
  cross: number;
  crossAtOne: number;
  nameA: string;
  nameB: string;
  colorA: string;
  colorB: string;
}) {
  const total = own1 + own2 + cross;
  const max = Math.max(own1 + own2 + crossAtOne, own1 + own2, 1e-9);
  const WW = 560;
  const L = 150;
  const R = 70;
  const sx = (v: number) => L + (v / max) * (WW - L - R);
  const rowH = 26;
  const rows: { label: string; from: number; to: number; color: string; value: number; ghost?: number }[] = [
    { label: `${nameA}'s own risk`, from: 0, to: own1, color: colorA, value: own1 },
    { label: `${nameB}'s own risk`, from: own1, to: own1 + own2, color: colorB, value: own2 },
    {
      label: "How they move together",
      from: own1 + own2,
      to: total,
      color: cross < 0 ? "var(--color-accent)" : "var(--color-warn)",
      value: cross,
      ghost: own1 + own2 + crossAtOne,
    },
    { label: "Portfolio variance", from: 0, to: total, color: "var(--color-text-soft)", value: total },
  ];
  const HH = rows.length * rowH + 8;
  return (
    <svg viewBox={`0 0 ${WW} ${HH}`} className="fx-svg" role="img" aria-label={`Variance terms: ${num(own1 * 1e4, 1)} plus ${num(own2 * 1e4, 1)} plus ${num(cross * 1e4, 1)} equals ${num(Math.max(0, total) * 1e4, 1)}, in percent squared.`}>
      {rows.map((r, i) => {
        const yy = 4 + i * rowH;
        const x0 = sx(Math.min(r.from, r.to));
        const x1 = sx(Math.max(r.from, r.to));
        return (
          <g key={r.label}>
            <text x={L - 8} y={yy + 15} textAnchor="end" style={{ ...axisText, fontSize: 11.5, fill: i === 3 ? "var(--color-text)" : "var(--color-text-soft)", fontWeight: i === 3 ? 700 : 400 }}>
              {r.label}
            </text>
            {r.ghost != null && (
              <rect x={sx(r.from)} y={yy + 4} width={Math.max(0, sx(r.ghost) - sx(r.from))} height={rowH - 10} fill="none" stroke="var(--color-muted)" strokeDasharray="4 3" rx={3} />
            )}
            <rect x={x0} y={yy + 4} width={Math.max(1.5, x1 - x0)} height={rowH - 10} fill={r.color} opacity={i === 3 ? 0.55 : 0.85} rx={3} />
            {i < 3 && <line x1={sx(r.to)} x2={sx(r.to)} y1={yy + rowH - 6} y2={yy + rowH + 4} stroke="var(--color-muted)" strokeDasharray="2 2" />}
            <text x={Math.max(x1, r.ghost != null ? sx(r.ghost) : x1) + 6} y={yy + 15} style={{ ...axisText, fontSize: 11.5, fill: "var(--color-text)" }}>
              {(() => {
                const v = num(r.value * 1e4, 1);
                return v.startsWith("\u2212") || i === 0 || i === 3 ? v : `+${v}`;
              })()}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
