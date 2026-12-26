import { useId, type ReactNode } from "react";
import { lookupTerm, type TermKey } from "../data/glossary";

/**
 * A term that explains itself: hover, keyboard focus, or a tap shows its
 * glossary definition in a bubble. The React twin of Term.astro, for text
 * inside interactive islands; both render the same markup and share the
 * `.term*` styles in global.css and the positioning script in BaseLayout.
 *
 *   <Term k="Correlation">ρ</Term>       symbol on the page, definition on hover
 *   <Term k="Efficient frontier" />      the term's own name as the visible text
 *
 * `k` is typed against the glossary, so a key that does not exist fails the
 * build rather than rendering an empty bubble.
 *
 * Convention: underline a term at its first use in each section or panel, not
 * every repetition. A page of dotted lines teaches nothing.
 */
export default function Term({ k, children }: { k: TermKey; children?: ReactNode }) {
  const t = lookupTerm(k);
  const id = useId();
  return (
    <span className="term" tabIndex={0} aria-describedby={id}>
      {children ?? t.term}
      <span className="term-bubble" role="tooltip" id={id}>
        <strong className="term-bubble-head">
          {t.symbol && <span className="term-sym">{t.symbol}</span>}
          {t.symbol && " "}
          {t.term}
        </strong>
        {t.def}
      </span>
    </span>
  );
}
