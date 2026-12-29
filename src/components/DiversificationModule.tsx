import ModuleTabs from "./ModuleTabs";
import CorrelationDriftLab, { stockDrops } from "./CorrelationDriftLab";
import { historicalReturns } from "../data/generated/historical-returns";
import { FRONTIER_SPAN } from "../data/frontier-assets";

/**
 * Part 5 of /tools/diversification, "Where the free lunch runs out": one
 * storyline in four steps, each answering the question the last one raises.
 *  1. The curve keeps changing (drift): the frontier's stock–Treasury
 *     correlation, decade by decade from real returns. Starts in the picture
 *     the reader owns, and asks: why would the curve change shape?
 *  2. Correlation is timing (waves): the answer, in a new picture. Each asset
 *     as a wave; out-of-step swings cancel. Introduces the wave picture that
 *     steps 3 and 4 build on.
 *  3. Timing can jump (correlation): the waves snap into step in a sell-off.
 *     The rule across stock markets; US Treasuries mostly the exception, said
 *     with the real record.
 *  4. It's never clean (noise): random returns, partial cancellation.
 * All four serve objective 6. The index views that used to sit here moved to
 * Part 4 (IndexWeightingModule), where they extend "how many stocks".
 *
 * Tab ids are permanent: retired URLs and glossary links deep-link to them
 * (#drift, #waves, #correlation, #noise). Steps after the first are code-split.
 */

const drops = stockDrops(historicalReturns.series);
const bondLosses = drops.filter((y) => y.tbonds < 0);
const worst = drops.reduce((a, b) => (b.tbonds < a.tbonds ? b : a));
const pct0 = (v: number) => `${Math.round(v * 100)}%`.replace("-", "\u2212");

export default function DiversificationModule() {
  return (
    <ModuleTabs
      label="Four steps"
      steps
      tabs={[
        {
          id: "drift",
          label: "The curve keeps changing",
          intro: (
            <>
              Part 2's frontier used one correlation for each pair, averaged over {FRONTIER_SPAN}. Here is one pair,
              stocks and Treasuries, split by decade. Make your prediction, then play the decades and watch the curve
              you learned bow and straighten.
            </>
          ),
          render: () => <CorrelationDriftLab />,
        },
        {
          id: "waves",
          label: "Correlation is timing",
          intro: (
            <>
              Why would the curve change shape? Because correlation is about timing: whether two assets rise and fall at
              the same moments. Drawn as waves, swings that are out of step cancel and swings in step add. Change how in
              step they are and watch the portfolio's wave, and its spot on the frontier, respond.
            </>
          ),
          load: () => import("./WaveformLab"),
        },
        {
          id: "correlation",
          label: "Timing can jump",
          intro: (
            <>
              Timing can also change in weeks, not decades. In a sell-off, assets that usually move apart often lurch
              into step, and the cancellation fades just when it is wanted. Across the world's stock markets that is the
              rule. US Treasuries have mostly been the exception: stocks fell more than 10% in {drops.length} years
              since {historicalReturns.span[0]}, and Treasuries lost money in {bondLosses.length} of them, the worst{" "}
              {worst.year} at {pct0(worst.tbonds)}.
            </>
          ),
          load: () => import("./CorrelationSpikeLab"),
        },
        {
          id: "noise",
          label: "It's never clean",
          intro: (
            <>
              Real returns aren't smooth waves. Even with a steady correlation the cancellation is partial, it varies
              from one stretch to the next, and now and then everything falls at once.
            </>
          ),
          load: () => import("./RandomnessLab"),
        },
      ]}
    />
  );
}
