import { useMemo, useRef, useState } from "react";
import { axisText, captionText, linePath, niceTicks, svgPoint } from "../lib/chart";
import {
  efficientAtVol,
  exactFrontier,
  minVariancePortfolio,
  portfolioReturn,
  portfolioVol,
  randomPortfolios,
  resampledMoments,
  type FrontierPoint,
} from "../lib/portfolio";
import {
  FRONTIER_ASSETS,
  FRONTIER_IDS,
  FRONTIER_SPAN,
  FRONTIER_YEARS,
  statsFor,
  type FrontierId,
} from "../data/frontier-assets";
import ResetButton from "./ResetButton";
import Term from "./Term";

/**
 * The efficient frontier: the lesson's primary objective, as a lab.
 *
 * Pick which real asset classes are on the menu. The chart shows everything
 * you could build from them (the feasible set, as a faint cloud), its exact
 * long-only efficient frontier (solved, not traced from the cloud), and your
 * own portfolio. When your portfolio sits below the frontier, two arrows show
 * what beats it: the frontier portfolio straight above (same risk, more
 * return) and straight to the left (same return, less risk), with the region
 * of portfolios that beat it on both shaded.
 *
 * Under the chart, on the same risk axis, the transition map shows what the
 * frontier is made of: the mix at every point, so "move right along the
 * frontier" becomes "swap the safe assets for the risky ones". Last, an honest
 * stress test: redraw the frontier from 40 alternate 98-year histories of the
 * same world (Michaud's resampling) and watch how much the high-return end,
 * and the mix behind it, wobbles.
 *
 * Learning objectives served: O3 (read a frontier; find the minimum-variance
 * portfolio; name what beats an inefficient one) and O5 (estimation error).
 */

const DEFAULT_IDS: FrontierId[] = ["us-stocks", "treasuries", "gold"];
const W = 640;
const H = 420;
const MAP_H = 170;
const PAD = { top: 22, right: 26, bottom: 48, left: 58 };
const CLOUD_N = 1400;
const RESAMPLES = 40;
const EFFICIENT_TOL = 0.0005; // within 0.05 pts of the frontier counts as on it

const pct = (x: number, dp = 1) => `${(x * 100).toFixed(dp)}%`;
const pts = (x: number, dp = 1) => (x * 100).toFixed(dp);

type Raw = Record<FrontierId, number>;
const zeroRaw = (): Raw => Object.fromEntries(FRONTIER_IDS.map((id) => [id, 0])) as Raw;
const rawWith = (pairs: Partial<Raw>): Raw => ({ ...zeroRaw(), ...pairs });

export default function FrontierLab() {
  const [ids, setIds] = useState<FrontierId[]>(DEFAULT_IDS);
  const [raw, setRaw] = useState<Raw>(() => rawWith({ treasuries: 100 }));
  const [hover, setHover] = useState<number | null>(null);
  const [dragging, setDragging] = useState(false);
  const draggingRef = useRef(false); // read by pointer handlers; see SafeAssetLab
  const [resample, setResample] = useState(false);
  const [seed, setSeed] = useState(1952);

  const assets = ids.map((id) => FRONTIER_ASSETS[id]);
  const { mus, sigmas, cov } = useMemo(() => statsFor(ids), [ids]);
  const F = useMemo(() => exactFrontier(mus, cov, 70), [mus, cov]);
  const cloud = useMemo(() => randomPortfolios(mus, cov, CLOUD_N, 20261226), [mus, cov]);
  const fullCurve = useMemo(() => [...F.inefficient, ...F.efficient.slice(1)], [F]);

  // Your weights: the raw sliders over the selected assets, normalized.
  const weights = useMemo(() => {
    const r = ids.map((id) => Math.max(0, raw[id]));
    const s = r.reduce((a, b) => a + b, 0);
    return s > 0 ? r.map((v) => v / s) : ids.map(() => 1 / ids.length);
  }, [ids, raw]);
  const you = { mu: portfolioReturn(weights, mus), vol: portfolioVol(weights, cov) };

  // What beats you: straight up (same risk) and straight left (same return).
  const up = efficientAtVol(mus, cov, you.vol, F.minVar);
  const left = minVariancePortfolio(mus, cov, you.mu);
  const gapUp = up ? up.mu - you.mu : 0;
  const gapLeft = left ? you.vol - left.vol : 0;
  const efficient = gapUp < EFFICIENT_TOL && gapLeft < 0.0015;
  const belowMinVar = you.mu < F.minVar.mu - 1e-9;

  // Resampled frontiers (computed only while the view is on).
  const resampled = useMemo(() => {
    if (!resample) return [];
    return resampledMoments(mus, cov, FRONTIER_YEARS, RESAMPLES, seed).map((m) => exactFrontier(m.mus, m.cov, 26).efficient);
  }, [resample, mus, cov, seed]);

  // Assets the frontier never uses, so the page can say so honestly.
  const unused = assets.filter((_, k) => F.efficient.every((p) => p.weights[k] < 0.005));

  // --- Scales ------------------------------------------------------------------
  const xTicks = niceTicks(Math.max(...sigmas) * 1.08, 5);
  const yTicks = niceTicks(Math.max(...mus) * 1.12, 5);
  const xMax = xTicks.at(-1)!;
  const yMax = yTicks.at(-1)!;
  // Snapped to 0.01px so the server render and the browser agree to the digit
  // (otherwise React reports a hydration mismatch on the cloud).
  const snap = (v: number) => Math.round(v * 100) / 100;
  const x = (v: number) => snap(PAD.left + (v / xMax) * (W - PAD.left - PAD.right));
  const y = (m: number) => snap(H - PAD.bottom - (m / yMax) * (H - PAD.top - PAD.bottom));
  const path = (ps: { vol: number; mu: number }[]) => linePath(ps, (p) => x(p.vol), (p) => y(p.mu));

  // The cursor the transition map follows: the hovered frontier point, else
  // your portfolio's twin on the frontier at the same risk.
  const cursor: FrontierPoint = hover != null ? F.efficient[hover] : up ?? F.minVar;

  // --- Weight controls -------------------------------------------------------
  const setWeight = (k: number, target: number) => {
    const t = Math.min(1, Math.max(0, target));
    const others = weights.reduce((s, v, i) => (i === k ? s : s + v), 0);
    const next = weights.map((v, i) => {
      if (i === k) return t;
      if (others <= 1e-9) return (1 - t) / (weights.length - 1);
      return v * ((1 - t) / others);
    });
    setRaw((prev) => {
      const r = { ...prev };
      ids.forEach((id, i) => (r[id] = next[i] * 100));
      return r;
    });
  };
  const adopt = (p: FrontierPoint) => {
    setRaw((prev) => {
      const r = { ...prev };
      ids.forEach((id, i) => (r[id] = p.weights[i] * 100));
      return r;
    });
  };
  const toggleAsset = (id: FrontierId) => {
    setHover(null);
    setIds((prev) => {
      if (prev.includes(id)) return prev.length <= 2 ? prev : prev.filter((x) => x !== id);
      return FRONTIER_IDS.filter((x) => x === id || prev.includes(x));
    });
  };

  const safest = assets.reduce((a, b) => (b.sigma < a.sigma ? b : a));
  const richest = assets.reduce((a, b) => (b.mu > a.mu ? b : a));
  const presets: { label: string; raw: Raw }[] = [
    { label: `All ${safest.short}`, raw: rawWith({ [safest.id]: 100 }) },
    ...(ids.includes("us-stocks") && ids.includes("treasuries")
      ? [{ label: "60/40 stocks/Treasuries", raw: rawWith({ "us-stocks": 60, treasuries: 40 }) }]
      : []),
    { label: "Equal weights", raw: rawWith(Object.fromEntries(ids.map((id) => [id, 1]))) },
    { label: `All ${richest.short}`, raw: rawWith({ [richest.id]: 100 }) },
  ];

  // --- Hover and drag along the frontier --------------------------------------
  // Hover shows what a frontier point holds. Pressing on the curve (or on your
  // own dot) starts a drag: your portfolio then rides the frontier, so the
  // sliders, the verdict and the transition-map cursor all move with it.
  const svgRef = useRef<SVGSVGElement>(null);
  const toSvg = (e: React.PointerEvent) =>
    svgRef.current ? svgPoint(svgRef.current, e.clientX, e.clientY) : null;
  const nearestOnFrontier = (p: { x: number; y: number }) => {
    let best = -1;
    let bd = 26 * 26;
    F.efficient.forEach((q, i) => {
      const d = (x(q.vol) - p.x) ** 2 + (y(q.mu) - p.y) ** 2;
      if (d < bd) {
        bd = d;
        best = i;
      }
    });
    return best >= 0 ? best : null;
  };
  // While dragging, the pointer's horizontal position picks a risk level and
  // the frontier is solved exactly there, rather than snapping to the 70
  // plotted points, so the weights glide instead of stepping.
  const dragTo = (p: { x: number; y: number }) => {
    const top = F.efficient[F.efficient.length - 1];
    const v = ((p.x - PAD.left) / (W - PAD.left - PAD.right)) * xMax;
    if (v <= F.minVar.vol) return adopt(F.minVar);
    if (v >= top.vol) return adopt(top);
    const q = efficientAtVol(mus, cov, v, F.minVar);
    if (q) adopt(q);
  };
  const onPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    const p = toSvg(e);
    if (!p) return;
    const onCurve = nearestOnFrontier(p) != null;
    const onYou = (x(you.vol) - p.x) ** 2 + (y(you.mu) - p.y) ** 2 < 20 * 20;
    if (!onCurve && !onYou) return;
    // Capture keeps the drag alive when the pointer strays off the chart. It
    // throws if the pointer is already gone; the drag works without it.
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* no capture: dragging still works while over the chart */
    }
    draggingRef.current = true;
    setDragging(true);
    setHover(null);
    dragTo(p);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const p = toSvg(e);
    if (!p) return;
    if (draggingRef.current) dragTo(p);
    else setHover(nearestOnFrontier(p));
  };
  const endDrag = () => {
    draggingRef.current = false;
    setDragging(false);
  };

  // Region of portfolios that beat yours on both counts: up to the frontier,
  // back along it, and left to the same-return point.
  const dominance =
    !efficient && up && left
      ? [
          `M${x(you.vol)},${y(you.mu)}`,
          `L${x(up.vol)},${y(up.mu)}`,
          ...fullCurve
            .filter((q) => q.mu < up.mu && q.mu > you.mu)
            .sort((p, q) => q.mu - p.mu)
            .map((q) => `L${x(q.vol).toFixed(1)},${y(q.mu).toFixed(1)}`),
          `L${x(left.vol)},${y(left.mu)}`,
          "Z",
        ].join(" ")
      : "";

  // --- Transition map geometry ----------------------------------------------
  const mapTop = 10;
  const mapBottom = MAP_H - 30;
  const my = (f: number) => mapBottom - f * (mapBottom - mapTop);
  const bands = assets.map((as, k) => {
    const top = F.efficient.map((p) => ({ vol: p.vol, f: p.weights.slice(0, k + 1).reduce((s, v) => s + v, 0) }));
    const bot = F.efficient.map((p) => ({ vol: p.vol, f: p.weights.slice(0, k).reduce((s, v) => s + v, 0) }));
    const d =
      top.map((q, i) => `${i === 0 ? "M" : "L"}${x(q.vol).toFixed(1)},${my(q.f).toFixed(1)}`).join(" ") +
      " " +
      [...bot].reverse().map((q) => `L${x(q.vol).toFixed(1)},${my(q.f).toFixed(1)}`).join(" ") +
      " Z";
    return { as, d };
  });

  return (
    <div className="fx">
      <div className="fx-controls">
        <ResetButton
          onReset={() => {
            setIds(DEFAULT_IDS);
            setRaw(rawWith({ treasuries: 100 }));
            setHover(null);
            setResample(false);
          }}
        />
        <div>
          <p className="fx-field-label">What's on the menu</p>
          <div className="fx-chips" role="group" aria-label="Assets available">
            {FRONTIER_IDS.map((id) => {
              const on = ids.includes(id);
              return (
                <button
                  key={id}
                  type="button"
                  className="wl-chip fx-chip"
                  aria-pressed={on}
                  disabled={on && ids.length <= 2}
                  onClick={() => toggleAsset(id)}
                >
                  <span className="wl-swatch" style={{ background: FRONTIER_ASSETS[id].color }} />
                  {FRONTIER_ASSETS[id].short}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <p className="fx-field-label">Your portfolio</p>
          <div className="fx-chips">
            {presets.map((p) => (
              <button key={p.label} type="button" className="wl-chip" onClick={() => setRaw(p.raw)}>
                {p.label}
              </button>
            ))}
          </div>
        </div>
        {assets.map((as, k) => (
          <label className="wl-slider" key={as.id}>
            <span>
              <span className="wl-swatch" style={{ background: as.color }} /> {as.short}{" "}
              <strong>{pct(weights[k], 0)}</strong>
              <span className="fx-slider-aside">
                {" "}
                · {pct(as.mu)} return, {pct(as.sigma)} risk
              </span>
            </span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={weights[k]}
              aria-label={`Weight in ${as.name}`}
              onChange={(e) => setWeight(k, Number(e.target.value))}
            />
          </label>
        ))}
        <p className="fx-fine">
          Real statistics: average annual nominal returns, volatilities and correlations, {FRONTIER_SPAN}{" "}
          (Damodaran). No short-selling, no borrowing.
        </p>
      </div>

      <div className="fx-stage">
        <div className="fx-chartcard fx-chartcard--stack">
          <div className="fx-chartwrap">
            <svg
              ref={svgRef}
              viewBox={`0 0 ${W} ${H}`}
              className={`fx-svg${hover != null || dragging ? " fx-svg--drag" : ""}${dragging ? " is-dragging" : ""}`}
              role="img"
              aria-label={`Efficient frontier for ${assets.map((a) => a.name).join(", ")}. Your portfolio: ${pct(you.mu)} return at ${pct(you.vol)} risk, ${efficient ? "on the frontier" : "below the frontier"}.`}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={endDrag}
              onPointerCancel={endDrag}
              onPointerLeave={() => !dragging && setHover(null)}
            >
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

              {/* Everything you could build */}
              {cloud.map((p, i) => (
                <circle key={i} cx={x(p.vol)} cy={y(p.mu)} r={1.6} fill="var(--color-text-soft)" opacity={0.22} />
              ))}

              {/* Alternate histories */}
              {resampled.map((curve, i) => (
                <path key={i} d={path(curve)} fill="none" stroke="var(--color-link)" strokeWidth={1.2} opacity={0.28} />
              ))}

              {/* Region that beats your portfolio */}
              {dominance && <path d={dominance} fill="var(--color-accent)" opacity={0.16} />}

              {/* The frontier */}
              <path d={path(F.inefficient)} fill="none" stroke="var(--color-warn)" strokeWidth={2} strokeDasharray="5 4" />
              <path d={path(F.efficient)} fill="none" stroke="var(--color-accent)" strokeWidth={3.5} strokeLinejoin="round" />

              {/* Assets */}
              {assets.map((as, k) => {
                const right = x(as.sigma) > W - 120;
                return (
                  <g key={as.id}>
                    <circle cx={x(sigmas[k])} cy={y(mus[k])} r={6.5} fill={as.color} stroke="var(--color-surface)" strokeWidth={2} />
                    <text x={x(sigmas[k]) + (right ? -11 : 11)} y={y(mus[k]) + 4} textAnchor={right ? "end" : "start"} style={{ ...captionText, fill: "var(--color-text)" }}>
                      {as.short}
                    </text>
                  </g>
                );
              })}

              {/* Minimum variance */}
              <circle cx={x(F.minVar.vol)} cy={y(F.minVar.mu)} r={6} fill="var(--color-surface)" stroke="var(--color-link)" strokeWidth={2.5} />
              {/* Left of the point is empty by definition (nothing has less
                  risk), unless the point is so far left the label would hit
                  the axis; then below and right. */}
              {(() => {
                const room = x(F.minVar.vol) - PAD.left > 104;
                return (
                  <text
                    x={x(F.minVar.vol) + (room ? -11 : 10)}
                    y={y(F.minVar.mu) + (room ? 4 : 18)}
                    textAnchor={room ? "end" : "start"}
                    style={{ ...axisText, fill: "var(--color-link)", fontWeight: 600 }}
                  >
                    minimum variance
                  </text>
                );
              })()}

              {/* Arrows to what beats you */}
              {!efficient && up && gapUp > 0.0015 && (
                <g>
                  <line x1={x(you.vol)} y1={y(you.mu) - 10} x2={x(up.vol)} y2={y(up.mu) + 6} stroke="var(--color-accent)" strokeWidth={2} markerEnd="url(#fl-arrow)" />
                  <text x={x(you.vol) + 8} y={(y(you.mu) + y(up.mu)) / 2 + 4} style={{ ...captionText, fill: "var(--color-accent)", stroke: "var(--color-surface)", strokeWidth: 3, paintOrder: "stroke" }}>
                    +{pts(gapUp)} pts return
                  </text>
                </g>
              )}
              {!efficient && left && gapLeft > 0.0015 && (
                <g>
                  <line x1={x(you.vol) - 10} y1={y(you.mu)} x2={x(left.vol) + 6} y2={y(left.mu)} stroke="var(--color-accent)" strokeWidth={2} markerEnd="url(#fl-arrow)" />
                  <text x={(x(you.vol) + x(left.vol)) / 2} y={y(you.mu) - 9} textAnchor="middle" style={{ ...captionText, fill: "var(--color-accent)", stroke: "var(--color-surface)", strokeWidth: 3, paintOrder: "stroke" }}>
                    −{pts(gapLeft)} pts risk
                  </text>
                </g>
              )}
              <defs>
                <marker id="fl-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                  <path d="M0,0 L10,5 L0,10 z" fill="var(--color-accent)" />
                </marker>
              </defs>

              {/* Cursor on the frontier */}
              <line x1={x(cursor.vol)} x2={x(cursor.vol)} y1={PAD.top} y2={H - PAD.bottom} stroke="var(--color-text-soft)" strokeDasharray="3 4" opacity={0.6} />
              {hover != null && <circle cx={x(cursor.vol)} cy={y(cursor.mu)} r={7} fill="var(--color-accent)" stroke="var(--color-surface)" strokeWidth={2} />}

              {/* You */}
              <circle cx={x(you.vol)} cy={y(you.mu)} r={13} fill="none" stroke="var(--color-text)" strokeWidth={1.5} opacity={0.5} />
              <circle cx={x(you.vol)} cy={y(you.mu)} r={7.5} fill="var(--color-text)" stroke="var(--color-surface)" strokeWidth={2} />
              {/* Below the dot: under the feasible set nothing else is drawn. */}
              <text x={x(you.vol)} y={y(you.mu) + 30} textAnchor="middle" style={{ ...captionText, fill: "var(--color-text)", fontWeight: 700 }}>
                you
              </text>
            </svg>
            {(hover != null || dragging) && (
              <div
                className="fx-tip"
                style={{ left: `${(x(cursor.vol) / W) * 100}%`, top: `${(y(cursor.mu) / H) * 100}%` }}
                aria-hidden="true"
              >
                <strong>
                  {pct(cursor.mu)} return · {pct(cursor.vol)} risk
                </strong>
                {assets.map((as, k) =>
                  cursor.weights[k] >= 0.005 ? (
                    <span key={as.id}>
                      <i className="wl-swatch" style={{ background: as.color }} /> {as.short} {pct(cursor.weights[k], 0)}
                    </span>
                  ) : null
                )}
                <em>{dragging ? "Your portfolio: let go to keep it" : "Press and drag along the curve"}</em>
              </div>
            )}
          </div>

          {/* Transition map: same risk axis as the chart above */}
          <p className="fx-map-title">What the frontier is made of, point by point</p>
          <svg viewBox={`0 0 ${W} ${MAP_H}`} className="fx-svg" role="img" aria-label="The mix of assets at each point along the efficient frontier, by risk.">
            <rect x={PAD.left} y={mapTop} width={Math.max(0, x(F.minVar.vol) - PAD.left)} height={mapBottom - mapTop} fill="var(--color-surface-alt)" />
            {x(F.minVar.vol) - PAD.left > 70 && (
              <text x={(PAD.left + x(F.minVar.vol)) / 2} y={(mapTop + mapBottom) / 2 + 4} textAnchor="middle" style={{ ...axisText, fontSize: 10.5 }}>
                nothing is this safe
              </text>
            )}
            {bands.map((b) => (
              <path key={b.as.id} d={b.d} fill={b.as.color} opacity={0.85} />
            ))}
            {[0, 0.5, 1].map((f) => (
              <text key={f} x={PAD.left - 8} y={my(f) + 4} textAnchor="end" style={axisText}>
                {f * 100}%
              </text>
            ))}
            {xTicks.map((t) => (
              <text key={t} x={x(t)} y={MAP_H - 12} textAnchor="middle" style={axisText}>
                {pts(t, 0)}%
              </text>
            ))}
            <line x1={x(cursor.vol)} x2={x(cursor.vol)} y1={mapTop - 4} y2={mapBottom + 4} stroke="var(--color-text)" strokeWidth={2} />
          </svg>
          <div className="fx-legend">
            {assets.map((as) => (
              <span key={as.id}>
                <i className="wl-swatch" style={{ background: as.color }} /> {as.short}
              </span>
            ))}
          </div>
        </div>

        <div className={`fx-verdict${efficient ? " fx-verdict--ok" : ""}`} aria-live="polite">
          <p className="fx-verdict-head">
            Your portfolio: {pct(you.mu)} expected return at {pct(you.vol)} risk.{" "}
            <strong>{efficient ? "On the frontier." : "Inefficient."}</strong>
          </p>
          {efficient ? (
            <p>
              Nothing you can build from these assets beats this mix, at this risk or at this return. Try to push the
              dot above the curve: you can't. That is what <Term k="Efficient frontier">efficient</Term> means.
            </p>
          ) : (
            <>
              <p>
                {up && (
                  <>
                    At the same {pct(up.vol)} risk, the frontier expects <strong>{pct(up.mu)}</strong>, {pts(gapUp)}{" "}
                    points more.{" "}
                  </>
                )}
                {belowMinVar ? (
                  <>
                    You are below the <Term k="Minimum-variance portfolio">minimum-variance portfolio</Term>, so it
                    beats you on both counts: {pct(F.minVar.mu)} return at only {pct(F.minVar.vol)} risk.
                  </>
                ) : (
                  left && (
                    <>
                      Or keep your {pct(you.mu)} and cut risk to <strong>{pct(left.vol)}</strong>.
                    </>
                  )
                )}{" "}
                Every portfolio in the shaded patch beats yours on both.
              </p>
              <div className="fx-chips">
                {up && (
                  <button type="button" className="wl-btn" onClick={() => adopt(up)}>
                    Move up to the frontier
                  </button>
                )}
                {left && !belowMinVar && (
                  <button type="button" className="wl-btn" onClick={() => adopt(left)}>
                    Move left to the frontier
                  </button>
                )}
                {belowMinVar && (
                  <button type="button" className="wl-btn" onClick={() => adopt(F.minVar)}>
                    Move to minimum variance
                  </button>
                )}
              </div>
            </>
          )}
          {unused.length > 0 && (
            <p className="fx-fine">
              {unused.map((a) => a.short).join(" and ")} never {unused.length > 1 ? "appear" : "appears"} on this
              frontier: with these inputs, other assets do the same job for more return. Small differences in
              estimated returns can push an asset out entirely, which is a warning about the inputs, not a verdict
              on the asset.
            </p>
          )}
        </div>

        <div className="fx-sure">
          <div className="fx-sure-head">
            <button type="button" className="wl-chip" aria-pressed={resample} onClick={() => setResample((r) => !r)}>
              How sure are we? Show {RESAMPLES} alternate histories
            </button>
            {resample && (
              <button type="button" className="fx-linkbtn" onClick={() => setSeed((s) => s + 1)}>
                draw another 40
              </button>
            )}
          </div>
          {resample && (
            <p>
              Each faint blue curve is the frontier an analyst would draw from a different {FRONTIER_YEARS}-year
              history of the <em>same</em> world, with the same true returns, risks and correlations. They agree
              near the minimum-variance end, where only risks and correlations matter, and fan out at the top, where
              expected returns take over. Even {FRONTIER_YEARS} years pins the average stock return down only to
              within about ±{pts(FRONTIER_ASSETS["us-stocks"].sigma / Math.sqrt(FRONTIER_YEARS))} points a year (one{" "}
              <Term k="Estimation error">standard error</Term>). The curve is real; its exact position, and the
              precise weights behind it, are not known.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
