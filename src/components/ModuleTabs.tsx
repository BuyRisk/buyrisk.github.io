import { lazy, Suspense, useEffect, useMemo, useRef, useState, type ComponentType, type ReactNode } from "react";

export interface ModuleTab {
  id: string;
  label: string;
  /** Eagerly bundled tab — use for the default (first) tab so it can server-
   *  render and paint immediately. */
  render?: () => ReactNode;
  /** Code-split tab: `() => import("./SomeLab")`. Only fetched when first
   *  opened, which keeps a module page's initial bundle to its default tab.
   *  Safe because non-default tabs can only activate client-side. */
  load?: () => Promise<{ default: ComponentType }>;
  /** A sentence or two above the tab's content, framing why it comes here.
   *  Used by step-by-step modules, where each step answers the last. */
  intro?: ReactNode;
}

/**
 * The top-level switcher for a consolidated tool module. Renders a labeled
 * segmented control and mounts only the active sub-tool (inactive tools don't
 * run animations or hold state in the background). One shared primitive keeps
 * every module's tab behavior and markup identical.
 *
 * Deep links: `#tab-id` selects that tab on load or on any later hash change
 * (so in-page links work), and switching tabs updates
 * the hash — this is what lets a retired standalone page redirect into its
 * new home tab (see the redirects map in astro.config.mjs).
 *
 * `steps` turns the switcher into an ordered sequence: tabs are numbered, and
 * each ends with a "Next" button to the following one. Use it when the tabs
 * are a storyline rather than a menu, as in the diversification lesson.
 */
export default function ModuleTabs({
  label,
  tabs,
  steps = false,
}: {
  label?: string;
  tabs: ModuleTab[];
  steps?: boolean;
}) {
  const [active, setActive] = useState(tabs[0].id);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const follow = () => {
      const h = window.location.hash.slice(1);
      if (h && tabs.some((t) => t.id === h)) {
        setActive(h);
        // A tab id is not an element id, so the browser cannot scroll to it.
        // Do it here, so a deep link lands on the module even when the module
        // sits below other content (as on the diversification lesson page).
        requestAnimationFrame(() => rootRef.current?.scrollIntoView({ block: "start" }));
      }
    };
    follow();
    // In-page links (`<a href="#correlation">`) change only the hash, which
    // never remounts the island; listen so they open their tab too.
    window.addEventListener("hashchange", follow);
    return () => window.removeEventListener("hashchange", follow);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const select = (id: string) => {
    setActive(id);
    if (typeof history !== "undefined") history.replaceState(null, "", `#${id}`);
  };

  // One lazy wrapper per code-split tab, created once (module tab arrays are
  // static literals, so the empty dependency list is safe).
  const lazies = useMemo(() => {
    const m = new Map<string, ComponentType>();
    for (const t of tabs) if (t.load) m.set(t.id, lazy(t.load));
    return m;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const current = tabs.find((t) => t.id === active) ?? tabs[0];
  const LazyTab = lazies.get(current.id);
  const index = tabs.indexOf(current);
  const next = steps ? tabs[index + 1] : undefined;
  const goNext = () => {
    if (!next) return;
    select(next.id);
    requestAnimationFrame(() => rootRef.current?.scrollIntoView({ block: "start", behavior: "smooth" }));
  };

  return (
    <div ref={rootRef} className={`module-tabs-root${steps ? " module-tabs-root--steps" : ""}`}>
      <div className="module-tabs">
        {label && <span className="wl-field-label">{label}</span>}
        <div className="wl-simmode wl-simmode--wrap" role="tablist" aria-label={label ?? "View"}>
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active === t.id}
              className={active === t.id ? "active" : ""}
              onClick={() => select(t.id)}
            >
              {steps && <span className="module-step-num">{tabs.indexOf(t) + 1}</span>}
              {t.label}
            </button>
          ))}
        </div>
      </div>
      {current.intro && <p className="module-step-intro">{current.intro}</p>}
      {current.render ? (
        current.render()
      ) : LazyTab ? (
        <Suspense fallback={<p className="wl-note">Loading…</p>}>
          <LazyTab />
        </Suspense>
      ) : null}
      {next && (
        <div className="module-step-next">
          <button type="button" className="wl-btn" onClick={goNext}>
            Next: {next.label}&nbsp;→
          </button>
        </div>
      )}
    </div>
  );
}
