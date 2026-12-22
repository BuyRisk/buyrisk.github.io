/**
 * The assertion harness behind `npm run verify`.
 *
 * Deliberately tiny and dependency-free: a check is a name, a got, a want and a
 * tolerance, and every check prints a line that a human can read without
 * knowing the framework. There is no mocking, no fixtures and no test runner —
 * a suite is a function that is handed a `t` and makes assertions with it.
 *
 * The rule that makes the suite worth having: **a check must know the answer
 * independently of the code it checks.** A hand-worked number, a closed form
 * written out separately, an identity that must hold, or a published figure
 * from the source. A check that re-runs the implementation and compares it to
 * itself proves only that the computer is deterministic.
 */

const registry = [];

/** Register a suite. `fn` is `(t) => void | Promise<void>`. */
export function suite(name, fn) {
  registry.push({ name, fn });
}

export function suites() {
  return registry;
}

const fmt = (x) => {
  if (typeof x === "number") {
    if (!Number.isFinite(x)) return String(x);
    if (x !== 0 && (Math.abs(x) < 1e-4 || Math.abs(x) >= 1e7)) return x.toExponential(4);
    return String(Math.round(x * 1e6) / 1e6);
  }
  if (Array.isArray(x)) return `[${x.slice(0, 6).map(fmt).join(", ")}${x.length > 6 ? ", …" : ""}]`;
  return JSON.stringify(x);
};

class Checker {
  constructor(suiteName, opts) {
    this.suiteName = suiteName;
    this.opts = opts;
    this.results = [];
    this.section = null;
  }

  /** A heading inside a suite; purely for readable output. */
  group(label) {
    this.section = label;
  }

  #record(ok, name, detail) {
    this.results.push({ ok, name, detail, section: this.section });
    if (!ok || this.opts.verbose) {
      const tag = ok ? "  pass" : "  FAIL";
      console.log(`${tag}  ${name}${detail ? `  — ${detail}` : ""}`);
    }
    return ok;
  }

  /** Exact equality (`Object.is`), for integers, strings and booleans. */
  eq(name, got, want) {
    return this.#record(Object.is(got, want), name, `got ${fmt(got)}, want ${fmt(want)}`);
  }

  /** Absolute tolerance. */
  near(name, got, want, tol) {
    const ok = Number.isFinite(got) && Math.abs(got - want) <= tol;
    return this.#record(ok, name, `got ${fmt(got)}, want ${fmt(want)} ±${fmt(tol)}`);
  }

  /** Relative tolerance, as a fraction (0.01 = within 1%). */
  rel(name, got, want, relTol) {
    const ok = Number.isFinite(got) && Math.abs(got - want) <= Math.abs(want) * relTol + 1e-12;
    return this.#record(ok, name, `got ${fmt(got)}, want ${fmt(want)} ±${(relTol * 100).toFixed(2)}%`);
  }

  /** Inclusive range. */
  range(name, got, lo, hi) {
    const ok = Number.isFinite(got) && got >= lo && got <= hi;
    return this.#record(ok, name, `got ${fmt(got)}, want ${fmt(lo)}..${fmt(hi)}`);
  }

  /** A plain condition. */
  ok(name, cond, detail = "") {
    return this.#record(Boolean(cond), name, detail);
  }

  /** Every element satisfies `pred`; reports the first that does not. */
  every(name, arr, pred, describe = fmt) {
    const i = arr.findIndex((v, idx) => !pred(v, idx));
    return this.#record(i === -1, name, i === -1 ? `${arr.length} values` : `index ${i}: ${describe(arr[i])}`);
  }

  /** The call must throw. */
  throws(name, fn) {
    let threw = false;
    try {
      fn();
    } catch {
      threw = true;
    }
    return this.#record(threw, name, threw ? "threw" : "did not throw");
  }

  /** Deep scan: every number reachable from `value` is finite. */
  finite(name, value) {
    const bad = [];
    const walk = (v, path) => {
      if (bad.length > 3) return;
      if (typeof v === "number") {
        if (!Number.isFinite(v)) bad.push(`${path} = ${v}`);
      } else if (Array.isArray(v)) {
        v.forEach((x, i) => walk(x, `${path}[${i}]`));
      } else if (v && typeof v === "object") {
        for (const [k, x] of Object.entries(v)) walk(x, `${path}.${k}`);
      }
    };
    walk(value, "");
    return this.#record(bad.length === 0, name, bad.length ? bad.join("; ") : "no NaN or Infinity");
  }
}

/** Results in run order, bucketed under the `group()` heading in force. */
function groupResults(results) {
  const out = [];
  for (const r of results) {
    const label = r.section ?? "";
    if (out.length === 0 || out.at(-1).label !== label) out.push({ label, checks: [] });
    out.at(-1).checks.push({ ok: r.ok, name: r.name, detail: r.detail });
  }
  return out;
}

/** Run every registered suite (or those named in `only`). */
export async function run({ only = null, verbose = false, json = null } = {}) {
  const started = Date.now();
  const chosen = only ? registry.filter((s) => only.includes(s.name)) : registry;
  if (only && chosen.length === 0) {
    console.error(`No suite matched ${only.join(", ")}. Known: ${registry.map((s) => s.name).join(", ")}`);
    return { failed: 1, total: 0, suites: [] };
  }

  const report = [];
  let total = 0;
  let failed = 0;

  for (const s of chosen) {
    const t = new Checker(s.name, { verbose });
    const t0 = Date.now();
    let error = null;
    try {
      await s.fn(t);
    } catch (e) {
      error = e;
      t.ok(`suite threw: ${e && e.message}`, false, String((e && e.stack) || e).split("\n").slice(0, 3).join(" | "));
    }
    const bad = t.results.filter((r) => !r.ok);
    total += t.results.length;
    failed += bad.length;
    report.push({
      name: s.name,
      checks: t.results.length,
      failed: bad.length,
      ms: Date.now() - t0,
      // Grouped, in order, with every check's name and detail. The public
      // /verified page is built from this, so the list it shows is the list
      // that actually ran — it cannot drift from the suite or overstate it.
      sections: groupResults(t.results),
      failures: bad.map((r) => ({ name: r.name, detail: r.detail })),
    });
    const mark = bad.length === 0 ? "ok  " : "FAIL";
    console.log(
      `${mark} ${s.name.padEnd(18)} ${String(t.results.length - bad.length).padStart(4)}/${String(t.results.length).padEnd(4)} checks  ${String(Date.now() - t0).padStart(5)} ms${error ? "  (suite aborted early)" : ""}`
    );
  }

  const ms = Date.now() - started;
  console.log("-".repeat(64));
  console.log(
    failed === 0
      ? `PASS  ${total} checks against hand-worked answers, ${chosen.length} suites, ${ms} ms`
      : `FAIL  ${failed} of ${total} checks failed`
  );
  if (failed > 0) {
    for (const r of report) {
      for (const f of r.failures) console.log(`      ${r.name}: ${f.name}  — ${f.detail}`);
    }
  }

  if (json) {
    const { writeFileSync } = await import("node:fs");
    writeFileSync(
      json,
      JSON.stringify({ generated: new Date().toISOString(), total, failed, ms, suites: report }, null, 2)
    );
    console.log(`      wrote ${json}`);
  }

  return { failed, total, suites: report };
}
