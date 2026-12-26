import ModuleTabs from "./ModuleTabs";
import WaveformLab from "./WaveformLab";

/**
 * Diversification, going deeper: the five views that follow the lesson's
 * frontier labs on /tools/diversification. One explains the mechanism, three
 * are the limits, and one is about how indexes are built.
 *  • Why it cancels (waves): out-of-phase ups and downs cancel, drawn exactly.
 *    An alternate representation of objective 1.
 *  • Correlations spike in crises: correlation isn't constant; it lurches
 *    toward +1 in the extremes, so the cancellation fades when moves are
 *    largest. Objective 5.
 *  • Real returns are noisy: with real randomness, cancellation is partial and
 *    assets sometimes sink together. Objective 5.
 *  • Indexes can be top-heavy: a cap-weighted "500-stock" index can ride on a
 *    handful of giants, the opposite of diversification. Objective 5.
 *  • How an index weights: price-weighting (the Dow) versus cap-weighting,
 *    as a split-simulator toy.
 *
 * Tab ids are permanent: retired URLs and glossary links deep-link to them
 * (#waves, #correlation, #noise, #concentration, #weighting).
 * Non-default tabs are code-split (fetched on first open).
 */
export default function DiversificationModule() {
  return (
    <ModuleTabs
      label="Five more views"
      tabs={[
        { id: "waves", label: "Why it cancels: waves", render: () => <WaveformLab /> },
        { id: "correlation", label: "Correlations spike in crises", load: () => import("./CorrelationSpikeLab") },
        { id: "noise", label: "Real returns are noisy", load: () => import("./RandomnessLab") },
        { id: "concentration", label: "Indexes can be top-heavy", load: () => import("./IndexConcentrationLab") },
        { id: "weighting", label: "How an index weights", load: () => import("./PriceWeightLab") },
      ]}
    />
  );
}
