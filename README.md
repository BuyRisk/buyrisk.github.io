# Buy Risk

Plain-language, evidence-based investing education with interactive tools —
[buyrisk.org](https://buyrisk.org).

The name is the thesis, with one qualification the site is careful about:
expected return is compensation for bearing risk that cannot be diversified
away. Company-specific risk can be shed for free by holding many companies, so
markets pay no premium for it. The site teaches the durable, well-supported findings of finance
(risk and return, compounding, diversification, fees, inflation, behavior) in
plain language, paired with tools that let a reader manipulate the variables
themselves. Everything is educational only — never personalised financial
advice.

## Status

A living project, not a finished textbook. Tools are added and revised often,
and the newest have had the least wear. If you are citing or teaching from
something here, confirm it still says what you expect. Corrections are welcome
and take priority over new features: **buyriskHQ@gmail.com**.

## How it's written

The tools and much of the writing are produced with heavy use of AI
assistance, directed, reviewed, and verified by a human. That is why the
verification below exists and why this source is public. The claim isn't
"trust us", it's "check us".

## Stack

[Astro 5](https://astro.build) (static, islands, zero JS by default) ·
TypeScript in strict mode · React 19 for interactive islands only · plain CSS
with custom properties, no framework · hand-rolled SVG charts, no charting
library.

```bash
npm install
npm run dev      # http://localhost:4321
npm run build    # astro check (typecheck) + production build to dist/
npm run preview  # serve the production build
```

## Where the numbers come from

Every simulation runs on real data. Sources are pulled, then reduced to the
small aggregates the site needs by scripts in `scripts/`, whose committed
outputs live in `src/data/generated/`. Any figure on the site traces back to a
published dataset.

| Source | Used for |
|---|---|
| Aswath Damodaran (NYU Stern) | long-run US stock/bond/bill returns and inflation |
| Kenneth R. French data library | daily market returns, factor premia |
| Robert Shiller | CAPE, long monthly series |
| CRSP (licensed) | fund survivorship, fees, concentration, behavior gap |
| Thomson/Refinitiv s12 (licensed) | fund holdings overlap |
| SSA, IRS, FRED, ICI, SPIVA | benefit formulas, tax parameters, yields, fees |

Two-layer data model: small redistributable sources are committed under
`data/sources/`; large or licensed raw pulls live in a shared local library
outside the repo, located via the `DATA_LIB` environment variable. Reducers
need it; building the site does not, because generated outputs are committed.

## Verification

The site's claim is not "trust us", it's "check us" — so the math is checked,
and the check blocks the deploy. A wrong number builds and renders perfectly;
nothing else on the site would catch it.

```bash
npm run verify                  # 777 checks, 11 suites, ~7s
npm run verify -- --list        # the suite names
npm run verify -- portfolio tax # just those suites
npm run verify -- --verbose     # print every check, not only failures
npm run verify -- --json r.json # machine-readable report
```

`npm run build` runs it first, so a failing check stops the deploy. The same run
writes `.verify-report.json`, which the public **[/verified](https://buyrisk.org/verified)**
page is built from — so that page lists the checks that actually ran, and the
build fails if a suite appears there undescribed or a description names a suite
that did not run. The report is gitignored on purpose: a committed one could
outlive the suite that produced it.

The rule every check follows: **it must know the answer independently of the
code it is checking.** A closed form, a case worked by hand, a figure published
by the source, an invariant that has to hold whatever the implementation does,
or a second implementation of the same model that must agree with the first.
A check that recomputes the engine's own steps proves nothing.

| Suite | What it pins down |
|---|---|
| `portfolio` | Covariance and correlation machinery, Cholesky vs `L·Lᵀ`, the PRNG against an independent rewrite, normal moments to the fourth, GBM mean/median/volatility drag, OU stationarity and autocorrelation, frontier hull, hand-worked rebalancing paths |
| `bootstrap` | Real-return conversion `(1+n)/(1+i)−1`, block contiguity, circular wrap, seed determinism, bootstrap mean vs the history it samples |
| `returns` | Shiller monthly series and calendar, the nominal/real tooltips against Damodaran's geometric means, with the gap equal to geometric inflation |
| `risk` | The diversification shortcut against the full covariance sum at n = 2…20, convexity, OLS β/α/R² hand-computed, R² = β²σ²/(β²σ² + idio²) |
| `money` | Annuity closed forms, two-stage DCF collapsing to Gordon and to a perpetuity, implied growth round-tripping, depletion boundaries |
| `debt` | Amortization against the closed-form payoff month, payment-below-interest, avalanche beating snowball across 120 randomized debt sets (and the tie case), two debt tools agreeing to the cent |
| `after-tax` | Two independent taxable-account models agreeing to 1e-9, the pure-deferral identity, turnover drag ordering, employer match |
| `social-security` | SSA's published Case A and Case B to the dime, the FRA table, the statutory claim-age factors, AIME indexing |
| `tax` | Hand-computed cases for every mechanism `src/lib/usTax.ts` models, the SSA provisional-income worksheet, IRMAA, credit ordering, and a seeded continuity fuzz (2,400 probes) proving no discontinuity escapes the cliff detector |
| `data` | Every committed dataset: finiteness, a reducer and npm script that really exist, no observation dated in the future, correlation matrices symmetric and positive semi-definite, survival curves monotone, shares that sum, `nominal = real + breakeven` |
| `copy` | Figures typed into prose, pinned to the data behind them — the fee series, the home-price CAGR and drawdown, the statutory benefit factors, the compounding table, the arcade's history, and the hero chart's axes still reaching the assets they plot |

The two older entry points still work; each now runs its suite:

```bash
node scripts/verify-ssa-pia.mjs      # → npm run verify -- social-security
node scripts/verify-tax-engine.mjs   # → npm run verify -- tax
```

Two findings worth naming, both caught by writing the checks:

- **The Roth lab reported a $0 employer match** at the return slider's own
  minimum: the future-value factor was `(growth − 1) / rate`, which is `0/0`
  at 0%. Now an annuity factor with the `r → 0` limit handled.
- **The 10-year yield decomposition did not add up on screen.** `GS10` is a
  monthly average while `DFII10` and `T10YIE` are daily, so taking the latest
  of each mixed three dates: the page printed 4.47% ≈ 2.44% + 2.20%. The
  reducer now takes all three legs from the same month and throws if they miss
  by more than 2bp.

When you add math, add its check.

## Licensing

Public so it can be audited; not licensed for commercial reuse. Three layers,
each with its own file:

| What | License |
|---|---|
| **Source code** — components, libs, reducers, build tooling | [PolyForm Noncommercial 1.0.0](LICENSE) |
| **Written content** — prose, curriculum, tool copy, blog posts | [CC BY-NC-SA 4.0](CONTENT-LICENSE.md) |
| **Generated datasets** — `src/data/generated/` | [Not redistributable](src/data/generated/LICENSE) |

In practice: read it, run it, fork it, teach from it, check our arithmetic —
all fine, and the reason the repo is public at all. Educational institutions
are explicitly covered by both licenses. Selling it, running it with ads, or
putting it behind a paywall is not.

The generated datasets are the one hard stop. They are aggregates derived from
data held under license (CRSP, Thomson/Refinitiv, Petajisto), which permits
publishing derived summaries but not sublicensing them onward — so that right
is not ours to grant. Read them and reproduce them from your own licensed
pull; don't redistribute them. A fork should delete that directory and
regenerate it.

Third-party data always retains its provider's terms and is never relicensed
here; licensed sources appear only as derived aggregates, never as raw records
(see `data/sources/crsp/README.md` for the firewall).

The name **Buy Risk**, the domain, and the visual identity are reserved and not
licensed. A fork must not present itself as Buy Risk.

Commercial licensing or anything the above doesn't cover: **buyriskHQ@gmail.com**.

Repository releases made before 2026-08-26 were published under MIT; that grant
is not revoked for the commits it covered.

## Contributing

Issues and corrections are welcome, especially from classroom use. If a number
looks wrong, please say which tool and what you expected — that is the most
useful bug report this project can get.
