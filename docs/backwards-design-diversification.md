# Backwards design: the diversification lesson

`/tools/diversification` is the site's first page built by backwards design
(Wiggins & McTighe, *Understanding by Design*): decide what the reader should
be able to do, decide what would show they can, and only then build the
experiences that get them there. The page is the flagship lesson, and this
document is the pattern for the others.

Rebuilt 2026-12-26. Before that, the page was a set of five tabs (waves,
correlation spikes, noisy returns, index concentration, index weighting) with
no stated objectives and no check; the frontier appeared only as a small inset
inside the waves tab.

---

## Stage 1: Desired results

**Enduring understanding.** Risk, unlike return, does not average. Combining
assets that do not move in lockstep removes risk for free, up to a limit, and
the best trade-offs that diversification makes possible form a frontier that
anyone choosing a portfolio should be on.

**Essential questions**

- How can a mix be safer than the safest thing in it?
- If many portfolios are possible, which ones are worth holding?
- With a safe asset available, which risky portfolio is best, and does the
  answer depend on who you are?
- Why does diversification stop working at some point, and why is the risk
  that remains the only risk that pays?
- How much should you trust the tidy math?

**Learning objectives** (as they appear at the top of the page)

| # | The reader can… | Part |
|---|---|---|
| 1 | Explain why a mix's expected return is the average of its parts while its risk is less than the average. | 1 |
| 2 | Predict how correlation bends the risk–return curve, from a straight line at +1 to zero risk at −1. | 1 |
| 3 | **Read an efficient frontier**: find the minimum-variance portfolio, spot an inefficient one, and name the portfolios that beat it. *Primary objective.* | 2 |
| 4 | Add a safe asset: show why mixing T-bills with a risky portfolio traces a straight line, and find the tangency portfolio, the risky mix whose line beats every other. | 3 |
| 5 | Explain why adding holdings shrinks risk to a floor rather than to zero, why only that floor earns a return, and why a 500-stock index can be far less diversified than its count. | 4 |
| 6 | Judge the limits: correlations that drift from decade to decade and jump in sell-offs, estimates that wobble, and returns that never cancel cleanly. | 5 |

Objective 3 is the primary one, marked on the page with a "Key idea" badge.
The frontier is the lesson's central picture, so it gets its own part, the
largest lab and three quiz questions.

---

## Stage 2: Acceptable evidence

Two kinds, both on the page. **Formative**: predict-observe-explain cards
(`PredictCard.tsx`) inside each lab. The reader commits to an answer before the
chart moves, so a wrong guess is visible to them and the explanation lands on
it. **Summative**: the self-check (`DiversificationQuiz.tsx`), one or two
questions per objective, answerable in any order, each miss linking back to the
part that teaches it. Nothing is stored or sent.

| Objective | Formative (predict cards) | Summative (quiz ids) | Performance task in the lab |
|---|---|---|---|
| 1 | Part 1, card 1: can adding stocks make 100% Treasuries safer? | `average` | Drag the two-asset dot; the "free lunch" tile shows risk removed at the same return |
| 2 | Part 1, cards 2 and 3: ρ → +1 straightens the curve; ρ → −1 reaches zero risk | `rho` | Correlation slider; "compare ρ = −1, 0, +1" ghost curves |
| 3 | Part 1, card 1 (100% Treasuries is inefficient) | `minvar`, `dominated`, `lower` (chart-reading, real portfolios) | Frontier lab: start at 100% Treasuries, follow the arrows up and left, drag along the frontier, fail to push the dot above it |
| 4 | Part 3, cards 1 to 3: 50/50 with T-bills halves risk exactly; pair T-bills with the steepest line; separation | `straight`, `tangency` | Safe-asset lab: drag the risky mix until no curve pokes above the line |
| 5 | (none: the stock-count lab is shared with /tools/stock-picking) | `floor`, `paid` | Stock-count slider: risk falls to the floor, expected return never moves; the effective number of stocks in the S&P 500 over time |
| 6 | Part 5, step 1: the century's near-zero stock–Treasury correlation, decade by decade | `drift`, `estimates`, `crisis` | Play the decades and watch the curve bow and straighten; "How sure are we?" resampled frontiers in Part 2 |

**Gap worth closing later:** objective 5 has no predict card. The stock-count
lab is shared with another page, so a card belongs on this page around it
rather than inside it.

---

## Stage 3: Learning plan

Concrete before abstract, two assets before many, one idea per part.

1. **Part 1 · Two assets** (`TwoAssetFrontierLab`, `client:load`). The free
   lunch in one picture: the chord (if risk averaged) against the real curve,
   with the gap shaded. The variance formula written out, with a waterfall
   that isolates the one term where ρ appears.
2. **Part 2 · The efficient frontier** (`FrontierLab`). The same idea with a
   menu of real asset classes: the feasible set as a cloud, the exact frontier,
   your portfolio and what beats it, a transition map of what the frontier
   holds at each risk, and Michaud-style resampling to show how uncertain it is.
3. **Part 3 · Add a safe asset** (`SafeAssetLab`). T-bills as the risk-free
   asset; straight lines instead of curves; the hunt for the steepest line,
   which is the tangency portfolio and the capital market line; Tobin's
   separation in one card.
4. **Part 4 · Many stocks** (`StockCountLab`, then `IndexWeightingModule`).
   The same arithmetic inside one asset class: risk falls to the systematic
   floor, and only that floor pays. Then "Count isn't what counts," two steps:
   is the S&P 500 really 500 stocks (effective number, from CRSP), and how
   indexes weight (price against cap weighting).
5. **Part 5 · Limits** (`DiversificationModule`, `steps` mode). One storyline
   in four steps, each answering the question the last raises:
   1. *The curve keeps changing* (`CorrelationDriftLab`): the stock–Treasury
      correlation by decade from the real annual returns, and the two-asset
      curve redrawn with each, against the full-record curve as a ghost. Means
      and volatilities stay fixed so the shape is correlation's alone. Each
      decade carries a 95% range, which also serves "estimates wobble."
   2. *Correlation is timing* (waves): why the curve changes, in a new picture.
   3. *Timing can jump* (crisis spikes): the waves snap into step in a
      sell-off. The rule across stock markets; the intro states, from the real
      record, that US Treasuries mostly lost nothing in big stock drops (2022
      the exception).
   4. *It's never clean* (noisy returns).

   *Why this order (decided 2026-12-29, replacing a version from 12-28).* The
   frontier comes first because by Part 5 it is the picture the reader owns,
   but only works first if it raises the question the next step answers.
   Real decades do that ("why did the curve change?"); the 12-28 version used
   a hypothetical "if correlations rose toward +1" and then moved the waves
   last, which broke the chain the crisis and noise views were built on (both
   are drawn as waves). The two index views moved to Part 4, where they extend
   "how many stocks" instead of interrupting a part about correlation.
6. **Check** (`DiversificationQuiz`).

Each part ends with a one-paragraph takeaway, styled the same way, so a reader
skimming the takeaways gets the whole argument.

### Audit of the old tabs against the objectives

| Tab | Serves | Verdict |
|---|---|---|
| Why it cancels: waves | 1, 2, 6 (mechanism) | Kept, as Part 5 step 2: the explanation for step 1's drifting curve, and the picture steps 3 and 4 build on. Its frontier inset links back to Part 2. |
| Correlations spike in crises | 6 | Kept, as step 3. Linked directly from the `crisis` quiz question. |
| Real returns are noisy | 6 | Kept, as step 4. |
| Indexes can be top-heavy | 5 (count vs weight) | Moved to Part 4, step 1 of "Count isn't what counts"; the region note moved with it. |
| How an index weights | 5, loosely | Moved to Part 4 beside it. Still the weakest link to the objectives, and still a candidate for an index-investing page. |

---

## The tangency portfolio: what is here, and what comes next

Part 3 teaches the tangency portfolio as a discovery (the steepest line) and
the separation theorem in one card. A fuller treatment was planned from the
start, and the component is built for it:

- **Borrowing.** The line beyond the risky mix is already drawn, dotted, and
  the legend says "needs borrowing". A next step lets the split slider pass
  100%, at the T-bill rate first and then at a realistic higher borrowing rate,
  which kinks the line and shows why the bold investor in card 3 usually moves
  up the curve instead.
- **Sharpe ratio as a lesson of its own.** The slope is labeled on the chart
  and in the readout. A next step compares Sharpe ratios of real funds or of
  the site's asset classes and connects to `sharpe1966` (already cited).
- **From tangency to the market portfolio (CAPM).** If everyone holds the
  tangency portfolio, it must be the market. This is the bridge to the CAPM
  lab (`CapmLab.tsx`) and to the security market line already on the site.
- **Uncertainty.** Resample the inputs, as Part 2 does for the frontier, and
  redraw the tangency point: it wobbles far more than the minimum-variance
  point, because it depends on expected returns. That makes the case for
  DeMiguel, Garlappi & Uppal (2009, cited) that a naive 1/N mix is hard to beat
  out of sample.
- **Menu.** `SafeAssetLab` takes an `ids` prop (default: stocks, Treasuries,
  gold), so a later page can offer the full menu or reuse the lab elsewhere.

Math and checks already in place: `riskFreeMix` and `tangencyPortfolio` in
`src/lib/portfolio.ts`, verified in `scripts/verify/suites/portfolio.mjs`
against a two-asset closed form worked by hand, no random portfolio with a
higher Sharpe ratio, the capital market line on or above every frontier point,
and the long-only KKT conditions.

---

## Template: building another tool as a lesson

A checklist for turning any tool page into a lesson like this one.

1. **Write stage 1 first, in the page header.** One enduring understanding,
   three to five essential questions, and four to six objectives phrased as
   things the reader can do ("explain", "predict", "read", "judge"), not things
   they will "understand". Mark one objective primary if one picture carries
   the lesson.
2. **Map evidence before building anything.** For each objective, name a
   predict card, a quiz question, or a performance task in a lab. An objective
   with no evidence is either cut or gets a check.
3. **One part per objective (or pair), one tab per part.** Each part: kicker
   (`Part N · …`), heading, two short paragraphs, the lab, a takeaway, and
   `LessonPartNav` (previous / next) at its foot. The objectives and the
   intro stay above the tabs; the parts go in a `data-lesson` wrapper with the
   tab bar and the small inline tabs script (copy it from the diversification
   page). Stacked on one page, six labs ran to roughly 14,000 pixels, which
   read as a wall. Tabs are hash links, so each objective in the header links
   to its part, and a hash that belongs inside a part (a sub-tab id) goes in
   that panel's `data-also`.
4. **Predict before reveal.** Use `PredictCard`. The card drives the chart via
   `onReveal`; the parent owns the animation, and animations respect
   `prefers-reduced-motion`.
5. **Hover definitions for every math term.** Use `Term.astro` in pages and
   `Term.tsx` in islands, keyed to `src/data/glossary.ts` (the key is typed, so
   a missing term fails the build). Underline a term at its first use in each
   part or panel, not every repetition. Add a `see` link from the glossary
   entry back to the part that teaches it.
6. **Real data where the lesson claims something about the world**, simulation
   where it shows a mechanism, and say which is which in the Sources method.
7. **Verify the math independently.** Every new formula gets a check in
   `scripts/verify/suites/` that knows its answer without the code: a closed
   form, a hand-worked case, or an invariant. Prose figures a dataset knows go
   in `suites/copy.mjs`; better still, compute them in the component.
8. **Finish with a self-check** whose misses link back to the right part, and
   a short sentence saying nothing is stored.
9. **Check it in the browser**: both themes, 375px width, keyboard focus on
   terms, deep links, and a clean console (hydration warnings included).
