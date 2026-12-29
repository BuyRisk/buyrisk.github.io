import ModuleTabs from "./ModuleTabs";
import IndexConcentrationLab from "./IndexConcentrationLab";
import Term from "./Term";

/**
 * Part 4's follow-on on /tools/diversification: count isn't what counts.
 * StockCountLab assumes equal weights; real index funds weight by company
 * size, so a fund of 500 names can be far less diversified than 500.
 *  1. Is 500 really 500? (concentration): the S&P 500's top-10 share and
 *     effective number of stocks over the decades, from CRSP. Objective 5.
 *  2. How an index weights (weighting): price-weighting (the Dow) against
 *     cap-weighting, as a toy market.
 * These two sat in Part 5 until 2026-12-29; they extend "how many stocks" far
 * more naturally than they fit a part about correlation.
 *
 * Tab ids are permanent (#concentration, #weighting): glossary entries and old
 * links point at them.
 */
export default function IndexWeightingModule() {
  return (
    <ModuleTabs
      label="Two steps"
      steps
      tabs={[
        {
          id: "concentration",
          label: "Is 500 really 500?",
          intro: (
            <>
              The curve above assumed every stock gets an equal share. An index fund weights by company size instead (a{" "}
              <Term k="Cap-weighted index">cap-weighted index</Term>), so a handful of giants can carry much of it. The{" "}
              <Term k="Effective number of stocks">effective number of stocks</Term> counts how many equal holdings
              would be just as diversified.
            </>
          ),
          render: () => <IndexConcentrationLab />,
        },
        {
          id: "weighting",
          label: "How an index weights",
          intro: (
            <>
              Weighting by size is how nearly every index fund works. The oldest famous index does something stranger:
              the Dow is <Term k="Price-weighted index">price-weighted</Term>, counting each stock by its share price, a
              number that says nothing about the company.
            </>
          ),
          load: () => import("./PriceWeightLab"),
        },
      ]}
    />
  );
}
