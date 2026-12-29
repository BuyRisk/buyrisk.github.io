import ModuleTabs from "./ModuleTabs";
import CorrelationSpikeLab from "./CorrelationSpikeLab";

/**
 * Diversification, going deeper: the five views under Part 5 (Limits) on
 * /tools/diversification, after the FrontierRecap that opens the tab. The
 * recap shows what rising correlations would cost; the views take it from
 * there. Three are the limits, one is about how indexes are built, and the
 * last re-draws the mechanism.
 *  • Correlations spike in crises: correlation isn't constant; it lurches
 *    toward +1 in the extremes, so the cancellation fades when moves are
 *    largest. Objective 6. First, because it picks up where the recap ends.
 *  • Real returns are noisy: with real randomness, cancellation is partial and
 *    assets sometimes sink together. Objective 6.
 *  • Indexes can be top-heavy: a cap-weighted "500-stock" index can ride on a
 *    handful of giants, the opposite of diversification. Objective 6.
 *  • How an index weights: price-weighting (the Dow) versus cap-weighting,
 *    as a split-simulator toy.
 *  • Why it cancels (waves): out-of-phase ups and downs cancel, drawn exactly.
 *    An alternate representation of objective 1, kept for readers who want
 *    the mechanism once more; last, because Parts 1–3 already taught it.
 *
 * Tab ids are permanent: retired URLs and glossary links deep-link to them
 * (#correlation, #noise, #concentration, #weighting, #waves).
 * Non-default tabs are code-split (fetched on first open).
 */
export default function DiversificationModule() {
  return (
    <ModuleTabs
      label="Five more views"
      tabs={[
        { id: "correlation", label: "Correlations spike in crises", render: () => <CorrelationSpikeLab /> },
        { id: "noise", label: "Real returns are noisy", load: () => import("./RandomnessLab") },
        { id: "concentration", label: "Indexes can be top-heavy", load: () => import("./IndexConcentrationLab") },
        { id: "weighting", label: "How an index weights", load: () => import("./PriceWeightLab") },
        { id: "waves", label: "Why it cancels: waves", load: () => import("./WaveformLab") },
      ]}
    />
  );
}
