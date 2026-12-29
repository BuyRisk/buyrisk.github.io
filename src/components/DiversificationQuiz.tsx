import { useMemo, useState, type ReactNode } from "react";
import { axisText, captionText, linePath, niceTicks } from "../lib/chart";
import { efficientAtVol, exactFrontier, portfolioReturn, portfolioVol, twoAssetPoint } from "../lib/portfolio";
import { FRONTIER_ASSETS, FRONTIER_SPAN, FRONTIER_YEARS, statsFor, type FrontierId } from "../data/frontier-assets";
import { historicalReturns } from "../data/generated/historical-returns";
import { decadeCorrelations, fmtRho, stockDrops } from "./CorrelationDriftLab";

/**
 * Check your understanding: the summative half of the lesson's evidence
 * (backwards design, stage 2). One or two questions per learning objective,
 * answered in any order, each with an explanation and, when missed, a link
 * back to the section that teaches it. Nothing is stored or sent anywhere.
 *
 * The chart-reading questions use a small frontier drawn from the same real
 * statistics as the lab above (stocks, Treasuries and gold), so the points are
 * real portfolios, not drawn by hand.
 */

type Opt = { label: string; correct: boolean };
type Question = {
  id: string;
  objective: string;
  review: { href: string; label: string };
  figure?: boolean;
  prompt: ReactNode;
  options: Opt[];
  explain: ReactNode;
};

const pct = (x: number, dp = 1) => `${(x * 100).toFixed(dp)}%`;
const FIG_IDS: FrontierId[] = ["us-stocks", "treasuries", "gold"];
// Objective 6 figures, computed from the annual returns rather than typed.
const DECADES = decadeCorrelations(historicalReturns.series);
const LOW = DECADES.reduce((a, b) => (b.rho < a.rho ? b : a));
const HIGH = DECADES.reduce((a, b) => (b.rho > a.rho ? b : a));
const DROPS = stockDrops(historicalReturns.series);
const BOND_LOSSES = DROPS.filter((y) => y.tbonds < 0).length;

export default function DiversificationQuiz() {
  // The figure: a real frontier and four lettered real portfolios.
  const fig = useMemo(() => {
    const { mus, sigmas, cov } = statsFor(FIG_IDS);
    const F = exactFrontier(mus, cov, 60);
    const bW = [0, 0.5, 0.5]; // half Treasuries, half gold: well inside the frontier
    const B = { vol: portfolioVol(bW, cov), mu: portfolioReturn(bW, mus) };
    const A = efficientAtVol(mus, cov, B.vol, F.minVar)!;
    const C = { vol: sigmas[1], mu: mus[1] }; // 100% Treasuries: the lower, dashed branch
    const D = F.minVar;
    return { F, A, B, C, D, mus, sigmas };
  }, []);

  // Worked numbers for the first question, computed rather than typed.
  const q1 = twoAssetPoint(0.5, 0.1, 0.04, 0.2, 0.08, 0);

  const questions: Question[] = [
    {
      id: "average",
      objective: "Objective 1",
      review: { href: "#free-lunch", label: "The free lunch" },
      prompt: (
        <>
          Two assets: one returns 10% a year with 20% volatility, the other 4% with 8%. They are uncorrelated (ρ = 0).
          What is true of a 50/50 mix?
        </>
      ),
      options: [
        { label: "Return 7%, risk 14%", correct: false },
        { label: "Return 7%, risk below 14%", correct: true },
        { label: "Return below 7%, risk below 14%", correct: false },
      ],
      explain: (
        <>
          Return is always the weighted average: 7%. Risk is not. With ρ = 0 the cross term vanishes, leaving √(0.5²×20²
          + 0.5²×8²) = {pct(q1.vol)}, well under the 14% average. The free lunch is the {((0.14 - q1.vol) * 100).toFixed(1)} points in between.
        </>
      ),
    },
    {
      id: "rho",
      objective: "Objective 2",
      review: { href: "#free-lunch", label: "The free lunch" },
      prompt: <>Two assets' correlation falls from 0.8 to 0.2. Nothing else changes. What happens to a 50/50 mix?</>,
      options: [
        { label: "Its return and its risk both fall", correct: false },
        { label: "Its return is unchanged and its risk falls", correct: true },
        { label: "Its return rises and its risk is unchanged", correct: false },
      ],
      explain: (
        <>
          Correlation appears only in the risk formula, so return cannot move. Lower correlation shrinks the cross term,
          the curve bows further left, and every mix of the two (other than 100% of either) gets safer.
        </>
      ),
    },
    {
      id: "minvar",
      objective: "Objective 3",
      review: { href: "#frontier", label: "The efficient frontier" },
      figure: true,
      prompt: <>In the chart, which labeled portfolio has the least risk of anything you can build from these three assets?</>,
      options: ["A", "B", "C", "D"].map((l) => ({ label: l, correct: l === "D" })),
      explain: (
        <>
          D, the <strong>minimum-variance portfolio</strong>: the frontier's leftmost point, at {pct(fig.D.vol)} risk.
          It is safer than Treasuries alone (C, at {pct(fig.C.vol)}) because gold and stocks barely move with
          Treasuries, so a little of each cancels some of the bonds' swings.
        </>
      ),
    },
    {
      id: "dominated",
      objective: "Objective 3",
      review: { href: "#frontier", label: "The efficient frontier" },
      figure: true,
      prompt: <>Portfolio B sits inside the curve. Which labeled portfolio beats it at the same risk?</>,
      options: ["A", "C", "D", "None: B is fine"].map((l) => ({ label: l, correct: l === "A" })),
      explain: (
        <>
          A, straight above it: the same {pct(fig.B.vol)} risk for {pct(fig.A.mu)} expected return instead of{" "}
          {pct(fig.B.mu)}. B is <strong>inefficient</strong>. Anything inside the curve has a frontier portfolio directly
          above it and another directly to its left.
        </>
      ),
    },
    {
      id: "lower",
      objective: "Objective 3",
      review: { href: "#frontier", label: "The efficient frontier" },
      figure: true,
      prompt: <>C, 100% Treasuries, lies on the curve itself. Is it efficient?</>,
      options: [
        { label: "Yes: every point on the curve is efficient", correct: false },
        { label: "No: it is on the lower, dashed part, and D beats it on both counts", correct: true },
      ],
      explain: (
        <>
          No. The curve is the least risk for each return, but only its upper half is the frontier. Below the
          minimum-variance point you can move up the curve and get more return <em>and</em> less risk, so no one should
          stop there. D offers {pct(fig.D.mu)} at {pct(fig.D.vol)} against C's {pct(fig.C.mu)} at {pct(fig.C.vol)}.
        </>
      ),
    },
    {
      id: "straight",
      objective: "Objective 4",
      review: { href: "#safe-asset", label: "Add a safe asset" },
      prompt: (
        <>
          You put 60% of your money in a risky portfolio with 15% volatility and 40% in T-bills. What is your
          portfolio's risk?
        </>
      ),
      options: [
        { label: "Exactly 9%", correct: true },
        { label: "Less than 9%, because the two diversify each other", correct: false },
        { label: "Still 15%: the risky part sets the risk", correct: false },
      ],
      explain: (
        <>
          Exactly 9%, 60% of 15%. T-bills don't swing, so there is nothing for them to cancel and nothing they add: risk
          scales straight down with the share you hold in the risky part. That is why every split between T-bills and
          one risky portfolio lies on a straight line.
        </>
      ),
    },
    {
      id: "tangency",
      objective: "Objective 4",
      review: { href: "#safe-asset", label: "Add a safe asset" },
      prompt: <>Once T-bills are on the menu, what makes the tangency portfolio the one to combine with them?</>,
      options: [
        { label: "It has the least risk of any risky portfolio", correct: false },
        { label: "Its line from T-bills is the steepest, so its mixes beat every other at the same risk", correct: true },
        { label: "It has the highest expected return", correct: false },
      ],
      explain: (
        <>
          Its line is the steepest: the highest Sharpe ratio, the most extra return per point of risk. Least risk
          describes the minimum-variance portfolio, a different point, and highest return describes the riskiest asset.
          Any other risky mix gives a flatter line, and the curve rises above it somewhere.
        </>
      ),
    },
    {
      id: "floor",
      objective: "Objective 5",
      review: { href: "#how-many", label: "How many is enough?" },
      prompt: <>You go from owning one stock to owning 500, equally weighted. What happens to your risk?</>,
      options: [
        { label: "It falls toward zero", correct: false },
        { label: "It falls to a floor set by risk every stock shares", correct: true },
        { label: "It stays about the same: it's still all stocks", correct: false },
      ],
      explain: (
        <>
          It falls fast at first, then levels off. Company-specific surprises cancel across many holdings, but the
          market's own ups and downs hit every stock at once, and no amount of stock-owning removes them. That floor is{" "}
          <strong>systematic risk</strong>.
        </>
      ),
    },
    {
      id: "paid",
      objective: "Objective 5",
      review: { href: "#how-many", label: "How many is enough?" },
      prompt: <>Why does the market pay no extra expected return for the risk that diversification removes?</>,
      options: [
        { label: "Because it is too small to matter", correct: false },
        { label: "Because anyone can shed it for free, so no one has to be paid to carry it", correct: true },
        { label: "It does pay, through higher dividends", correct: false },
      ],
      explain: (
        <>
          A reward for bearing risk exists only because someone has to bear it. Company-specific risk can be deleted
          by owning many companies, so competition prices it at zero. Market-wide risk cannot be deleted; someone must
          hold it, and that is the risk the market pays for. This is the thesis in the site's name.
        </>
      ),
    },
    {
      id: "estimates",
      objective: "Objective 6",
      review: { href: "#frontier", label: "How sure is the frontier?" },
      prompt: (
        <>
          An optimizer fed a century of returns says the best mix holds exactly 23% in one asset and 0% in another. How
          much should you trust those exact weights?
        </>
      ),
      options: [
        { label: "Fully: a century is plenty of data", correct: false },
        { label: "Not much: expected returns are measured with wide error, and small changes swing the weights", correct: true },
      ],
      explain: (
        <>
          Even {FRONTIER_YEARS} years pins down a stock market's average return only to within about ±
          {((FRONTIER_ASSETS["us-stocks"].sigma / Math.sqrt(FRONTIER_YEARS)) * 100).toFixed(0)} points, and the optimizer
          treats its inputs as exact. Resample the history and the frontier, and especially its weights, move. The
          lesson is the shape, not the decimals.
        </>
      ),
    },
    {
      id: "drift",
      objective: "Objective 6",
      review: { href: "#drift", label: "The curve keeps changing" },
      prompt: (
        <>
          A frontier built on {FRONTIER_SPAN} averages uses one correlation for stocks and Treasuries, close to zero.
          What does that number hide?
        </>
      ),
      options: [
        { label: "Nothing much: the correlation has always been near zero", correct: false },
        { label: "Decades that differed widely, so the real curve has bowed far more in some and far less in others", correct: true },
        { label: "Only measurement error: the true correlation is fixed", correct: false },
      ],
      explain: (
        <>
          Decade by decade it ranged from {fmtRho(LOW.rho)} in the {LOW.label} to {fmtRho(HIGH.rho)} in the{" "}
          {HIGH.label}. Ten years of data make each figure rough, but no range of error spans that gap. The long-run
          frontier is an average shape: a fair guide to the idea, not a promise about the next decade.
        </>
      ),
    },
    {
      id: "crisis",
      objective: "Objective 6",
      review: { href: "#correlation", label: "Timing can jump" },
      prompt: <>In a market crash, what tends to happen to the correlations between stocks?</>,
      options: [
        { label: "They fall, so diversification works best in a crisis", correct: false },
        { label: "They rise toward +1, so diversification helps least when it's needed most", correct: true },
        { label: "They don't change", correct: false },
      ],
      explain: (
        <>
          They rise. In big moves, assets that normally drift apart lurch together, and the cancellation fades exactly
          when it would matter most. Diversification still helps, just less than the calm-market average suggests.
          Safe government bonds have often been the exception: of the {DROPS.length} years US stocks fell more than
          10%, Treasuries lost money in {BOND_LOSSES}.
        </>
      ),
    },
  ];

  const [answers, setAnswers] = useState<Record<string, number>>({});
  const answered = Object.keys(answers).length;
  const right = questions.filter((q) => answers[q.id] != null && q.options[answers[q.id]].correct).length;
  const missed = questions.filter((q) => answers[q.id] != null && !q.options[answers[q.id]].correct);
  const done = answered === questions.length;

  return (
    <div className="ls-quiz">
      <p className="ls-quiz-progress" aria-live="polite">
        {answered} of {questions.length} answered{answered > 0 && <> · {right} right</>}
        {answered > 0 && (
          <button type="button" className="fx-linkbtn" onClick={() => setAnswers({})}>
            start over
          </button>
        )}
      </p>
      <ol className="ls-quiz-list">
        {questions.map((q, qi) => {
          const pick = answers[q.id];
          const isAnswered = pick != null;
          const isRight = isAnswered && q.options[pick].correct;
          const showFig = q.figure && !questions.slice(0, qi).some((p) => p.figure);
          return (
            <li key={q.id} className={`ls-quiz-q${isAnswered ? (isRight ? " is-right" : " is-wrong") : ""}`}>
              {showFig && <QuizFigure fig={fig} />}
              <p className="ls-quiz-obj">{q.objective}</p>
              <p className="ls-quiz-prompt">{q.prompt}</p>
              <div className="ls-predict-options" role="group" aria-label={`Answers to question ${qi + 1}`}>
                {q.options.map((o, i) => (
                  <button
                    key={o.label}
                    type="button"
                    className={
                      "ls-predict-opt" +
                      (isAnswered && i === pick ? (o.correct ? " is-right" : " is-wrong") : "") +
                      (isAnswered && i !== pick && o.correct ? " is-answer" : "")
                    }
                    aria-pressed={pick === i}
                    disabled={isAnswered}
                    onClick={() => setAnswers((a) => ({ ...a, [q.id]: i }))}
                  >
                    {o.label}
                  </button>
                ))}
              </div>
              {isAnswered && (
                <div className="ls-predict-reveal">
                  <p className="ls-predict-verdict">{isRight ? "Right." : "Not quite."}</p>
                  <p className="ls-predict-explain">{q.explain}</p>
                  {!isRight && (
                    <a className="ls-quiz-review" href={q.review.href}>
                      Revisit: {q.review.label} →
                    </a>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ol>
      {done && (
        <div className="ls-quiz-summary">
          <p>
            <strong>
              {right} of {questions.length}.
            </strong>{" "}
            {missed.length === 0
              ? "Every objective on this page, met. The portfolio tool is where you put it to work."
              : `Worth another look: ${[...new Set(missed.map((q) => q.review.label))].join(", ")}.`}
          </p>
        </div>
      )}
    </div>
  );
}

function QuizFigure({
  fig,
}: {
  fig: {
    F: ReturnType<typeof exactFrontier>;
    A: { vol: number; mu: number };
    B: { vol: number; mu: number };
    C: { vol: number; mu: number };
    D: { vol: number; mu: number };
    mus: number[];
    sigmas: number[];
  };
}) {
  const W = 520;
  const H = 280;
  const pad = { top: 16, right: 20, bottom: 40, left: 50 };
  const xTicks = niceTicks(Math.max(...fig.sigmas) * 1.08, 4);
  const yTicks = niceTicks(Math.max(...fig.mus) * 1.12, 4);
  const x = (v: number) => pad.left + (v / xTicks.at(-1)!) * (W - pad.left - pad.right);
  const y = (m: number) => H - pad.bottom - (m / yTicks.at(-1)!) * (H - pad.top - pad.bottom);
  const path = (ps: { vol: number; mu: number }[]) => linePath(ps, (p) => x(p.vol), (p) => y(p.mu));
  const marks: [string, { vol: number; mu: number }, number, number][] = [
    ["A", fig.A, -12, -8],
    ["B", fig.B, 12, 4],
    ["C", fig.C, 12, 14],
    ["D", fig.D, -14, 4],
  ];
  return (
    <figure className="ls-quiz-fig">
      <svg viewBox={`0 0 ${W} ${H}`} className="fx-svg" role="img" aria-label="A frontier for stocks, Treasuries and gold, with four portfolios labeled A to D.">
        {yTicks.map((t) => (
          <g key={t}>
            <line x1={pad.left} x2={W - pad.right} y1={y(t)} y2={y(t)} stroke="var(--color-border)" />
            <text x={pad.left - 6} y={y(t) + 4} textAnchor="end" style={axisText}>
              {Math.round(t * 100)}%
            </text>
          </g>
        ))}
        {xTicks.map((t) => (
          <text key={t} x={x(t)} y={H - pad.bottom + 16} textAnchor="middle" style={axisText}>
            {Math.round(t * 100)}%
          </text>
        ))}
        <text x={(pad.left + W - pad.right) / 2} y={H - 6} textAnchor="middle" style={captionText}>
          Risk →
        </text>
        <text x={-(pad.top + H - pad.bottom) / 2} y={14} transform="rotate(-90)" textAnchor="middle" style={captionText}>
          Expected return →
        </text>
        <path d={path(fig.F.inefficient)} fill="none" stroke="var(--color-warn)" strokeWidth={2} strokeDasharray="5 4" />
        <path d={path(fig.F.efficient)} fill="none" stroke="var(--color-accent)" strokeWidth={3} />
        {marks.map(([l, p, dx, dy]) => (
          <g key={l}>
            <circle cx={x(p.vol)} cy={y(p.mu)} r={6} fill="var(--color-text)" stroke="var(--color-surface)" strokeWidth={2} />
            <text x={x(p.vol) + dx} y={y(p.mu) + dy} textAnchor={dx < 0 ? "end" : "start"} style={{ ...captionText, fontSize: 14, fill: "var(--color-text)" }}>
              {l}
            </text>
          </g>
        ))}
      </svg>
      <figcaption>Stocks, Treasuries and gold, from the same real statistics as the lab above.</figcaption>
    </figure>
  );
}
