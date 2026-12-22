/**
 * src/lib/bootstrap.ts — the circular block bootstrap behind every "historical"
 * Monte Carlo on the site (retirement stress test, twin lives, savings rate).
 *
 * The things that can go wrong here are quiet ones: a real-return conversion
 * that subtracts inflation instead of dividing it out, blocks that are not
 * actually contiguous (which would erase the sequence-of-returns effect the
 * tool exists to show), and quantile interpolation that disagrees with itself
 * between the two places the site computes percentiles.
 */
import { suite } from "../harness.mjs";
import { lib } from "../load.mjs";

const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;

suite("bootstrap", async (t) => {
  const B = await lib("bootstrap");
  const series = B.HISTORY.series;

  // -------------------------------------------------------------------------
  t.group("the history it draws from");

  t.ok("history is long enough to bootstrap", series.length > 90, `${series.length} years`);
  t.every("years are consecutive", series.slice(1), (y, i) => y.year === series[i].year + 1);
  t.finite("no NaN in the history", series);

  // -------------------------------------------------------------------------
  t.group("real vs nominal conversion");

  // The real return is (1+nominal)/(1+inflation) − 1, not nominal − inflation.
  // 1980 is the year where the difference is impossible to miss.
  const y1980 = series.find((y) => y.year === 1980);
  const exactReal = (1 + y1980.stocks) / (1 + y1980.inflation) - 1;
  const naiveReal = y1980.stocks - y1980.inflation;
  const realPaths = B.bootstrapReturns({ years: 1, paths: 1, blockLen: 1, stockPct: 1, seed: 1, real: true });
  const nominalPaths = B.bootstrapReturns({ years: 1, paths: 1, blockLen: 1, stockPct: 1, seed: 1, real: false });
  t.ok(
    "real and nominal modes differ",
    realPaths[0][0] !== nominalPaths[0][0],
    `${realPaths[0][0].toFixed(4)} vs ${nominalPaths[0][0].toFixed(4)}`
  );
  t.ok(
    "the drawn nominal return is a year from the history",
    series.some((y) => Math.abs(y.stocks - nominalPaths[0][0]) < 1e-12)
  );
  t.ok(
    "the drawn real return is that year divided, not subtracted",
    series.some((y) => Math.abs((1 + y.stocks) / (1 + y.inflation) - 1 - realPaths[0][0]) < 1e-12)
  );
  t.ok(
    "the two conventions are far enough apart to matter (1980)",
    Math.abs(exactReal - naiveReal) > 0.015,
    `exact ${(exactReal * 100).toFixed(2)}% vs naive ${(naiveReal * 100).toFixed(2)}%`
  );

  // A 50/50 mix is the weighted blend of the two asset returns, deflated once.
  const mix = B.bootstrapReturns({ years: 1, paths: 1, blockLen: 1, stockPct: 0.5, seed: 4, real: true })[0][0];
  t.ok(
    "a 50/50 mix blends stocks and bonds before deflating",
    series.some((y) => {
      const nom = 0.5 * y.stocks + 0.5 * y.tbonds;
      return Math.abs((1 + nom) / (1 + y.inflation) - 1 - mix) < 1e-12;
    })
  );

  // 100% bonds must never produce a stock-only year's return (a mixed-up index
  // would show up here).
  const bondsOnly = B.bootstrapReturns({ years: 500, paths: 1, blockLen: 1, stockPct: 0, seed: 8, real: false })[0];
  const bondSet = new Set(series.map((y) => y.tbonds.toFixed(10)));
  t.every("0% stocks draws only bond returns", bondsOnly, (r) => bondSet.has(r.toFixed(10)));

  // -------------------------------------------------------------------------
  t.group("block structure");

  // With blockLen = 5, at least 4 in every 5 consecutive pairs must be
  // consecutive years of actual history. That is the whole point of a block
  // bootstrap: a year-by-year draw would destroy the runs.
  const R = series.map((y) => (1 + y.stocks) / (1 + y.inflation) - 1);
  const N = R.length;
  const isSuccessor = (a, b) => {
    for (let i = 0; i < N; i++) {
      if (Math.abs(R[i] - a) < 1e-12 && Math.abs(R[(i + 1) % N] - b) < 1e-12) return true;
    }
    return false;
  };
  const path = B.bootstrapReturns({ years: 60, paths: 1, blockLen: 5, stockPct: 1, seed: 3, real: true })[0];
  let contiguous = 0;
  for (let i = 1; i < path.length; i++) if (isSuccessor(path[i - 1], path[i])) contiguous++;
  t.ok(
    "blocks of 5 keep history's runs intact",
    contiguous >= 47,
    `${contiguous} of 59 steps follow the previous year`
  );

  const singles = B.bootstrapReturns({ years: 60, paths: 1, blockLen: 1, stockPct: 1, seed: 3, real: true })[0];
  let contiguous1 = 0;
  for (let i = 1; i < singles.length; i++) if (isSuccessor(singles[i - 1], singles[i])) contiguous1++;
  t.ok(
    "blockLen = 1 is an independent draw (runs are destroyed)",
    contiguous1 <= 5,
    `${contiguous1} of 59 steps happen to follow`
  );

  t.ok(
    "the block wraps around the end of history (circular)",
    (() => {
      // A long path with a long block must eventually contain the wrap pair.
      const long = B.bootstrapReturns({ years: 4000, paths: 1, blockLen: 20, stockPct: 1, seed: 6, real: true })[0];
      const last = R[N - 1];
      const first = R[0];
      for (let i = 1; i < long.length; i++) {
        if (Math.abs(long[i - 1] - last) < 1e-12 && Math.abs(long[i] - first) < 1e-12) return true;
      }
      return false;
    })()
  );

  // -------------------------------------------------------------------------
  t.group("shape, determinism and distribution");

  const m = B.bootstrapReturns({ years: 30, paths: 50, blockLen: 5, stockPct: 0.6, seed: 2 });
  t.eq("one row per path", m.length, 50);
  t.every("one column per year", m, (row) => row.length === 30);
  t.finite("no NaN in the matrix", m);
  t.every(
    "every drawn return is a real year, not an interpolation",
    m[0],
    (r) =>
      series.some((y) => {
        const nom = 0.6 * y.stocks + 0.4 * y.tbonds;
        return Math.abs((1 + nom) / (1 + y.inflation) - 1 - r) < 1e-12;
      })
  );

  const again = B.bootstrapReturns({ years: 30, paths: 50, blockLen: 5, stockPct: 0.6, seed: 2 });
  t.ok("the same seed replays the same matrix", JSON.stringify(m) === JSON.stringify(again));
  const other = B.bootstrapReturns({ years: 30, paths: 50, blockLen: 5, stockPct: 0.6, seed: 3 });
  t.ok("a different seed gives a different matrix", JSON.stringify(m) !== JSON.stringify(other));

  // Over many draws the bootstrap must reproduce history's own average: it
  // reshuffles history, it does not tilt it.
  const big = B.bootstrapReturns({ years: 50, paths: 400, blockLen: 5, stockPct: 1, seed: 17, real: true }).flat();
  t.near("the bootstrap mean matches history's mean real stock return", mean(big), mean(R), 0.006);
  t.ok(
    "…and that average is the familiar ~7% real",
    Math.abs(mean(R) - 0.07) < 0.02,
    `history mean = ${(mean(R) * 100).toFixed(2)}%`
  );

  // The default is real: a caller who forgets the flag gets today's dollars.
  const dflt = B.bootstrapReturns({ years: 5, paths: 3, blockLen: 5, stockPct: 1, seed: 21 });
  const asReal = B.bootstrapReturns({ years: 5, paths: 3, blockLen: 5, stockPct: 1, seed: 21, real: true });
  t.ok("real is the default", JSON.stringify(dflt) === JSON.stringify(asReal));

  // -------------------------------------------------------------------------
  t.group("quantiles and fan bands");

  t.near("median of [1,2,3,4] is 2.5", B.quantile([1, 2, 3, 4], 0.5), 2.5, 1e-12);
  t.near("p25 of [1,2,3,4] interpolates to 1.75", B.quantile([1, 2, 3, 4], 0.25), 1.75, 1e-12);
  t.near("p10 of 1..11 is exactly 2", B.quantile([...Array(11)].map((_, i) => i + 1), 0.1), 2, 1e-12);
  t.near("quantile ignores input order", B.quantile([4, 2, 1, 3], 0.5), 2.5, 1e-12);
  t.near("mean of [1,2,3,4]", B.mean([1, 2, 3, 4]), 2.5, 1e-12);
  const untouched = [4, 1, 3, 2];
  B.quantile(untouched, 0.5);
  t.ok("quantile does not sort its caller's array", JSON.stringify(untouched) === "[4,1,3,2]");

  const P = await lib("portfolio");
  t.ok(
    "quantile and percentile agree wherever both are used",
    [0, 0.05, 0.25, 0.5, 0.75, 0.95, 1].every(
      (p) => Math.abs(B.quantile([3, 1, 4, 1, 5, 9, 2, 6], p) - P.percentile([3, 1, 4, 1, 5, 9, 2, 6], p)) < 1e-12
    )
  );

  const matrix = [
    [100, 110, 120],
    [100, 90, 80],
    [100, 105, 130],
    [100, 95, 70],
  ];
  const bands = B.bandsOverTime(matrix, [0.1, 0.5, 0.9]);
  t.eq("one band per requested probability", bands.length, 3);
  t.every("each band spans every time step", bands, (b) => b.series.length === 3);
  t.every(
    "the median band equals the column median",
    bands[1].series,
    (v, i) => Math.abs(v - B.quantile(matrix.map((row) => row[i]), 0.5)) < 1e-12
  );
  t.every(
    "bands never cross (p10 ≤ p50 ≤ p90)",
    [0, 1, 2],
    (i) => bands[0].series[i] <= bands[1].series[i] && bands[1].series[i] <= bands[2].series[i]
  );
  t.near("hand-worked p50 at the last step: median of 120,80,130,70", bands[1].series[2], 100, 1e-12);
  const untouchedMatrix = JSON.stringify(matrix);
  B.bandsOverTime(matrix, [0.5]);
  t.ok("bandsOverTime does not reorder the caller's matrix", JSON.stringify(matrix) === untouchedMatrix);
});
