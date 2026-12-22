# What BuyRisk should take from FlowandFlux (logged 2026-12-22, laptop)

Source: the FlowandFlux pre-launch review of the same date
(`E:\Hisey Lab\Teaching\FlowandFlux\flowandflux\notes\ideas-before-launch-2026-12-22.md`)
and the accumulated audit lessons in that project's private `notes/CLAUDE.md`.

A menu, not a plan. Nothing here is approved. Sizes: S under a day, M a few days,
L a week or more. Each item says what FlowandFlux learned and what it costs here.

## The lesson that reorders everything else

FlowandFlux's FA2026 CTECs rated the site **3.33 / 6, and most students never
opened it** — a site with twenty-two verified modules that almost nobody used.
The fix being built there is not another module; it is distribution (a homework
part per set) and the plumbing that lets a link travel.

BuyRisk is in the same position with less information, because **it has no
analytics at all**. Nothing in `src/` references GoatCounter, Plausible or any
counter. Four months of tool-building since the September audit, and the honest
answer to "is anyone using this?" is that we cannot say. That makes the cheap
Tier 3 items below rank above the expensive Tier 2 ones, which is the reverse of
how they would normally sort.

## Tier 1 — the promise the README already makes, and the machinery that is missing

### 1. `npm run verify`, run in CI, blocking the deploy (M to start, L to cover)

FlowandFlux runs **504 checks against hand-worked answers on every build**, and
its contributor doc says plainly: "If it fails, the physics is wrong regardless of
how the page looks. When you add physics, add its check."

BuyRisk's position today:

| | FlowandFlux | BuyRisk |
|---|---|---|
| Checks | 504, one suite | 2 scripts, run by hand |
| In CI | yes, blocks deploy | no — `deploy.yml` runs `npm run build` only |
| Libs covered | all physics in `src/lib` | 2 of 10 (`ssaPia.ts`, `usTax.ts`) |

`portfolio.ts`, `bootstrap.ts`, `monthlyReturns.ts`, `returnBasis.ts`,
`socialSecurity.ts`, `nsarFlows.ts` and `chart.ts` have no automated check of any
kind, and the two that do are never run except deliberately.

The README says: "The claim isn't 'trust us', it's 'check us'." Right now the
site asks a reader to check it by reading source. The gap between that promise
and a one-command suite is the single largest improvement available, and it is
the one that makes every other claim on the site defensible.

First pins, in rough order of what would hurt most if wrong:

- `portfolio.ts` — two-asset frontier and covariance against a hand-worked case;
  correlation ±1 degenerate cases; the finite-value clamps the 9/2 audit added.
- `monthlyReturns.ts` / `returnBasis.ts` — nominal ↔ real round-trips. The 9/2
  audit's **open** finding was that "7%" means different things across tools;
  a pin per tool turns a judgment call into a test.
- Fee drag against the closed form; volatility drag against ½L(L−1)σ².
- Debt payoff against a hand-built amortization table.
- `bootstrap.ts` — seeded draws, moments against the generating distribution.
- SSA and tax: fold the two existing scripts into the same runner.

### 2. Pin the prose numbers (S per batch, continuous after)

FlowandFlux's hardest-won rule: **"Prose numbers are the most common failure
class. Any number in a blurb, hint, or caption must be hand-checked, and
preferably pinned in `verify.ts`."**

BuyRisk has already been bitten by exactly this and logged it: the 8/31 commit
"Correct five chart captions that named the wrong colour", and the 9/2 citation
audit's four corrections. Those were caught by a human reading carefully, which
does not scale across 81 components.

The mechanism: a registry mapping each hard-coded number in copy to the generated
dataset or lib call it came from, checked by the same runner as item 1. A number
in a sentence that no longer matches its source becomes a build failure rather
than a reader's discovery.

### 3. "How we know it's right", as a public page (S, once 1 exists)

FlowandFlux item 19, and BuyRisk has the better claim to it: a `/verified` page
built from the suite — checks by module, the audits listed, and the two
independent cross-examinations already done (the SSA's own Case A/B reproduced to
the dime; the tax engine cross-checked against an independent spreadsheet, which
is how the senior-deduction phase-out bug was found).

No comparable site publishes this. For an instructor deciding whether to assign a
tool, it is the strongest argument available, and it costs a page once the suite
exists.

### 4. Pictures agree with readouts (M)

FlowandFlux's Dec 18 audit found non-negotiable #2 broken "in about a dozen
places" across twenty modules: canvases that ignore a slider, log-drawn axes that
make a 16× change look like 1.5×, stale frames after a scrub, a flux marker
pointing the wrong way.

Two findings transfer directly:

- **The auto-fit trap.** A chart that refits its axes to every change can make a
  slider look like it did nothing (the curve redraws identically at a new scale)
  or like it did everything. FlowandFlux's answer is an `AXES_FIT` subtitle on
  every auto-fitted chart, plus the pinned ghost of item 6. BuyRisk's charts are
  hand-rolled SVG and almost certainly auto-fit; the fee and diversification
  curves are the ones where this misleads.
- **Every slider must visibly change the drawing.** A control that changes
  nothing on screen teaches nothing — and in a finance tool, a slider that moves
  a number but not the picture quietly teaches that the picture is decoration.

The last full sweep here was 2026-09-02. Several tools have shipped since.

## Tier 2 — interactivity that fits BuyRisk better than it fits FlowandFlux

### 5. Predict, then reveal (M)

FlowandFlux item 3, with the evidence: Crouch, Fagen, Callan and Mazur
(*Am. J. Phys.*, 2004) found that students who **predicted** a demonstration's
outcome before seeing it learned substantially more, while students who only
watched did barely better than students who saw no demonstration at all.

A toggle turns any slider into a question — "you are about to double the fee;
the ending balance will be ×¼ ×½ ×1 ×2?" — the reader commits, then the move
happens and the site checks itself. The answer comes from the same lib call that
drives the chart, so there is no answer key to maintain and nothing to keep in
sync.

This belongs at BuyRisk more than at FlowandFlux. The site's whole thesis is that
intuitions about risk and return are wrong in specific, measurable ways, and the
Bias Arcade already measures them. BuyRisk can do the thing FlowandFlux cannot:
**tie a missed prediction to the bias that produced it**, which is the
cross-link pass already sitting in `future-work.md` as an arcade v3 candidate.
Local only, nothing transmitted.

### 6. Pin and compare (M)

FlowandFlux item 2: "pin this setup", change one input, and every readout gains a
ratio column ("× 3.98") while the chart draws the pinned curve as a gray ghost on
the same axes. It removes the auto-fit trap at the root and makes "what did that
actually change?" one click instead of a memory exercise.

Fits fees, portfolio, retirement and diversification here without modification.

### 7. Download the experiment (S–M, with a hard constraint)

FlowandFlux item 4: let the reader download what the simulation actually did and
fit the slope themselves.

**The constraint FlowandFlux does not have:** export only the reader's own
simulation output (their Monte Carlo paths, their bootstrap draws, their
amortization schedule) and aggregates already committed from redistributable
sources. Never a CSV of the CRSP- or Thomson-derived tables in
`src/data/generated/` — those are publishable as derived summaries but not
sublicensable onward, and a download button is redistribution with a nicer name.

### 8. Scaling fingerprint (M, and the one that transfers least cleanly)

FlowandFlux item 1: live exponents from finite differences on the pure functions,
shown as bars, so that **regimes become visible as the exponents change**.

The finance analogues are real but thinner — fee drag linear in fee and in years,
terminal wealth exponential in horizon, volatility drag quadratic in σ. Worth
prototyping only after items 5 and 6, and only if the bars say something a
sentence does not.

## Tier 3 — plumbing, which the CTEC result says to do first

### 9. Launch plumbing (S)

Found in this repo on 2026-12-22:

- `BaseLayout.astro` sets `og:title`, `og:description` and `og:type` — but **no
  `og:image` and no Twitter card tags**, so a link posted to LinkedIn or anywhere
  else shows a bare title and no picture. `public/` holds only `CNAME` and
  `favicon.svg`; there is no preview image to point at (needs 1200 × 627).
- **No sitemap and no `robots.txt`.** `@astrojs/sitemap` is not in
  `astro.config.mjs`; `integrations: [react()]` is the whole list.
- No canonical URL tag.

BuyRisk is well ahead of FlowandFlux on the hard part of this — Astro gives every
tool a real URL, where FlowandFlux has hash routes that are one page to a search
engine and is now considering prerendering to fix it. The remaining work here is
an afternoon.

### 10. Analytics, privacy-first (S)

FlowandFlux moved to **GoatCounter** on 10/30 (from Plausible) and keeps an
`analytics-plan.md` recording what is counted and why. BuyRisk counts nothing.

The same choice here would be consistent across both sites, costs one script tag,
and answers the question the CTEC result raises: is the site reaching anyone, and
which tools do they actually open? Without it, every prioritization decision in
this document is a guess.

### 11. A feedback form, not just an address (S)

FlowandFlux added a Formspree form and a `#feedback` deep link on 12/10. BuyRisk's
README says a correction naming the tool and the expected number "is the most
useful bug report this project can get" — and then offers only
`buyriskHQ@gmail.com`. A form on the About page, deep-linkable from any tool,
gets a multiple of what an address gets.

### 12. Share and embed a setup (M)

Already on BuyRisk's own polish stack as "shareable state in URLs". The
FlowandFlux survey adds the reason to raise its rank: it is **VisualPDE's main
growth path**, and the way a tool spreads from one instructor to the next.

Cheaper here than there: FlowandFlux has to fix hash parsing and an analytics leak
first; BuyRisk has real routes and no analytics to leak.

### 13. Presenter mode (S–M) and figure or clip export (S)

FlowandFlux items 14 and 15: projector type, enlarged readouts, keyboard
shortcuts, and a PNG or SVG of the chart with its parameters stamped in the
corner. "Faculty demo it live; that is how they decide to assign it." The README
here explicitly invites classroom use and says corrections from classrooms are the
most valuable input.

### 14. Accessibility, with the adoption argument (M)

The DOJ's 2024 ADA Title II rule requires public universities' web content to meet
WCAG 2.1 AA, which makes an accessible tool one a public university can actually
require. FlowandFlux has the harder problem — canvas simulations are invisible to
a screen reader, hence its sonification idea. **BuyRisk's charts are SVG**, so
titles, descriptions and a table fallback per chart get most of the way there.
Cheaper here, same adoption payoff.

### 15. A public CHANGELOG, and a stability promise (S)

FlowandFlux's group 4 for fall: a term freeze (no renamed modules, presets or
readout labels mid-quarter), guarded by pins, with a public `CHANGELOG.md`. The
BuyRisk README already warns that "tools are added and revised often, and the
newest have had the least wear" and tells a reader to confirm a tool still says
what they expect. A changelog is how they confirm it without re-reading the tool.

### 16. Make it citable (S, with a license decision attached)

Zenodo DOI per GitHub release plus a "Cite this" line. Note the same blocker both
sites share: JOSE requires an OSI-approved license, and PolyForm Noncommercial is
not one. That is a licensing decision, not a quick fix, and it is the same
decision for both projects — worth taking once, for both.

## Tier 4 — content patterns worth copying

### 17. One flagship explorable essay (L)

FlowandFlux item 10 proposes a single scrolling essay with live mini-sims, in the
Bret Victor / Nicky Case / Bartosz Ciechanowski form, as the piece most likely to
travel beyond the field.

BuyRisk's own strategy note, written independently in August, says: "Pick ONE
flagship lesson (sequence-of-returns fits) and build it scroll-driven with D3 +
Motion as the showcase. One jaw-dropper defines the site's reputation." Two
separate analyses reaching the same conclusion is worth something.

One candidate outranks sequence-of-returns on reach: **"Why your return isn't the
fund's return"** — the behavior gap, which is also the core identification of the
transport–finance paper logged in `future-work.md` (the RTT surface integral).
The essay would double as that paper's figure set.

### 18. "Theory vs reality", as a repeated, named pattern (S each)

Colin's own L27 rule, which FlowandFlux is now adopting as item 9: after a theory
slide comes a slide titled "Theory vs reality", with a **Theory:** line stating
the model's number and a **Reality:** line reading the same number off real data.
L27 carries nine of them.

BuyRisk does this implicitly in places and not at all in others. Making it an
explicit, repeated, labeled pattern costs copy edits and buys the site's most
distinctive habit: every claim shown twice, once from the model and once from the
data it already ships.

### 19. "Questions this site answers" (S content, M with SEO)

FlowandFlux item 22: an index of everyday questions, each opening a tool on a
preset, which is also how search engines find a site. The finance version writes
itself — why is my 401(k) menu sorted by return and not by fee; why did my fund
beat me; is paying off the mortgage investing; why does the average beat the
typical. Each number in an answer gets a pin from item 2.

### 20. History chips (S)

FlowandFlux item 8, from Colin's lecture rule: one verified line per module. The
finance roster is as good as the transport one — Bachelier 1900 and the random
walk before Einstein; Markowitz 1952; Sharpe 1964; Bogle's first index fund 1976
and what it was called at launch. **One line, and the date and direction of
influence checked before it ships** — a confident wrong attribution is worse than
none.

## Ruled out here, for the same reasons as there

- **An LLM tutor or chat box.** No backend, and nothing the verify suite can
  cover. FlowandFlux scoped this out 2026-10-10.
- **Accounts, leaderboards, cross-device sync.** Each needs a server and an
  identifier.
- **Redistributing the generated datasets** in any user-facing form, however
  convenient the button would be.

## A suggested order

1. Analytics (10) and the launch plumbing (9), because they are an afternoon each
   and everything below is currently being prioritized blind.
2. The verify runner in CI (1), starting with `portfolio.ts` and the nominal/real
   round-trips, then the prose-number pins (2).
3. The `/verified` page (3) and the feedback form (11) — both small, both
   compounding.
4. The figures-agree-with-readouts sweep (4), tool by tool.
5. One signature feature: predict-then-reveal (5) with pin-and-compare (6).
6. Then the essay (17), if the counter says anyone is reading.
