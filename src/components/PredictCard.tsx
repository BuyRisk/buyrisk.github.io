import { useState, type ReactNode } from "react";

/**
 * Predict, observe, explain: the formative check the lesson pages are built
 * around. The reader commits to an answer BEFORE the chart shows it, then the
 * chart moves to the scenario (via `onReveal`) and the explanation appears.
 * Committing first is the point: a prediction that turns out wrong is what
 * makes the explanation stick, and it tells the reader what they had not yet
 * understood. Same rule as the Bias Arcade: no answer before the guess.
 *
 * Stateless about the lab it drives; the parent owns the animation.
 */
export interface PredictOption {
  label: string;
  correct: boolean;
}

export default function PredictCard({
  step,
  question,
  options,
  explain,
  onReveal,
  objective,
}: {
  step: string;
  question: ReactNode;
  options: PredictOption[];
  /** Shown after any pick: why the right answer is right. */
  explain: ReactNode;
  /** Drive the chart to the scenario. Called on the pick and on "Show me again". */
  onReveal: () => void;
  /** Which learning objective this checks, for the reader and for the design doc. */
  objective?: string;
}) {
  const [picked, setPicked] = useState<number | null>(null);
  const answered = picked !== null;
  const right = answered && options[picked].correct;

  return (
    <div className={`ls-predict${answered ? " ls-predict--done" : ""}`}>
      <p className="ls-predict-step">
        Predict {step}
        {objective && <span className="ls-predict-obj">{objective}</span>}
      </p>
      <p className="ls-predict-q">{question}</p>
      <div className="ls-predict-options" role="group" aria-label="Your prediction">
        {options.map((o, i) => (
          <button
            key={o.label}
            type="button"
            className={
              "ls-predict-opt" +
              (answered && i === picked ? (o.correct ? " is-right" : " is-wrong") : "") +
              (answered && i !== picked && o.correct ? " is-answer" : "")
            }
            aria-pressed={picked === i}
            disabled={answered}
            onClick={() => {
              setPicked(i);
              onReveal();
            }}
          >
            {o.label}
          </button>
        ))}
      </div>
      {answered && (
        <div className="ls-predict-reveal" aria-live="polite">
          <p className="ls-predict-verdict">{right ? "Right." : "Not quite."}</p>
          <div className="ls-predict-explain">{explain}</div>
          <div className="ls-predict-actions">
            <button type="button" className="wl-btn" onClick={onReveal}>
              Show me again
            </button>
            <button type="button" className="ls-predict-retry" onClick={() => setPicked(null)}>
              Reset this question
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
