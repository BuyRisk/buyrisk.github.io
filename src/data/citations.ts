/**
 * Citation registry: the single source of truth for the studies and datasets
 * credited across the site. Each tool page renders its relevant subset via the
 * <Sources> component (keyed by TOOL_SOURCES), and the About page renders the
 * full catalogue. Add a source once here and it stays consistent everywhere.
 *
 * Study `venue` carries the full reference (journal, volume, pages) so a plain
 * text citation is unambiguous even without a link. DOIs/URLs are optional and
 * can be filled in over time; datasets always link to their publisher.
 */

export type StudyCategory =
  | "Portfolio theory"
  | "Asset pricing & the CAPM"
  | "Factor models"
  | "Market efficiency & active management"
  | "Behavioral finance"
  | "Diversification & return concentration"
  | "Valuation & long-run returns"
  | "Retirement & withdrawal";

/** Order categories appear in on the About page catalogue. */
export const STUDY_CATEGORY_ORDER: StudyCategory[] = [
  "Portfolio theory",
  "Asset pricing & the CAPM",
  "Factor models",
  "Market efficiency & active management",
  "Behavioral finance",
  "Diversification & return concentration",
  "Valuation & long-run returns",
  "Retirement & withdrawal",
];

export interface Study {
  authors: string;
  year: number;
  title: string;
  /** Full reference tail: journal/publisher, volume(issue): pages. */
  venue: string;
  kind: "paper" | "book";
  category: StudyCategory;
  url?: string;
  note?: string;
}

export interface Dataset {
  name: string;
  publisher: string;
  url: string;
  note?: string;
}

export const STUDIES: Record<string, Study> = {
  // --- Portfolio theory ----------------------------------------------------
  markowitz1952: {
    authors: "Markowitz, H.",
    year: 1952,
    title: "Portfolio Selection",
    venue: "The Journal of Finance 7(1): 77–91",
    kind: "paper",
    category: "Portfolio theory",
    note: "The founding paper of modern portfolio theory.",
  },
  roy1952: {
    authors: "Roy, A. D.",
    year: 1952,
    title: "Safety First and the Holding of Assets",
    venue: "Econometrica 20(3): 431–449",
    kind: "paper",
    category: "Portfolio theory",
  },
  tobin1958: {
    authors: "Tobin, J.",
    year: 1958,
    title: "Liquidity Preference as Behavior Towards Risk",
    venue: "The Review of Economic Studies 25(2): 65–86",
    kind: "paper",
    category: "Portfolio theory",
    note: "Introduces the separation theorem.",
  },
  merton1980: {
    authors: "Merton, R. C.",
    year: 1980,
    title: "On Estimating the Expected Return on the Market: An Exploratory Investigation",
    venue: "Journal of Financial Economics 8(4): 323–361",
    kind: "paper",
    category: "Portfolio theory",
    note: "Variances can be estimated precisely from frequent data; expected returns cannot, however finely the data are sampled. Only a longer history helps, and slowly: the standard error falls with the square root of the years.",
  },
  michaud1989: {
    authors: "Michaud, R. O.",
    year: 1989,
    title: "The Markowitz Optimization Enigma: Is 'Optimized' Optimal?",
    venue: "Financial Analysts Journal 45(1): 31–42",
    kind: "paper",
    category: "Portfolio theory",
    note: "Mean-variance optimizers act as error maximizers, piling into the assets whose expected returns were overestimated. Source of the resampling idea behind the frontier lab's alternate histories.",
  },
  chopraZiemba1993: {
    authors: "Chopra, V. K., & Ziemba, W. T.",
    year: 1993,
    title: "The Effect of Errors in Means, Variances, and Covariances on Optimal Portfolio Choice",
    venue: "The Journal of Portfolio Management 19(2): 6–11",
    kind: "paper",
    category: "Portfolio theory",
    note: "Errors in expected returns cost far more than errors in variances or covariances, which is why the frontier's high-return end is its least reliable part.",
  },
  demiguelGarlappiUppal2009: {
    authors: "DeMiguel, V., Garlappi, L., & Uppal, R.",
    year: 2009,
    title: "Optimal Versus Naive Diversification: How Inefficient Is the 1/N Portfolio Strategy?",
    venue: "The Review of Financial Studies 22(5): 1915–1953",
    kind: "paper",
    category: "Portfolio theory",
    note: "Out of sample, none of 14 optimized strategies reliably beat simply splitting money equally, because estimation error ate their in-sample edge.",
  },
  campbellSunderamViceira2017: {
    authors: "Campbell, J. Y., Sunderam, A., & Viceira, L. M.",
    year: 2017,
    title: "Inflation Bets or Deflation Hedges? The Changing Risks of Nominal Bonds",
    venue: "Critical Finance Review 6(2): 263–301",
    kind: "paper",
    category: "Diversification & return concentration",
    note: "The stock–bond correlation is not a constant: it was positive when inflation drove markets and turned negative once deflation and recession became the bigger fear, which is when Treasuries hedge stocks.",
  },
  longinSolnik2001: {
    authors: "Longin, F., & Solnik, B.",
    year: 2001,
    title: "Extreme Correlation of International Equity Markets",
    venue: "The Journal of Finance 56(2): 649–676",
    kind: "paper",
    category: "Diversification & return concentration",
    note: "Correlation between markets rises in bear markets, not in bull markets: diversification is weakest in the moves investors fear most.",
  },
  peroldSharpe1988: {
    authors: "Perold, A. F., & Sharpe, W. F.",
    year: 1988,
    title: "Dynamic Strategies for Asset Allocation",
    venue: "Financial Analysts Journal 44(1): 16–27",
    kind: "paper",
    category: "Portfolio theory",
    note: "The classic taxonomy of buy-and-hold, constant-mix (rebalancing) and portfolio-insurance strategies. Rebalancing is concave: it does best in volatile but trendless markets and lags in trending ones — and because it buys more as prices fall, it offers less downside protection than buy-and-hold, not more.",
  },
  peroldSchulman1988: {
    authors: "Perold, A. F., & Schulman, E. C.",
    year: 1988,
    title: "The Free Lunch in Currency Hedging: Implications for Investment Policy and Performance Standards",
    venue: "Financial Analysts Journal 44(3): 45–50",
    kind: "paper",
    category: "Portfolio theory",
    note: "Argues currency hedging has ~zero long-run expected return, so it lowers risk for free.",
  },
  dammonSpattZhang2004: {
    authors: "Dammon, R. M., Spatt, C. S., & Zhang, H. H.",
    year: 2004,
    title: "Optimal Asset Location and Allocation with Taxable and Tax-Deferred Investing",
    venue: "The Journal of Finance 59(3): 999–1037",
    kind: "paper",
    category: "Portfolio theory",
    note: "Formalizes asset location: hold the more heavily-taxed asset (bonds) in the tax-deferred account.",
  },

  // --- Asset pricing & the CAPM -------------------------------------------
  treynor1962: {
    authors: "Treynor, J. L.",
    year: 1962,
    title: "Toward a Theory of Market Value of Risky Assets",
    venue: "Unpublished manuscript, 1962; published in R. A. Korajczyk (ed.), Asset Pricing and Portfolio Performance, Risk Books, 1999, pp. 15–22",
    kind: "paper",
    category: "Asset pricing & the CAPM",
  },
  sharpe1964: {
    authors: "Sharpe, W. F.",
    year: 1964,
    title:
      "Capital Asset Prices: A Theory of Market Equilibrium under Conditions of Risk",
    venue: "The Journal of Finance 19(3): 425–442",
    kind: "paper",
    category: "Asset pricing & the CAPM",
  },
  lintner1965: {
    authors: "Lintner, J.",
    year: 1965,
    title:
      "The Valuation of Risk Assets and the Selection of Risky Investments in Stock Portfolios and Capital Budgets",
    venue: "The Review of Economics and Statistics 47(1): 13–37",
    kind: "paper",
    category: "Asset pricing & the CAPM",
  },
  mossin1966: {
    authors: "Mossin, J.",
    year: 1966,
    title: "Equilibrium in a Capital Asset Market",
    venue: "Econometrica 34(4): 768–783",
    kind: "paper",
    category: "Asset pricing & the CAPM",
  },
  famaMacBeth1973: {
    authors: "Fama, E. F., & MacBeth, J. D.",
    year: 1973,
    title: "Risk, Return, and Equilibrium: Empirical Tests",
    venue: "Journal of Political Economy 81(3): 607–636",
    kind: "paper",
    category: "Asset pricing & the CAPM",
  },
  black1973: {
    authors: "Black, F., & Scholes, M.",
    year: 1973,
    title: "The Pricing of Options and Corporate Liabilities",
    venue: "Journal of Political Economy 81(3): 637–654",
    kind: "paper",
    category: "Asset pricing & the CAPM",
    note: "The Black–Scholes option-pricing formula.",
  },
  merton1973: {
    authors: "Merton, R. C.",
    year: 1973,
    title: "Theory of Rational Option Pricing",
    venue: "The Bell Journal of Economics and Management Science 4(1): 141–183",
    kind: "paper",
    category: "Asset pricing & the CAPM",
  },

  // --- Factor models -------------------------------------------------------
  famaFrench1992: {
    authors: "Fama, E. F., & French, K. R.",
    year: 1992,
    title: "The Cross-Section of Expected Stock Returns",
    venue: "The Journal of Finance 47(2): 427–465",
    kind: "paper",
    category: "Factor models",
  },
  famaFrench1993: {
    authors: "Fama, E. F., & French, K. R.",
    year: 1993,
    title: "Common Risk Factors in the Returns on Stocks and Bonds",
    venue: "Journal of Financial Economics 33(1): 3–56",
    kind: "paper",
    category: "Factor models",
    note: "The three-factor model.",
  },
  famaFrench2015: {
    authors: "Fama, E. F., & French, K. R.",
    year: 2015,
    title: "A Five-Factor Asset Pricing Model",
    venue: "Journal of Financial Economics 116(1): 1–22",
    kind: "paper",
    category: "Factor models",
  },
  jegadeeshTitman1993: {
    authors: "Jegadeesh, N., & Titman, S.",
    year: 1993,
    title:
      "Returns to Buying Winners and Selling Losers: Implications for Stock Market Efficiency",
    venue: "The Journal of Finance 48(1): 65–91",
    kind: "paper",
    category: "Factor models",
    note: "Documents the momentum effect.",
  },
  mcleanPontiff2016: {
    authors: "McLean, R. D., & Pontiff, J.",
    year: 2016,
    title: "Does Academic Research Destroy Stock Return Predictability?",
    venue: "The Journal of Finance 71(1): 5–32",
    kind: "paper",
    category: "Factor models",
    note: "Across 97 published predictors, returns run ~26% lower out of sample and ~58% lower after publication — the reason historical factor premia are upper bounds, not entitlements.",
  },
  carhart1997: {
    authors: "Carhart, M. M.",
    year: 1997,
    title: "On Persistence in Mutual Fund Performance",
    venue: "The Journal of Finance 52(1): 57–82",
    kind: "paper",
    category: "Factor models",
    note: "Adds momentum as a fourth factor.",
  },

  // --- Behavioral finance --------------------------------------------------
  kahnemanTversky1979: {
    authors: "Kahneman, D., & Tversky, A.",
    year: 1979,
    title: "Prospect Theory: An Analysis of Decision under Risk",
    venue: "Econometrica 47(2): 263–291",
    kind: "paper",
    category: "Behavioral finance",
    note: "The foundation of behavioral finance; losses loom larger than equivalent gains.",
  },
  tverskyKahneman1974: {
    authors: "Tversky, A., & Kahneman, D.",
    year: 1974,
    title: "Judgment under Uncertainty: Heuristics and Biases",
    venue: "Science 185(4157): 1124–1131",
    kind: "paper",
    category: "Behavioral finance",
    note: "Anchoring, availability, and representativeness — including the wheel-of-fortune anchoring experiment the arcade's 'wheel' game recreates.",
  },
  tverskyKahneman1981: {
    authors: "Tversky, A., & Kahneman, D.",
    year: 1981,
    title: "The Framing of Decisions and the Psychology of Choice",
    venue: "Science 211(4481): 453–458",
    kind: "paper",
    category: "Behavioral finance",
    note: "Identical outcomes, opposite choices when worded as gains vs losses — the design behind the arcade's framing game.",
  },
  shefrinStatman1985: {
    authors: "Shefrin, H., & Statman, M.",
    year: 1985,
    title: "The Disposition to Sell Winners Too Early and Ride Losers Too Long: Theory and Evidence",
    venue: "Journal of Finance 40(3): 777–790",
    kind: "paper",
    category: "Behavioral finance",
    note: "Named the disposition effect the arcade's 'Sell something' game measures.",
  },
  odean1998: {
    authors: "Odean, T.",
    year: 1998,
    title: "Are Investors Reluctant to Realize Their Losses?",
    venue: "Journal of Finance 53(5): 1775–1798",
    kind: "paper",
    category: "Behavioral finance",
    note: "10,000 brokerage accounts: investors realize gains far more readily than losses, and the winners they sell go on to beat the losers they keep.",
  },
  arkesBlumer1985: {
    authors: "Arkes, H. R., & Blumer, C.",
    year: 1985,
    title: "The Psychology of Sunk Cost",
    venue: "Organizational Behavior and Human Decision Processes 35(1): 124–140",
    kind: "paper",
    category: "Behavioral finance",
    note: "Money already spent keeps voting on decisions it can't affect — the arcade's sunk-cost vignettes.",
  },
  baronHershey1988: {
    authors: "Baron, J., & Hershey, J. C.",
    year: 1988,
    title: "Outcome Bias in Decision Evaluation",
    venue: "Journal of Personality and Social Psychology 54(4): 569–579",
    kind: "paper",
    category: "Behavioral finance",
    note: "Identical decisions judged differently by how the dice landed — the arcade's 'Good call?' game.",
  },
  alpertRaiffa1982: {
    authors: "Alpert, M., & Raiffa, H.",
    year: 1982,
    title: "A Progress Report on the Training of Probability Assessors",
    venue: "in Kahneman, Slovic & Tversky (eds.), Judgment under Uncertainty",
    kind: "paper",
    category: "Behavioral finance",
    note: "The confidence-interval calibration test (first circulated 1969): asked for ranges they were 98% sure of, subjects' ranges missed the truth over 40% of the time. The '90% sure, right about half the time' version is Russo & Schoemaker (1989).",
  },
  asch1955: {
    authors: "Asch, S. E.",
    year: 1955,
    title: "Opinions and Social Pressure",
    venue: "Scientific American 193(5): 31–35",
    kind: "paper",
    category: "Behavioral finance",
    note: "The line-length conformity experiments: 75% of subjects denied their own eyes at least once to agree with a group — the arcade's 'crowd' game.",
  },
  bikhchandaniHirshleiferWelch1992: {
    authors: "Bikhchandani, S., Hirshleifer, D., & Welch, I.",
    year: 1992,
    title: "A Theory of Fads, Fashion, Custom, and Cultural Change as Informational Cascades",
    venue: "Journal of Political Economy 100(5): 992–1026",
    kind: "paper",
    category: "Behavioral finance",
    note: "How rational copying snowballs into cascades and manias.",
  },
  kahnemanKnetschThaler1990: {
    authors: "Kahneman, D., Knetsch, J. L., & Thaler, R. H.",
    year: 1990,
    title: "Experimental Tests of the Endowment Effect and the Coase Theorem",
    venue: "Journal of Political Economy 98(6): 1325–1348",
    kind: "paper",
    category: "Behavioral finance",
    note: "The coffee-mug experiments: owners demand about twice what buyers will pay for the identical item — the arcade's 'Yours to sell' game.",
  },
  fischhoff1975: {
    authors: "Fischhoff, B.",
    year: 1975,
    title: "Hindsight ≠ Foresight: The Effect of Outcome Knowledge on Judgment under Uncertainty",
    venue: "Journal of Experimental Psychology: Human Perception and Performance 1(3): 288–299",
    kind: "paper",
    category: "Behavioral finance",
    note: "Creeping determinism: knowing an outcome inflates how predictable it feels — the arcade's 'You knew it all along' game.",
  },
  // --- Market efficiency & active management ------------------------------
  dicksonShoven1995: {
    authors: "Dickson, J. M., & Shoven, J. B.",
    year: 1995,
    title: "Taxation and Mutual Funds: An Investor Perspective",
    venue: "Tax Policy and the Economy 9: 151–180",
    kind: "paper",
    category: "Market efficiency & active management",
    note: "Quantifies how fund turnover and distributions erode after-tax returns.",
  },
  samuelson1965: {
    authors: "Samuelson, P. A.",
    year: 1965,
    title: "Proof That Properly Anticipated Prices Fluctuate Randomly",
    venue: "Industrial Management Review 6(2): 41–49",
    kind: "paper",
    category: "Market efficiency & active management",
  },
  fama1970: {
    authors: "Fama, E. F.",
    year: 1970,
    title: "Efficient Capital Markets: A Review of Theory and Empirical Work",
    venue: "The Journal of Finance 25(2): 383–417",
    kind: "paper",
    category: "Market efficiency & active management",
  },
  fama1991: {
    authors: "Fama, E. F.",
    year: 1991,
    title: "Efficient Capital Markets: II",
    venue: "The Journal of Finance 46(5): 1575–1617",
    kind: "paper",
    category: "Market efficiency & active management",
  },
  grossmanStiglitz1980: {
    authors: "Grossman, S. J., & Stiglitz, J. E.",
    year: 1980,
    title: "On the Impossibility of Informationally Efficient Markets",
    venue: "The American Economic Review 70(3): 393–408",
    kind: "paper",
    category: "Market efficiency & active management",
  },
  jensen1968: {
    authors: "Jensen, M. C.",
    year: 1968,
    title: "The Performance of Mutual Funds in the Period 1945–1964",
    venue: "The Journal of Finance 23(2): 389–416",
    kind: "paper",
    category: "Market efficiency & active management",
  },
  sharpe1966: {
    authors: "Sharpe, W. F.",
    year: 1966,
    title: "Mutual Fund Performance",
    venue: "The Journal of Business 39(1): 119–138",
    kind: "paper",
    category: "Market efficiency & active management",
    note: "Introduces the reward-to-variability (Sharpe) ratio.",
  },
  barberOdean2000: {
    authors: "Barber, B. M., & Odean, T.",
    year: 2000,
    title: "Trading Is Hazardous to Your Wealth: The Common Stock Investment Performance of Individual Investors",
    venue: "The Journal of Finance 55(2): 773–806",
    kind: "paper",
    category: "Behavioral finance",
    note: "The more households traded, the worse they did: the most active fifth trailed the market by about 6.5 points a year, mostly from trading costs.",
  },
  russoSchoemaker1989: {
    authors: "Russo, J. E., & Schoemaker, P. J. H.",
    year: 1989,
    title: "Decision Traps: Ten Barriers to Brilliant Decision-Making and How to Overcome Them",
    venue: "Doubleday",
    kind: "book",
    category: "Behavioral finance",
    note: "Managers asked for 90%-confidence ranges trapped the true value only about half the time — the calibration result the arcade's quiz reproduces.",
  },
  tverskyKahneman1992: {
    authors: "Tversky, A., & Kahneman, D.",
    year: 1992,
    title: "Advances in Prospect Theory: Cumulative Representation of Uncertainty",
    venue: "Journal of Risk and Uncertainty 5(4): 297–323",
    kind: "paper",
    category: "Behavioral finance",
    note: "Cumulative prospect theory, and the source of the widely quoted loss-aversion coefficient of about 2.25.",
  },
  rabin2000: {
    authors: "Rabin, M.",
    year: 2000,
    title: "Risk Aversion and Expected-Utility Theory: A Calibration Theorem",
    venue: "Econometrica 68(5): 1281–1292",
    kind: "paper",
    category: "Behavioral finance",
    note: "Turning down small favorable gambles is inconsistent with any plausible expected-utility risk aversion over wealth — the argument that loss aversion, not diminishing marginal utility, explains it.",
  },
  miller2007: {
    authors: "Miller, R. M.",
    year: 2007,
    title: "Measuring the True Cost of Active Management by Mutual Funds",
    venue: "Journal of Investment Management 5(1): 29–49",
    kind: "paper",
    category: "Market efficiency & active management",
    note: "The 'fee on the active slice' arithmetic: a fund's expense ratio, charged on the whole portfolio, is a far steeper fee on the part that actually differs from the index.",
  },
  rickCryderLoewenstein2008: {
    authors: "Rick, S. I., Cryder, C. E., & Loewenstein, G.",
    year: 2008,
    title: "Tightwads and Spendthrifts",
    venue: "Journal of Consumer Research 34(6): 767–782",
    kind: "paper",
    category: "Behavioral finance",
    note: "Introduces and validates the four-item Spendthrift–Tightwad scale, a measure of the pain of paying. Across 13,327 respondents, tightwads outnumbered spendthrifts 3:2, scores tracked credit-card debt and savings but barely income, and a single adjective ('a small $5 fee') nearly erased the tightwad–spendthrift gap in willingness to pay. The arcade's 'Does spending hurt?' reproduces the scale verbatim, scored as published.",
  },
  morningstarMindTheGap2026: {
    authors: "Ptak, J.",
    year: 2026,
    title: "Mind the Gap 2026: US stock fund investors made history; crypto mavens stumbled",
    venue: "Morningstar Portfolio and Planning Research",
    kind: "paper",
    category: "Behavioral finance",
    note: "The authoritative investor-return-gap study. Over the 10 years to Dec. 2025, the average dollar earned 8.7%/yr vs. funds' 9.9% total return — a ~1.2pp gap; the US-equity gap was the smallest of any category at ~0.4pp, close to this tool's independently computed CRSP medians (~0.3pp for US-equity funds, ~0.5pp across all funds; asset-weighted, our gap is roughly zero). The gap widens with category volatility (sector and alternative funds worst).",
  },
  cremersPetajisto2009: {
    authors: "Cremers, M., & Petajisto, A.",
    year: 2009,
    title: "How Active Is Your Fund Manager? A New Measure That Predicts Performance",
    venue: "The Review of Financial Studies 22(9): 3329–3365",
    kind: "paper",
    category: "Market efficiency & active management",
    note: "Introduced Active Share — the fraction of holdings that differ from the benchmark. Funds with the highest Active Share beat their benchmarks; closet indexers (low Active Share, active fees) lagged.",
  },
  petajisto2013: {
    authors: "Petajisto, A.",
    year: 2013,
    title: "Active Share and Mutual Fund Performance",
    venue: "Financial Analysts Journal 69(4): 73–93",
    kind: "paper",
    category: "Market efficiency & active management",
    note: "Documents the rise of closet indexing (roughly a third of US equity fund assets by 2009). The 'fee on the active slice' arithmetic the tool uses follows Miller (2007).",
  },
  sharpe1991: {
    authors: "Sharpe, W. F.",
    year: 1991,
    title: "The Arithmetic of Active Management",
    venue: "Financial Analysts Journal 47(1): 7–9",
    kind: "paper",
    category: "Market efficiency & active management",
  },
  famaFrench2010: {
    authors: "Fama, E. F., & French, K. R.",
    year: 2010,
    title: "Luck versus Skill in the Cross-Section of Mutual Fund Returns",
    venue: "The Journal of Finance 65(5): 1915–1947",
    kind: "paper",
    category: "Market efficiency & active management",
  },
  christoffersenEvansMusto2013: {
    authors: "Christoffersen, S. E. K., Evans, R., & Musto, D. K.",
    year: 2013,
    title: "What Do Consumers' Fund Flows Maximize? Evidence from Their Brokers' Incentives",
    venue: "The Journal of Finance 68(1): 201–235",
    kind: "paper",
    category: "Market efficiency & active management",
    note: "Established the standard construction of monthly fund flows from Form N-SAR Item 28 (new sales minus redemptions), the convention the Watch-the-Money tab follows.",
  },
  malkiel1973: {
    authors: "Malkiel, B. G.",
    year: 1973,
    title: "A Random Walk Down Wall Street",
    venue: "W. W. Norton & Company",
    kind: "book",
    category: "Market efficiency & active management",
  },

  // --- Diversification & return concentration -----------------------------
  frenchPoterba1991: {
    authors: "French, K. R., & Poterba, J. M.",
    year: 1991,
    title: "Investor Diversification and International Equity Markets",
    venue: "American Economic Review 81(2): 222–226",
    kind: "paper",
    category: "Diversification & return concentration",
    note: "The classic documentation of home bias: investors hold far more domestic equity than market weights imply.",
  },
  evansArcher1968: {
    authors: "Evans, J. L., & Archer, S. H.",
    year: 1968,
    title: "Diversification and the Reduction of Dispersion: An Empirical Analysis",
    venue: "The Journal of Finance 23(5): 761–767",
    kind: "paper",
    category: "Diversification & return concentration",
  },
  eltonGruber1977: {
    authors: "Elton, E. J., & Gruber, M. J.",
    year: 1977,
    title: "Risk Reduction and Portfolio Size: An Analytical Solution",
    venue: "The Journal of Business 50(4): 415–437",
    kind: "paper",
    category: "Diversification & return concentration",
  },
  statman1987: {
    authors: "Statman, M.",
    year: 1987,
    title: "How Many Stocks Make a Diversified Portfolio?",
    venue: "Journal of Financial and Quantitative Analysis 22(3): 353–363",
    kind: "paper",
    category: "Diversification & return concentration",
  },
  bessembinder2018: {
    authors: "Bessembinder, H.",
    year: 2018,
    title: "Do Stocks Outperform Treasury Bills?",
    venue: "Journal of Financial Economics 129(3): 440–457",
    kind: "paper",
    category: "Diversification & return concentration",
  },
  bessembinder2023: {
    authors: "Bessembinder, H., Chen, T.-F., Choi, G., & Wei, K.-C. J.",
    year: 2023,
    title: "Long-Term Shareholder Returns: Evidence from 64,000 Global Stocks",
    venue: "Financial Analysts Journal 79(3): 33–63",
    kind: "paper",
    category: "Diversification & return concentration",
  },

  // --- Valuation & long-run returns ---------------------------------------
  shiller1981: {
    authors: "Shiller, R. J.",
    year: 1981,
    title:
      "Do Stock Prices Move Too Much to Be Justified by Subsequent Changes in Dividends?",
    venue: "The American Economic Review 71(3): 421–436",
    kind: "paper",
    category: "Valuation & long-run returns",
  },
  campbellShiller1988: {
    authors: "Campbell, J. Y., & Shiller, R. J.",
    year: 1988,
    title: "Stock Prices, Earnings, and Expected Dividends",
    venue: "The Journal of Finance 43(3): 661–676",
    kind: "paper",
    category: "Valuation & long-run returns",
  },
  shiller2000: {
    authors: "Shiller, R. J.",
    year: 2000,
    title: "Irrational Exuberance",
    venue: "Princeton University Press",
    kind: "book",
    category: "Valuation & long-run returns",
  },
  dimsonMarshStaunton2002: {
    authors: "Dimson, E., Marsh, P., & Staunton, M.",
    year: 2002,
    title: "Triumph of the Optimists: 101 Years of Global Investment Returns",
    venue: "Princeton University Press",
    kind: "book",
    category: "Valuation & long-run returns",
  },
  jorda2019: {
    authors: "Jordà, Ò., Knoll, K., Kuvshinov, D., Schularick, M., & Taylor, A. M.",
    year: 2019,
    title: "The Rate of Return on Everything, 1870–2015",
    venue: "The Quarterly Journal of Economics 134(3): 1225–1298",
    kind: "paper",
    category: "Valuation & long-run returns",
  },

  // --- Retirement & withdrawal --------------------------------------------
  bengen1994: {
    authors: "Bengen, W. P.",
    year: 1994,
    title: "Determining Withdrawal Rates Using Historical Data",
    venue: "Journal of Financial Planning 7(4): 171–180",
    kind: "paper",
    category: "Retirement & withdrawal",
    note: "Origin of the “4% rule.”",
  },
  cooley1998: {
    authors: "Cooley, P. L., Hubbard, C. M., & Walz, D. T.",
    year: 1998,
    title: "Retirement Savings: Choosing a Withdrawal Rate That Is Sustainable",
    venue: "AAII Journal 20(2): 16–21",
    kind: "paper",
    category: "Retirement & withdrawal",
    note: "The “Trinity study.”",
  },
  guytonKlinger2006: {
    authors: "Guyton, J. T., & Klinger, W. J.",
    year: 2006,
    title: "Decision Rules and Maximum Initial Withdrawal Rates",
    venue: "Journal of Financial Planning 19(3): 48–58",
    kind: "paper",
    category: "Retirement & withdrawal",
    note: "The guardrails approach: flexing spending with decision rules (capital-preservation and prosperity rules) lets you start at a higher withdrawal rate without running out.",
  },
  shovenSlavov2014: {
    authors: "Shoven, J. B., & Slavov, S. N.",
    year: 2014,
    title: "Does It Pay to Delay Social Security?",
    venue: "Journal of Pension Economics & Finance 13(2): 121–144",
    kind: "paper",
    category: "Retirement & withdrawal",
  },
};

export const DATASETS: Record<string, Dataset> = {
  french: {
    name: "Kenneth R. French Data Library",
    publisher: "Tuck School of Business, Dartmouth College",
    url: "https://mba.tuck.dartmouth.edu/pages/faculty/ken.french/data_library.html",
    note: "Data © Eugene F. Fama and Kenneth R. French. The library publishes no formal license; we ship derived series (daily market returns, regional monthly returns, factor summaries) with attribution, not the library's files.",
  },
  nsar: {
    name: "Form N-SAR filings (Item 28 monthly fund flows), 1993–2017",
    publisher: "US Securities and Exchange Commission, via EDGAR",
    url: "https://www.sec.gov/about/forms/formn-sar.pdf",
    note: "Public SEC filings — the semi-annual census form for registered funds, rescinded June 1, 2018 (replaced by Forms N-CEN and N-PORT), which is why the series ends there. Filings parsed into a research database by Kellogg Research Support, Northwestern University; monthly industry aggregates computed by the author. US government records, public domain.",
  },
  aqr: {
    name: "AQR Factor & Quality-Minus-Junk / Betting-Against-Beta datasets",
    publisher: "AQR Capital Management",
    url: "https://www.aqr.com/Insights/Datasets",
    note: "Datasets 'Quality Minus Junk: Factors, Monthly' and 'Betting Against Beta: Equity Factors Data, Monthly'. AQR's site terms prohibit reproducing or publishing its content without written consent, so the series are not redistributed: only a handful of long-run annualized summary figures (facts about the factors) are quoted here, with attribution to AQR and to the underlying papers.",
  },
  pastorStambaugh: {
    name: "Liquidity factor (traded)",
    publisher: "Ľuboš Pástor & Robert F. Stambaugh",
    url: "https://faculty.chicagobooth.edu/lubos-pastor/data",
    note: "The traded liquidity factor (LIQ_V) of Pástor & Stambaugh (2003), monthly from January 1968, from Ľuboš Pástor's Chicago Booth data page. No usage terms are published; we ship its long-run annualized premium only.",
  },
  petajisto: {
    name: "Active Share dataset (US equity mutual funds)",
    publisher: "Antti Petajisto",
    url: "https://www.petajisto.net/data.html",
    note: "Used per the author's terms, which require citing this website as the source and citing Petajisto (2013). We ship asset-weighted aggregates only; the raw fund-level panel is licensed and not redistributed.",
  },
  crsp: {
    name: "CRSP US Stock Database",
    publisher: "Center for Research in Security Prices, LLC, via WRDS",
    url: "https://www.crsp.org/",
    note: "Source: CRSP®, Center for Research in Security Prices, Booth School of Business, The University of Chicago. Used with permission. All rights reserved. Accessed through WRDS under an academic subscription; only aggregate, non-identifiable statistics are published here — never a per-security series.",
  },
  crspSp500: {
    name: "CRSP S&P 500 Indexes & Daily Constituents",
    publisher: "Center for Research in Security Prices, LLC, via WRDS",
    url: "https://www.crsp.org/",
    note: "Source: CRSP®, Center for Research in Security Prices, The University of Chicago. Used with permission. All rights reserved. We ship only index-level aggregates — month-end concentration, index returns, and decade snapshots of the top-10 tickers by weight; no per-stock time series is redistributed. Pending written confirmation of the license's scope for public educational use.",
  },
  crspMf: {
    name: "CRSP Survivor-Bias-Free US Mutual Fund Database",
    publisher: "Center for Research in Security Prices, LLC, via WRDS",
    url: "https://www.crsp.org/",
    note: "Source: CRSP®, Center for Research in Security Prices, The University of Chicago. Used with permission. All rights reserved. The behavior gap is computed from fund monthly returns and net assets; only universe-level aggregates and a few anonymized illustrative cases (described by era and category, not named) are published — no per-fund panel is redistributed. Pending written confirmation of the license's scope for public educational use.",
  },
  irsRevProc: {
    name: "IRS Revenue Procedures (annual inflation adjustments) & H.R.1 (2025)",
    publisher: "Internal Revenue Service / US Congress",
    url: "https://www.irs.gov/pub/irs-drop/rp-25-32.pdf",
    note: "Federal brackets, standard deductions, capital-gains thresholds, EIC and Child Tax Credit parameters, and saver's-credit tiers by tax year, plus Medicare IRMAA tiers (CMS). Collated via the community-maintained Case Study Spreadsheet (Mr. Money Mustache forums), whose marginal-rate analysis inspired this tool; our engine is validated against it.",
  },
  thomsonS12: {
    name: "Thomson Reuters Mutual Fund Holdings (s12)",
    publisher: "LSEG / Refinitiv, via WRDS",
    url: "https://wrds-www.wharton.upenn.edu/",
    note: "Used under license. Fund portfolio overlap is computed from quarterly holdings filings; only anonymized fund-level summaries are published (Fund A–L, ordered by assets) — no names, no positions. Pending written confirmation of the license's scope for public educational use.",
  },
  shiller: {
    name: "U.S. Stock Markets 1871–Present and CAPE Ratio",
    publisher: "Robert J. Shiller, Yale University",
    url: "https://shillerdata.com/",
    note: "The spreadsheet (ie_data.xls) behind Irrational Exuberance, republished by its author with a disclaimer and no usage terms. We ship monthly real total returns and the CAPE series derived from it, with attribution.",
  },
  damodaran: {
    name: "Historical Returns on Stocks, Bonds, Bills & Real Estate — United States",
    publisher: "Aswath Damodaran, NYU Stern School of Business",
    url: "https://pages.stern.nyu.edu/~adamodar/New_Home_Page/datacurrent.html",
    note: "Annual series from 1928 (histretSP.xls), published by the author without stated usage terms; used with attribution.",
  },
  fred: {
    name: "Federal Reserve Economic Data (FRED)",
    publisher: "Federal Reserve Bank of St. Louis",
    url: "https://fred.stlouisfed.org/",
    note: "Series retrieved from FRED and cited to their originators per FRED's terms of use: Treasury yields (Board of Governors), CPI (BLS), 30-year mortgage rates (Freddie Mac PMMS), consumer credit rates (Board of Governors). The S&P Cotality Case-Shiller home-price index (© S&P Dow Jones Indices) is marked 'pre-approval required' on FRED, so only three headline statistics computed from it (long-run appreciation, worst drawdown, rolling-return range) appear here; the index levels are not republished.",
  },
  ftseGlobalAllCap: {
    name: "FTSE Global All Cap Index — Factsheet",
    publisher: "FTSE Russell (LSEG)",
    url: "https://research.ftserussell.com/Analytics/Factsheets/Home/DownloadSingleIssue?issueName=GEISLMS&IsManual=false",
    note: "Monthly factsheet for the whole-world index Vanguard's VT tracks (© LSEG; reproduction of the factsheet requires permission). Only its headline region weights and constituent count are cited here, with attribution; the site records the as-at month it used.",
  },
  vanguardVT: {
    name: "Total World Stock ETF (VT) — Portfolio composition",
    publisher: "The Vanguard Group",
    url: "https://investor.vanguard.com/investment-products/etfs/profile/vt",
    note: "Region allocations used to cross-check and seed the market-cap breakdown.",
  },
  irsPub550: {
    name: "Publication 550: Investment Income and Expenses (Wash Sales)",
    publisher: "Internal Revenue Service",
    url: "https://www.irs.gov/publications/p550",
    note: "The wash-sale rule (IRC §1091) and the “substantially identical” standard. The IRS does not define the term for funds tracking different indexes.",
  },
  bls: {
    name: "Consumer Price Index (CPI) series",
    publisher: "U.S. Bureau of Labor Statistics, via FRED",
    url: "https://www.bls.gov/cpi/",
    note: "Annual price levels by spending category.",
  },
  irsRetirementLimits: {
    name: "2026 Retirement Plan Contribution Limits (COLA)",
    publisher: "Internal Revenue Service",
    url: "https://www.irs.gov/retirement-plans/cola-increases-for-dollar-limitations-on-benefits-and-contributions",
    note: "Elective deferral, catch-up, and IRA limits and phase-outs, indexed annually.",
  },
  irsHsaLimits: {
    name: "Rev. Proc. 2025-19 (2026 HSA & HDHP limits)",
    publisher: "Internal Revenue Service",
    url: "https://www.irs.gov/pub/irs-drop/rp-25-19.pdf",
    note: "Inflation-adjusted HSA contribution limits and HDHP parameters for 2026.",
  },
  irsPub915: {
    name: "Publication 915: Social Security and Equivalent Railroad Retirement Benefits",
    publisher: "Internal Revenue Service",
    url: "https://www.irs.gov/publications/p915",
    note: "The worksheet for how much of a Social Security benefit is federally taxable.",
  },
  cmsIrmaa: {
    name: "2026 Medicare Parts B & D Premiums (IRMAA)",
    publisher: "Centers for Medicare & Medicaid Services",
    url: "https://www.medicare.gov/basics/costs/medicare-costs",
    note: "Income-related monthly adjustment amounts and tiers, based on MAGI from two years prior.",
  },
  bogleheads: {
    name: "Prioritizing investments",
    publisher: "Bogleheads wiki",
    url: "https://www.bogleheads.org/wiki/Prioritizing_investments",
    note: "The community 'order of operations' the Next Dollar ladder follows.",
  },
  treasuryDaily: {
    name: "Daily Treasury Par Yield Curve Rates",
    publisher: "U.S. Department of the Treasury",
    url: "https://home.treasury.gov/resource-center/data-chart-center/interest-rates/TextView?type=daily_treasury_yield_curve",
    note: "The daily CMT par yields, fetched client-side from Treasury's public CSV feed (no API key).",
  },
  ssa: {
    name: "Actuarial Life Tables & Benefit Data",
    publisher: "U.S. Social Security Administration, Office of the Chief Actuary",
    url: "https://www.ssa.gov/oact/",
    note: "Period life table, wage index, bend points and COLA history. US government work in the public domain.",
  },
  ici: {
    name: "Trends in the Expenses and Fees of Funds",
    publisher: "Investment Company Institute",
    url: "https://www.ici.org/research/stats/fees",
    note: "Li, Lei (2026), 'Trends in the Expenses and Fees of Funds, 2025,' ICI Research Perspective 32(1), © Investment Company Institute. ICI permits brief, attributed excerpts; the asset-weighted average expense ratios quoted here are such excerpts, linked to the report, and no underlying data are republished.",
  },
  spiva: {
    name: "SPIVA U.S. Scorecard (Year-End 2025)",
    publisher: "S&P Dow Jones Indices",
    url: "https://www.spglobal.com/spdji/en/research-insights/spiva/",
    note: "© S&P Dow Jones Indices LLC. S&P DJI prohibits redistribution or reproduction of the report without permission; only a few specific figures are transcribed here, with attribution, as brief factual quotation.",
  },
};

export interface ToolSources {
  studies: string[];
  datasets: string[];
  /**
   * Plain-language note on HOW this tool is built and which of the linked
   * sources actually feed it — including when the answer is "none, this is a
   * model". Rendered by <Sources> above the reference lists. Keep it concrete
   * and honest: name the real series, and say plainly when something is
   * synthetic, illustrative, or an editorial judgment rather than a
   * calculation.
   */
  method?: string;
}

/** Keyed by the tool's slug (the last segment of its /tools/<slug> href). */
export const TOOL_SOURCES: Record<string, ToolSources> = {
  // No studies or datasets: these five calculators are arithmetic on user
  // input. The method note is the whole point of the entry.
  "money-basics": {
    studies: [],
    datasets: [],
    method:
      "Pure arithmetic on the numbers you type, computed in your browser and never sent anywhere. These five tools use no market data, no forecasts, and no historical returns — the only rate involved is the growth assumption you set yourself on the savings-goal and net-worth tabs.",
  },
  "compound-growth": {
    method:
      "Computed live in your browser from the numbers you enter. The historical modes use real annual US stock, bond, and inflation returns (Damodaran, 1928–present): resampled in five-year blocks for the Monte Carlo runs, and replayed year by year in Twin Lives. Default borrowing rates in the debt tab come from the FRED consumer-rate series.",
    studies: ["bengen1994", "cooley1998"],
    datasets: ["damodaran", "fred"],
  },
  fees: {
    method:
      "Fee, tax, and inflation drag are arithmetic on your inputs, run in the browser. The real-world anchors are ICI's industry expense-ratio series, hidden 12b-1 and load figures computed from CRSP mutual-fund records, the CPI series for inflation, and actual daily US market returns (Fama–French, 1990–present) for the volatility-drag tab.",
    studies: ["sharpe1991", "malkiel1973", "dammonSpattZhang2004", "dicksonShoven1995"],
    datasets: ["ici", "fred", "crspMf", "french"],
  },
  "rent-vs-buy": {
    method:
      "A live comparison computed from the numbers you enter. Its defaults and its uncertainty figures come from real series via FRED — the 30-year mortgage rate and the S&P/Case-Shiller US National Home Price Index, which also supply the worst historical drawdown and the rolling-return range.",
    studies: [],
    datasets: ["fred"],
  },
  diversification: {
    method:
      "Real data where the lesson makes a claim about the world, deliberate simulation where it shows a mechanism. The three frontier labs use average annual nominal returns, volatilities and correlations for six US asset classes, 1928–present (Damodaran), and solve the long-only efficient frontier exactly in your browser; the safe-asset lab treats T-bills as riskless at their average return and solves the long-only tangency portfolio exactly; the alternate histories redraw it from simulated samples as long as the real record, drawn from the same statistics. The decade view splits the real annual stock and 10-year Treasury returns by decade (Damodaran), with a 95% range for each decade's correlation. The stock-count floor uses CRSP US common stocks, and the top-heavy view uses S&P 500 constituent weights from CRSP. The waves, shifting-correlation and noisy-returns views generate synthetic series so the mechanism is visible without real-world noise, and the index-weighting view is an invented five-stock market. Every frontier formula is checked against closed forms and optimality conditions on the /verified page.",
    studies: [
      "markowitz1952",
      "tobin1958",
      "sharpe1966",
      "evansArcher1968",
      "statman1987",
      "merton1980",
      "michaud1989",
      "chopraZiemba1993",
      "demiguelGarlappiUppal2009",
      "longinSolnik2001",
      "campbellSunderamViceira2017",
      "samuelson1965",
    ],
    datasets: ["damodaran", "crsp", "crspSp500"],
  },
  "stock-picking": {
    method:
      "Two halves. The diversification curve and the lifetime-return distribution behind “why a few win” are computed from real CRSP US common-stock records and shipped as aggregate tables. The fair-price and options tabs use no market data at all: they are a textbook two-stage DCF and the Black–Scholes formula, evaluated live on assumptions you choose.",
    studies: ["markowitz1952", "evansArcher1968", "eltonGruber1977", "statman1987", "bessembinder2018", "bessembinder2023", "black1973", "merton1973"],
    datasets: ["crsp", "damodaran"],
  },
  portfolio: {
    method:
      "The frontier and allocation math runs live in your browser. Asset risk, return, and correlation inputs are estimated from long-run historical series (Damodaran, Fama–French, Shiller); the stock/bond and rebalancing tabs replay real annual US returns since 1928; and the bond tab uses Treasury yield data from FRED.",
    studies: ["markowitz1952", "tobin1958", "sharpe1966", "peroldSharpe1988"],
    datasets: ["damodaran", "fred"],
  },
  factors: {
    method:
      "Nothing here is assumed — every plotted figure is estimated from real data: asset-class risk and return from long-run historical series, the security market line from realized betas and returns, and the size, value, profitability, and investment premia from the Fama–French factor library. Your sliders re-run the models against those estimates in the browser. Two honest caveats on the numbers themselves: premia have run materially smaller since their discovery (McLean–Pontiff), and the long series is US-only — the best-performing major market of the century (Dimson–Marsh–Staunton) — so treat historical premia as upper bounds.",
    studies: [
      "treynor1962",
      "sharpe1964",
      "lintner1965",
      "mossin1966",
      "famaMacBeth1973",
      "famaFrench1992",
      "famaFrench1993",
      "famaFrench2015",
      "jegadeeshTitman1993",
      "carhart1997",
      "mcleanPontiff2016",
      "dimsonMarshStaunton2002",
    ],
    datasets: ["french", "aqr", "pastorStambaugh", "damodaran"],
  },
  "beat-the-market": {
    method:
      "Mixed by design. The “predict the next move” game is synthetic — real charts shown against generated random walks. The rest is real: missing-the-best-days uses actual daily US market returns (Fama–French, 1990–present), lump-sum-vs-averaging uses Shiller's monthly series, the active-fund scorecard combines SPIVA with CRSP survivorship records, and closet indexing uses CRSP and Thomson holdings data. Watch-the-money aggregates the monthly gross sales and redemptions every US open-end fund reported to the SEC on Form N-SAR Item 28, 1993–2017 — 158,232 filings; net flow follows Christoffersen, Evans & Musto (2013).",
    studies: [
      "miller2007", "samuelson1965",
      "fama1970",
      "fama1991",
      "grossmanStiglitz1980",
      "shiller1981",
      "malkiel1973",
      "jensen1968",
      "sharpe1991",
      "famaFrench2010",
      "barberOdean2000",
      "cremersPetajisto2009",
      "petajisto2013",
      "carhart1997",
      "christoffersenEvansMusto2013",
    ],
    datasets: ["french", "shiller", "damodaran", "spiva", "petajisto", "crspMf", "thomsonS12", "crspSp500", "nsar"],
  },
  retirement: {
    method:
      "A live simulator driven by the spending, portfolio, and horizon you set. The stress test resamples real annual US stock, bond, and inflation returns (Damodaran, 1928–present) in five-year blocks to build 1,500 alternate retirements; “Same returns, shuffled” replays one real historical window in different orders.",
    studies: ["bengen1994", "cooley1998", "guytonKlinger2006"],
    datasets: ["damodaran"],
  },
  "retirement-accounts": {
    method:
      "Benefit calculations use the Social Security Administration's own published data — the national wage index, PIA bend points, COLAs, and the period life table — and reproduce the SSA's published worked examples exactly. The Roth and harvest-or-convert tabs run current IRS parameters (brackets, deductions, credit thresholds) against the figures you enter.",
    studies: ["shovenSlavov2014"],
    datasets: ["ssa", "irsPub915", "cmsIrmaa", "irsRevProc"],
  },
  "risk-tolerance": {
    method:
      "The questionnaire scoring is our own rubric — a teaching device, not a validated psychometric instrument. The portfolio consequences it shows you are real, though: the best and worst years and the typical range are computed from actual annual US returns since 1928.",
    studies: ["markowitz1952"],
    datasets: ["damodaran"],
  },
  "behavioral-finance": {
    method:
      "The behavior-gap simulation runs on real daily US market returns (Fama–French, 1990–present), and the fund-level gaps are computed from CRSP mutual-fund records. In the arcade, “real or random” shows genuine market history against volatility-matched coin flips, and the quiz answers are computed from the historical return data rather than written by hand; the vignettes are adapted from the published experiments cited above.",
    studies: [
      "kahnemanTversky1979", "tverskyKahneman1992", "rabin2000", "russoSchoemaker1989", "rickCryderLoewenstein2008", "barberOdean2000", "morningstarMindTheGap2026",
      "tverskyKahneman1974", "tverskyKahneman1981", "shefrinStatman1985",
      "odean1998", "arkesBlumer1985", "baronHershey1988", "alpertRaiffa1982",
      "asch1955", "bikhchandaniHirshleiferWelch1992", "kahnemanKnetschThaler1990", "fischhoff1975",
    ],
    datasets: ["french", "crspMf", "damodaran"],
  },
  "next-dollar": {
    method:
      "The priority ladder is editorial judgment about ordering, not a calculation. The marginal-rate tab is a deliberately simplified federal tax engine run live on your inputs, using current IRS revenue-procedure parameters — brackets, standard deduction, capital-gains thresholds, EIC and child-credit tables, saver's-credit tiers — plus CMS's Medicare IRMAA tiers.",
    studies: [],
    datasets: ["bogleheads", "irsRevProc"],
  },
  global: {
    method:
      "Home-market weights come from published global market-capitalization shares, and the US-vs-world cycle uses regional equity returns from the Fama–French regional factor files. The currency-hedging tab is a model: it illustrates the mechanics on assumptions you set rather than replaying any particular currency's history.",
    studies: ["frenchPoterba1991", "peroldSchulman1988", "dimsonMarshStaunton2002"],
    datasets: ["ftseGlobalAllCap", "vanguardVT", "french"],
  },
};
