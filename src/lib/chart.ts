/**
 * Shared SVG chart primitives — the pieces every hand-rolled lab chart was
 * duplicating. Deliberately tiny and unopinionated: styles and path builders
 * only, no components, so each lab keeps full control of its layout.
 *
 * Convention: new labs use these; existing labs migrate whenever they're next
 * touched (logged in docs/future-work.md). No charting library — the
 * zero-dependency, hand-rolled-SVG baseline stands.
 */

/** The standard axis/annotation text style (theme-aware via tokens). */
export const axisText = {
  fill: "var(--color-muted)",
  fontFamily: "var(--font-sans)",
  fontSize: 11,
} as const;

/** Bolder variant for captions under the plot. */
export const captionText = {
  ...axisText,
  fontWeight: 600,
  fill: "var(--color-text-soft)",
  fontSize: 12,
} as const;

/** SVG path through points via x/y scale functions. */
export function linePath<T>(pts: T[], x: (p: T, i: number) => number, y: (p: T, i: number) => number): string {
  return pts.map((p, i) => `${i === 0 ? "M" : "L"}${x(p, i).toFixed(1)},${y(p, i).toFixed(1)}`).join(" ");
}

/** Step path (previous value held until the next x) — marginal-rate style. */
export function stepPath<T>(pts: T[], x: (p: T, i: number) => number, y: (p: T, i: number) => number): string {
  let d = `M${x(pts[0], 0).toFixed(1)},${y(pts[0], 0).toFixed(1)}`;
  for (let i = 1; i < pts.length; i++) {
    d += ` L${x(pts[i], i).toFixed(1)},${y(pts[i - 1], i - 1).toFixed(1)} L${x(pts[i], i).toFixed(1)},${y(pts[i], i).toFixed(1)}`;
  }
  return d;
}

/** Evenly spaced gridline values from 0 to max (inclusive), `n` divisions. */
export function gridValues(max: number, n = 4): number[] {
  return Array.from({ length: n }, (_, i) => (max / n) * (i + 1));
}

/**
 * Round-number ticks from 0 up to the first tick at or past `max`, in steps of
 * 1, 2, 2.5 or 5 times a power of ten. Use the last tick as the axis maximum so
 * the top gridline is labeled.
 */
export function niceTicks(max: number, target = 5): number[] {
  if (!(max > 0)) return [0, 1];
  const raw = max / target;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s >= raw * 0.999)!;
  const out: number[] = [];
  for (let k = 0; ; k++) {
    const v = Number((k * step).toFixed(10));
    out.push(v);
    if (v >= max - 1e-12) break;
  }
  return out;
}

/** Map a pointer event to SVG user coordinates (viewBox units). */
export function svgPoint(svg: SVGSVGElement, clientX: number, clientY: number): { x: number; y: number } | null {
  const ctm = svg.getScreenCTM();
  if (!ctm) return null;
  const p = new DOMPoint(clientX, clientY).matrixTransform(ctm.inverse());
  return { x: p.x, y: p.y };
}
