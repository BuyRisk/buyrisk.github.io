import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { axisText, captionText, linePath, niceTicks, svgPoint } from "../lib/chart";
import {
  efficientAtVol,
  exactFrontier,
  riskFreeMix,
  sharpe,
  tangencyPortfolio,
  type FrontierPoint,
} from "../lib/portfolio";
import { FRONTIER_ASSETS, FRONTIER_SPAN, statsFor, type FrontierId } from "../data/frontier-assets";
import PredictCard from "./PredictCard";
import ResetButton from "./ResetButton";
import Term from "./Term";

/**
 * Add a safe asset: T-bills, the capital market line and the tangency portfolio.
 *
 * Same assets and same frontier as Part 2, plus T-bills treated as riskless
 * over a one-year horizon. Pick a risky mix on the frontier (drag it, or use
 * its slider) and a straight line runs from T-bills through it: every split
 * between the two lands on that line, because a riskless asset neither swings
 * nor co-moves. The line's slope is the mix's Sharpe ratio. Wherever the curve
 * rises above the line it is shaded: a better trade-off the line misses. Steepen
 * the line until no curve pokes above it and you have found the tangency
 * portfolio, and the line is the capital market line.
 *
 * Learning objective served: O4 (a safe asset makes mixes straight lines; the
 * steepest line, through the tangency portfolio, beats every other risky mix;
 * the separation theorem). See docs/backwards-design-diversification.md.
 *
 * Built to grow into a fuller tangency lesson: `ids` lets a later page change
 * the risky menu, and the line beyond the risky mix is already drawn (dotted)
 * as the borrowing region, which this page names but does not yet let you use.
 */

const DEFAULT_IDS: readonly FrontierId[] = ["us-stocks", "treasuries", "gold"];
const W = 640;
const H = 420;
const PAD = { top: 22, right: 26, bottom: 48, left: 58 };
/** Sharpe ratio within this of the best counts as having found the tangency. */
const AT_TANGENCY = 0.002;
// 80% risky: far enough right that, once the line is steep, your dot sits where
// the curve also has portfolios, so the comparison tile has something to say.
const DEFAULT_SPLIT = 0.8;

const pct = (x: number, dp = 1) => `${(x * 100).toFixed(dp)}%`;
const pts = (x: number, dp = 1) => (Math.abs(x) * 100).toFixed(dp);
const snap = (v: number) => Math.round(v * 100) / 100;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
/** Asset names mid-sentence: "stocks", "gold", but Treasuries and T-bills keep their capital. */
const lower = (name: string) => (/^T(reasur|-bill)/.test(name) ? name : name.toLowerCase());

const prefersReducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

export default function SafeAssetLab({ ids = DEFAULT_IDS }: { ids?: readonly FrontierId[] }) {
  const assets = ids.map((id) => FRONTIER_ASSETS[id]);
  const rf = FRONTIER_ASSETS.tbills.mu;
  const { mus, sigmas, cov } = useMemo(() => statsFor(ids), [ids]);
  const F = useMemo(() => exactFrontier(mus, cov, 80), [mus, cov]);
  const T = useMemo(() => tangencyPortfolio(mus, cov, rf) ?? F.minVar, [mus, cov, rf, F]);
  const top = F.efficient[F.efficient.length - 1];

  // The risky mix is a point on the efficient frontier, addressed by its risk.
  // It starts at the minimum-variance mix: the natural first guess for "the
  // safest thing to pair with cash", and a visibly wrong one.
  const [pVol, setPVol] = useState(F.minVar.vol);
  const [split, setSplit] = useState(DEFAULT_SPLIT);
  const [showBest, setShowBest] = useState(false);
  const [showInvestors, setShowInvestors] = useState(false);

  const riskyAt = useCallback(
    (v: number): FrontierPoint => {
      if (v <= F.minVar.vol) return F.minVar;
      if (v >= top.vol) return top;
      return efficientAtVol(mus, cov, v, F.minVar) ?? F.minVar;
    },
    [F, top, mus, cov]
  );
  const P = useMemo(() => riskyAt(pVol), [riskyAt, pVol]);
  const sP = sharpe(P.mu, P.vol, rf);
  const sT = sharpe(T.mu, T.vol, rf);
  const atTangency = sT - sP < AT_TANGENCY;
  const you = riskFreeMix(split, rf, P);

  // The best all-risky portfolio at your risk, for the comparison tile.
  const curveAt = you.vol >= F.minVar.vol ? efficientAtVol(mus, cov, you.vol, F.minVar) : null;
  const gap = curveAt ? you.mu - curveAt.mu : 0;

  // --- Animation: buttons and predict cards drive the chart -----------------
  const raf = useRef<number | null>(null);
  const stateRef = useRef({ pVol, split });
  stateRef.current = { pVol, split };
  const animateTo = useCallback((target: { pVol?: number; split?: number }, ms = 1100) => {
    if (raf.current != null) cancelAnimationFrame(raf.current);
    const from = { ...stateRef.current };
    const to = { pVol: target.pVol ?? from.pVol, split: target.split ?? from.split };
    if (prefersReducedMotion()) {
      setPVol(to.pVol);
      setSplit(to.split);
      return;
    }
    const t0 = performance.now();
    const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
    const tick = (now: number) => {
      const t = Math.min(1, (now - t0) / ms);
      const e = ease(t);
      setPVol(from.pVol + (to.pVol - from.pVol) * e);
      setSplit(from.split + (to.split - from.split) * e);
      if (t < 1) raf.current = requestAnimationFrame(tick);
      else raf.current = null;
    };
    raf.current = requestAnimationFrame(tick);
  }, []);
  useEffect(
    () => () => {
      if (raf.current != null) cancelAnimationFrame(raf.current);
    },
    []
  );
  const stopAnimation = () => {
    if (raf.current != null) cancelAnimationFrame(raf.current);
    raf.current = null;
  };

  // --- Scales ------------------------------------------------------------------
  const xTicks = niceTicks(Math.max(...sigmas) * 1.08, 5);
  const yTicks = niceTicks(Math.max(...mus) * 1.12, 5);
  const xMax = xTicks[xTicks.length - 1];
  const yMax = yTicks[yTicks.length - 1];
  const x = (v: number) => snap(PAD.left + (v / xMax) * (W - PAD.left - PAD.right));
  const y = (m: number) => snap(H - PAD.bottom - (m / yMax) * (H - PAD.top - PAD.bottom));
  const path = (ps: { vol: number; mu: number }[]) => linePath(ps, (p) => x(p.vol), (p) => y(p.mu));
  const volAtX = (px: number) => ((px - PAD.left) / (W - PAD.left - PAD.right)) * xMax;
  const lineAt = (s: number, v: number) => rf + s * v;

  // Where the curve rises above your line: the trade-offs the line misses.
  // The efficient branch is concave, so the region is one contiguous run.
  const above = F.efficient.filter((p) => p.mu > lineAt(sP, p.vol) + 1e-5);
  const beaten =
    above.length >= 2
      ? path(above) +
        " " +
        [...above]
          .reverse()
          .map((p) => `L${x(p.vol)},${y(lineAt(sP, p.vol))}`)
          .join(" ") +
        " Z"
      : "";
  // Label the sliver from above the curve, at the middle of its run: above the
  // efficient frontier nothing is plotted, so the label never lands on an asset.
  const sliverAt = above.length ? above[Math.floor(above.length / 2)] : null;

  // Your line's angle on screen, so its slope label can lie along it. The label
  // sits just below the line, on whichever side of your dot has more room.
  const angle = (Math.atan2(y(lineAt(sP, xMax)) - y(rf), x(xMax) - x(0)) * 180) / Math.PI;
  const labelV = Math.max(xMax * 0.07, P.vol * (split > 0.5 ? 0.3 : 0.75));

  // --- Pointer: drag the risky mix along the curve, or yourself along the line
  const svgRef = useRef<SVGSVGElement>(null);
  const [drag, setDrag] = useState<"risky" | "you" | null>(null);
  // The ref is what pointer handlers read: a move arriving before React re-renders
  // (a fast flick) would otherwise still see the old, null drag in the closure.
  const dragRef = useRef<"risky" | "you" | null>(null);
  const [near, setNear] = useState(false);
  const toSvg = (e: React.PointerEvent) =>
    svgRef.current ? svgPoint(svgRef.current, e.clientX, e.clientY) : null;
  const hit = (p: { x: number; y: number }): "risky" | "you" | null => {
    const d2 = (vx: number, vy: number) => (vx - p.x) ** 2 + (vy - p.y) ** 2;
    if (d2(x(you.vol), y(you.mu)) < 18 * 18) return "you";
    if (d2(x(P.vol), y(P.mu)) < 22 * 22) return "risky";
    if (F.efficient.some((q) => d2(x(q.vol), y(q.mu)) < 24 * 24)) return "risky";
    return null;
  };
  const dragTo = (kind: "risky" | "you", p: { x: number; y: number }) => {
    const v = volAtX(p.x);
    if (kind === "risky") setPVol(clamp(v, F.minVar.vol, top.vol));
    else setSplit(clamp(v / P.vol, 0, 1));
  };
  const onPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    const p = toSvg(e);
    if (!p) return;
    const kind = hit(p);
    if (!kind) return;
    stopAnimation();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* pointer already gone; the drag works without capture */
    }
    dragRef.current = kind;
    setDrag(kind);
    dragTo(kind, p);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const p = toSvg(e);
    if (!p) return;
    if (dragRef.current) dragTo(dragRef.current, p);
    else setNear(hit(p) != null);
  };
  const endDrag = () => {
    dragRef.current = null;
    setDrag(null);
  };

  const reset = () => {
    stopAnimation();
    setPVol(F.minVar.vol);
    setSplit(DEFAULT_SPLIT);
    setShowBest(false);
    setShowInvestors(false);
  };
  const findSteepest = () => {
    setShowBest(true);
    animateTo({ pVol: T.vol }, 1200);
  };

  const mixLabel = (p: FrontierPoint) =>
    assets
      .map((as, k) => ({ as, w: p.weights[k] }))
      .filter((m) => m.w >= 0.005)
      .map((m) => `${pct(m.w, 0)} ${lower(m.as.short)}`)
      .join(", ");
  const richest = assets.reduce((a, b) => (b.mu > a.mu ? b : a));
  const cautious = riskFreeMix(0.35, rf, T);

  return (
    <div className="fx">
      <div className="fx-controls">
        <ResetButton onReset={reset} />

        <div>
          <p className="fx-field-label">The risky mix</p>
          <div className="fx-mix" aria-live="polite">
            {assets.map((as, k) => (
              <span key={as.id}>
                <i className="wl-swatch" style={{ background: as.color }} /> {as.short} <strong>{pct(P.weights[k], 0)}</strong>
              </span>
            ))}
          </div>
          <p className="fx-mix-stats">
            {pct(P.mu)} return, {pct(P.vol)} risk · <Term k="Sharpe ratio">Sharpe ratio</Term>{" "}
            <strong>{sP.toFixed(2)}</strong>
          </p>
        </div>
        <label className="wl-slider">
          <span>Slide it along the frontier</span>
          <input
            type="range"
            min={F.minVar.vol}
            max={top.vol}
            step={0.0005}
            value={pVol}
            aria-label="Risk of the risky mix, moving along the efficient frontier"
            onChange={(e) => {
              stopAnimation();
              setPVol(Number(e.target.value));
            }}
          />
        </label>

        <label className="wl-slider">
          <span>
            Your split: <strong>{pct(split, 0)}</strong> risky mix · {pct(1 - split, 0)} T-bills
          </span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={split}
            aria-label="Share of your money in the risky mix; the rest is in T-bills"
            onChange={(e) => {
              stopAnimation();
              setSplit(Number(e.target.value));
            }}
          />
        </label>

        <button type="button" className="wl-btn" onClick={findSteepest} disabled={atTangency && showBest}>
          Find the steepest line
        </button>

        <p className="fx-fine">
          T-bills averaged {pct(rf)} a year, {FRONTIER_SPAN}, and are treated as riskless: a one-year bill pays exactly
          what it promised. (Their {pct(FRONTIER_ASSETS.tbills.sigma)} year-to-year spread in the data is the rate
          changing between years, each known on the day you bought.) The risky menu and its statistics are Part 2's.
          No short-selling, no borrowing.
        </p>
      </div>

      <div className="fx-stage">
        <div className="fx-chartcard">
          <svg
            ref={svgRef}
            viewBox={`0 0 ${W} ${H}`}
            className={`fx-svg${near || drag ? " fx-svg--drag" : ""}${drag ? " is-dragging" : ""}`}
            role="img"
            aria-label={`T-bills at ${pct(rf)} with no risk, and the efficient frontier of ${assets
              .map((a) => a.name)
              .join(", ")}. A straight line runs from T-bills through your risky mix (${mixLabel(P)}), slope ${sP.toFixed(
              2
            )}; the steepest possible, through the tangency portfolio, has slope ${sT.toFixed(2)}. Your split: ${pct(
              you.mu
            )} return at ${pct(you.vol)} risk.`}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            onPointerLeave={() => !drag && setNear(false)}
          >
            <defs>
              <clipPath id="sa-plot">
                <rect x={PAD.left} y={PAD.top} width={W - PAD.left - PAD.right} height={H - PAD.top - PAD.bottom} />
              </clipPath>
            </defs>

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
            <text x={(PAD.left + W - PAD.right) / 2} y={H - 8} textAnchor="middle" style={captionText}>
              Risk (volatility) →
            </text>
            <text x={-(PAD.top + H - PAD.bottom) / 2} y={16} transform="rotate(-90)" textAnchor="middle" style={captionText}>
              Expected return →
            </text>

            <g clipPath="url(#sa-plot)">
              {/* Where the curve beats your line */}
              {beaten && <path d={beaten} fill="var(--color-warn)" opacity={0.18} />}

              {/* The steepest line, once asked for */}
              {showBest && !atTangency && (
                <line
                  x1={x(0)}
                  y1={y(rf)}
                  x2={x(xMax)}
                  y2={y(lineAt(sT, xMax))}
                  stroke="var(--color-link)"
                  strokeWidth={1.5}
                  strokeDasharray="6 5"
                  opacity={0.7}
                />
              )}

              {/* Your line: solid where you can be (lending), dotted beyond (borrowing) */}
              <line
                x1={x(P.vol)}
                y1={y(P.mu)}
                x2={x(xMax)}
                y2={y(lineAt(sP, xMax))}
                stroke="var(--color-link)"
                strokeWidth={2}
                strokeDasharray="2 5"
                strokeLinecap="round"
                opacity={0.8}
              />
              <line
                x1={x(0)}
                y1={y(rf)}
                x2={x(P.vol)}
                y2={y(P.mu)}
                stroke="var(--color-link)"
                strokeWidth={atTangency ? 4 : 2.75}
                strokeLinecap="round"
              />
            </g>

            {/* Frontier */}
            <path d={path(F.inefficient)} fill="none" stroke="var(--color-warn)" strokeWidth={2} strokeDasharray="5 4" />
            <path d={path(F.efficient)} fill="none" stroke="var(--color-accent)" strokeWidth={3.5} strokeLinejoin="round" />

            {/* Assets */}
            {assets.map((as, k) => {
              const right = x(sigmas[k]) > W - 120;
              return (
                <g key={as.id}>
                  <circle cx={x(sigmas[k])} cy={y(mus[k])} r={6} fill={as.color} stroke="var(--color-surface)" strokeWidth={2} />
                  <text
                    x={x(sigmas[k]) + (right ? -11 : 11)}
                    y={y(mus[k]) + 4}
                    textAnchor={right ? "end" : "start"}
                    style={{ ...captionText, fill: "var(--color-text)" }}
                  >
                    {as.short}
                  </text>
                </g>
              );
            })}

            {/* T-bills: the safe asset, at zero risk */}
            <rect
              x={x(0) - 6}
              y={y(rf) - 6}
              width={12}
              height={12}
              rx={2}
              fill={FRONTIER_ASSETS.tbills.color}
              stroke="var(--color-surface)"
              strokeWidth={2}
            />
            <text x={x(0) + 10} y={y(rf) + 20} style={{ ...captionText, fill: "var(--color-text)" }}>
              T-bills: the safe asset
            </text>

            {/* Slope label, lying along your line, just above it, on the side away from your dot */}
            <text
              x={x(labelV)}
              y={y(lineAt(sP, labelV)) - 9}
              transform={`rotate(${angle.toFixed(2)} ${x(labelV)} ${y(lineAt(sP, labelV)) - 9})`}
              textAnchor="middle"
              style={{ ...captionText, fill: "var(--color-link)", stroke: "var(--color-surface)", strokeWidth: 3, paintOrder: "stroke" }}
            >
              slope {sP.toFixed(2)}
            </text>

            {/* The dotted borrowing segment is named in the legend, not on the
                chart: its far end runs past the riskiest asset's label. */}

            {/* The curve beating your line */}
            {sliverAt && beaten && (
              <text
                x={x(sliverAt.vol) - 10}
                y={y(sliverAt.mu) - 14}
                textAnchor="end"
                style={{ ...captionText, fill: "var(--color-warn)", stroke: "var(--color-surface)", strokeWidth: 3, paintOrder: "stroke" }}
              >
                the curve beats your line here
              </text>
            )}

            {/* Tangency portfolio, when found or asked for */}
            {(showBest || atTangency) && (
              <g>
                <circle cx={x(T.vol)} cy={y(T.mu)} r={11} fill="none" stroke="var(--color-link)" strokeWidth={2} />
                <text
                  x={x(T.vol) - 14}
                  y={y(T.mu) - 12}
                  textAnchor="end"
                  style={{ ...captionText, fill: "var(--color-link)", fontWeight: 700, stroke: "var(--color-surface)", strokeWidth: 3, paintOrder: "stroke" }}
                >
                  tangency portfolio
                </text>
              </g>
            )}

            {/* Two investors on one line: the separation theorem */}
            {showInvestors && (
              <g>
                <circle cx={x(cautious.vol)} cy={y(cautious.mu)} r={5} fill="var(--color-text-soft)" />
                <text x={x(cautious.vol)} y={y(cautious.mu) + 20} textAnchor="middle" style={{ ...axisText, fill: "var(--color-text)" }}>
                  cautious
                </text>
                <circle cx={x(T.vol)} cy={y(T.mu)} r={5} fill="var(--color-text-soft)" />
                <text x={x(T.vol) + 14} y={y(T.mu) + 18} style={{ ...axisText, fill: "var(--color-text)" }}>
                  bold
                </text>
              </g>
            )}

            {/* The risky mix, on the frontier */}
            <circle cx={x(P.vol)} cy={y(P.mu)} r={9} fill="var(--color-surface)" stroke="var(--color-text)" strokeWidth={2.5} />
            <text
              x={x(P.vol) + 14}
              y={y(P.mu) + 18}
              style={{ ...captionText, fill: "var(--color-text)", stroke: "var(--color-surface)", strokeWidth: 3, paintOrder: "stroke" }}
            >
              risky mix
            </text>

            {/* You, on the line */}
            <circle cx={x(you.vol)} cy={y(you.mu)} r={12} fill="none" stroke="var(--color-text)" strokeWidth={1.5} opacity={0.45} />
            <circle cx={x(you.vol)} cy={y(you.mu)} r={7} fill="var(--color-text)" stroke="var(--color-surface)" strokeWidth={2} />
            <text
              x={x(you.vol)}
              y={y(you.mu) - 17}
              textAnchor="middle"
              style={{ ...captionText, fill: "var(--color-text)", fontWeight: 700, stroke: "var(--color-surface)", strokeWidth: 3, paintOrder: "stroke" }}
            >
              you
            </text>
          </svg>
          <div className="fx-legend" aria-hidden="true">
            <span><i className="fx-key fx-key--eff" /> efficient frontier</span>
            <span><i className="fx-key fx-key--line" /> T-bills + the risky mix</span>
            <span><i className="fx-key fx-key--borrow" /> needs borrowing</span>
            <span><i className="fx-key fx-key--beaten" /> curve beats the line</span>
          </div>
          <p className="fx-hint">Drag the ring along the curve to change the risky mix, or drag your dot along the line.</p>
        </div>

        <div className="fx-tiles">
          <div className="fx-tile">
            <span className="fx-tile-label"><Term k="Expected return" /></span>
            <span className="fx-tile-value">{pct(you.mu)}</span>
            <span className="fx-tile-sub">
              {pct(split, 0)} of the way from T-bills' {pct(rf)} to the mix's {pct(P.mu)}
            </span>
          </div>
          <div className="fx-tile">
            <span className="fx-tile-label">Risk (<Term k="Volatility">volatility</Term>)</span>
            <span className="fx-tile-value">{pct(you.vol)}</span>
            <span className="fx-tile-sub">
              exactly {pct(split, 0)} of the mix's {pct(P.vol)}: a straight line
            </span>
          </div>
          {curveAt ? (
            <div className={`fx-tile${gap > 0.0005 ? " fx-tile--accent" : ""}${gap < -0.0005 ? " fx-tile--warn" : ""}`}>
              <span className="fx-tile-label">Against the curve</span>
              <span className="fx-tile-value">
                {Math.abs(gap) <= 0.0005 ? "even" : `${gap > 0 ? "+" : "\u2212"}${pts(gap)} pts`}
              </span>
              <span className="fx-tile-sub">
                {gap > 0.0005
                  ? "more return than any all-risky mix at this risk"
                  : gap < -0.0005
                    ? "the curve beats this split: steepen your line"
                    : "level with the best all-risky mix at this risk"}
              </span>
            </div>
          ) : (
            <div className="fx-tile fx-tile--accent">
              <span className="fx-tile-label">Against the curve</span>
              <span className="fx-tile-value">safer</span>
              <span className="fx-tile-sub">than any all-risky mix: nothing on the curve is this safe</span>
            </div>
          )}
        </div>

        <div className={`fx-verdict${atTangency ? " fx-verdict--ok" : ""}`} aria-live="polite">
          {atTangency ? (
            <p>
              <strong>The steepest line.</strong> This risky mix, {mixLabel(T)}, is the{" "}
              <Term k="Tangency portfolio">tangency portfolio</Term>: the line from T-bills just touches the curve here
              and nothing rises above it. That line is the <Term k="Capital market line">capital market line</Term>.
              Its slope, {sT.toFixed(2)}, beats {lower(richest.short)} alone (
              {sharpe(richest.mu, richest.sigma, rf).toFixed(2)}) and the minimum-variance mix (
              {sharpe(F.minVar.mu, F.minVar.vol, rf).toFixed(2)}).
            </p>
          ) : (
            <p>
              Your line climbs {sP.toFixed(2)} points of return for each point of risk; the steepest line from T-bills
              climbs {sT.toFixed(2)}. The shaded sliver is where the curve beats your line. Drag the ring{" "}
              {P.vol < T.vol ? "up the curve" : "back down the curve"} until the sliver disappears.
            </p>
          )}
        </div>
      </div>

      <div className="ls-predicts">
        <PredictCard
          step="1 of 3"
          objective="Objective 4"
          question={
            <>
              Put half your money in {lower(richest.short)}, with {pct(richest.sigma)} risk, and half in T-bills,
              with none. What is the mix's risk?
            </>
          }
          options={[
            { label: "Less than half, thanks to diversification", correct: false },
            { label: `Exactly half: ${pct(richest.sigma / 2)}`, correct: true },
            { label: "More than half", correct: false },
          ]}
          onReveal={() => {
            setShowBest(false);
            setShowInvestors(false);
            animateTo({ pVol: top.vol, split: 0.5 }, 1200);
          }}
          explain={
            <p>
              Exactly half. Diversification cancels swings against other swings, and T-bills have none to cancel or
              add. So risk falls in a straight line as you move money to T-bills, and every split between T-bills and
              one risky mix sits on a straight line, not a curve like Parts 1 and 2. Return moves along the same line.
            </p>
          }
        />
        <PredictCard
          step="2 of 3"
          objective="Objective 4"
          question="With T-bills on the menu, which risky mix should you pair them with?"
          options={[
            { label: "The minimum-variance mix: the safest", correct: false },
            { label: `100% ${lower(richest.short)}: the highest return`, correct: false },
            { label: "Whichever makes the line from T-bills steepest", correct: true },
          ]}
          onReveal={() => {
            setShowInvestors(false);
            setShowBest(true);
            setPVol(F.minVar.vol);
            setTimeout(() => animateTo({ pVol: T.vol, split: DEFAULT_SPLIT }, 1500), 300);
          }}
          explain={
            <p>
              The steepest line. Its slope is the <Term k="Sharpe ratio">Sharpe ratio</Term>, return above T-bills per
              point of risk, and a steeper line pays more at every level of risk. It is steepest where it just touches
              the curve: the tangency portfolio, here {mixLabel(T)}. At the minimum-variance mix's {pct(F.minVar.vol)}{" "}
              risk, its line expects {pct(lineAt(sT, F.minVar.vol))}, against {pct(F.minVar.mu)} for that mix itself.
            </p>
          }
        />
        <PredictCard
          step="3 of 3"
          objective="Objective 4"
          question="A cautious investor and a bold one share this menu, T-bills included. In theory, how should their risky mixes differ?"
          options={[
            { label: "The cautious one's mix leans on Treasuries and gold", correct: false },
            { label: "They don't: same risky mix, different amounts of T-bills", correct: true },
            { label: `The bold one should hold only ${lower(richest.short)}`, correct: false },
          ]}
          onReveal={() => {
            setShowBest(true);
            setShowInvestors(true);
            animateTo({ pVol: T.vol, split: 0.35 }, 1200);
          }}
          explain={
            <>
              <p>
                They don't. Both hold the tangency portfolio; the cautious one simply keeps more in T-bills. Picking
                the risky mix and picking how much risk to take are separate decisions, James Tobin's 1958{" "}
                <Term k="Separation theorem">separation theorem</Term>.
              </p>
              <p>
                Two honest limits. Going past the tangency point along the line means borrowing at the T-bill rate,
                which individuals can't quite do; without it, the bold move up the curve instead. And the tangency
                point moves with the expected-return estimates, the least certain inputs (Part 2's alternate
                histories), so treat it as a direction, not a recipe.
              </p>
            </>
          }
        />
      </div>
    </div>
  );
}
