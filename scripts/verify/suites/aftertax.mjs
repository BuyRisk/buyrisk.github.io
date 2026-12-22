/**
 * The taxable-account models: the tax-drag lab, the Roth lab's taxable
 * comparison and the asset-location lab. Three tools model the same thing —
 * a fund that pays dividends, distributes some gains through turnover, and
 * defers the rest to a final sale — so as well as the hand-worked cases, the
 * two full implementations are checked against each other.
 *
 * Also the employer match, where the future-value factor must survive a 0%
 * return (the slider's own minimum).
 */
import { suite } from "../harness.mjs";
import { load } from "../load.mjs";

suite("after-tax", async (t) => {
  const Loc = await load("src/components/AssetLocationLab.tsx");
  const Roth = await load("src/components/RothLab.tsx");
  const Drag = await load("src/components/TaxDragLab.tsx");

  // -------------------------------------------------------------------------
  t.group("taxable bond: interest taxed every year");

  // $10,000 at 4% with a 30% ordinary rate keeps 2.8% a year.
  const byLoop = (() => {
    let v = 10_000;
    for (let y = 0; y < 10; y++) v += v * 0.04 * (1 - 0.3);
    return v;
  })();
  t.rel("ten years of taxed interest (year-by-year)", Loc.taxableBond(10_000, 0.04, 0.3, 10), byLoop, 1e-12);
  t.rel("…which is the closed form", Loc.taxableBond(10_000, 0.04, 0.3, 10), 10_000 * 1.028 ** 10, 1e-12);
  t.rel("a zero tax rate is plain compounding", Loc.taxableBond(10_000, 0.04, 0, 10), 10_000 * 1.04 ** 10, 1e-12);
  t.ok("a higher tax rate always ends lower", Loc.taxableBond(10_000, 0.04, 0.4, 10) < Loc.taxableBond(10_000, 0.04, 0.3, 10));

  // -------------------------------------------------------------------------
  t.group("taxable stock: dividends taxed, appreciation deferred");

  // One year on $10,000 at 8% total, of which 2% is the dividend, at 15%:
  //   dividend 200 (tax 30), price gain 600 → value 10,770
  //   basis 10,000 + 170 = 10,170; sale tax 0.15 × 600 = 90 → 10,680
  t.near("one year, hand-worked", Loc.taxableStock(10_000, 0.08, 0.02, 0.15, 1), 10_680, 1e-9);
  t.rel(
    "with no taxes it is plain compounding",
    Loc.taxableStock(10_000, 0.08, 0.02, 0, 10),
    10_000 * 1.08 ** 10,
    1e-12
  );
  t.ok(
    "a pure-growth fund beats a dividend payer after tax",
    Loc.taxableStock(10_000, 0.08, 0, 0.15, 20) > Loc.taxableStock(10_000, 0.08, 0.04, 0.15, 20)
  );
  t.ok(
    "the stock's deferral beats the bond's annual taxation at the same rate",
    Loc.taxableStock(10_000, 0.05, 0, 0.3, 20) > Loc.taxableBond(10_000, 0.05, 0.3, 20)
  );

  // -------------------------------------------------------------------------
  t.group("the fund model, in both labs");

  const fund = { turnover: 0.6, divYield: 0.015, stFrac: 0.3 };
  const dragFund = { turnover: fund.turnover, stFrac: fund.stFrac };

  // Same inputs through both implementations.
  for (const [P, r, n] of [
    [10_000, 0.07, 30],
    [250_000, 0.05, 10],
    [1_000, 0.09, 1],
  ]) {
    const viaRoth = Roth.taxableEnding(P, r, n, fund, 0.15, 0.24);
    const viaDrag = Drag.simulate(P, r, fund.divYield, dragFund, 0.15, 0.24, n).afterTax;
    t.rel(`the Roth lab and the tax-drag lab agree ($${P}, ${n}y)`, viaRoth, viaDrag, 1e-9);
  }

  // With no dividends and no turnover it is pure deferral: grow, then pay LTCG
  // on the whole gain at the end.
  const pure = { turnover: 0, divYield: 0, stFrac: 0 };
  const grown = 10_000 * 1.07 ** 25;
  t.rel(
    "no dividends, no turnover: tax the gain once at the end",
    Roth.taxableEnding(10_000, 0.07, 25, pure, 0.15, 0.24),
    grown - (grown - 10_000) * 0.15,
    1e-9
  );
  t.rel("…and with a zero rate, nothing is lost at all", Roth.taxableEnding(10_000, 0.07, 25, pure, 0, 0), grown, 1e-9);

  // Turnover and short-term share both cost money; nothing should ever beat
  // the tax-free shelter.
  const shelter = 10_000 * 1.07 ** 30;
  const index = Roth.taxableEnding(10_000, 0.07, 30, { turnover: 0.04, divYield: 0.018, stFrac: 0.05 }, 0.15, 0.24);
  const active = Roth.taxableEnding(10_000, 0.07, 30, { turnover: 0.6, divYield: 0.015, stFrac: 0.3 }, 0.15, 0.24);
  const churner = Roth.taxableEnding(10_000, 0.07, 30, { turnover: 1.2, divYield: 0.012, stFrac: 0.55 }, 0.15, 0.24);
  t.ok("the index fund drags least", index > active && active > churner);
  t.ok("every taxable account trails the tax-free shelter", index < shelter);
  t.ok(
    "the index fund's 30-year drag is a few percent, not a few tenths",
    1 - index / shelter > 0.02 && 1 - index / shelter < 0.25,
    `${((1 - index / shelter) * 100).toFixed(1)}%`
  );

  // The basis cannot exceed the account value, or the sale would refund tax.
  t.ok(
    "a losing fund never produces a negative tax bill",
    Roth.taxableEnding(10_000, -0.05, 20, fund, 0.15, 0.24) > 0 &&
      Roth.taxableEnding(10_000, -0.05, 20, fund, 0.15, 0.24) < 10_000
  );

  const detail = Drag.simulate(100_000, 0.07, 0.015, dragFund, 0.15, 0.24, 20);
  t.eq("the sheltered series has one point per year plus the start", detail.shelt.length, 21);
  t.rel("the shelter is just compounding", detail.endShelt, 100_000 * 1.07 ** 20, 1e-9);
  t.ok("taxes paid are split into dividends and distributions", detail.taxDiv > 0 && detail.taxDist > 0);
  t.ok("the final sale tax is non-negative", detail.saleTax >= 0);
  t.ok(
    "the liquidation series ends at the after-tax value",
    Math.abs(detail.taxLiq[20] - detail.afterTax) < 1e-6
  );
  t.finite("no NaN anywhere in the drag series", detail);

  // -------------------------------------------------------------------------
  t.group("the employer match");

  // $90,000 salary, 6% contribution, 50% match to 6%: you put in $5,400, they
  // add $2,700 — an instant 50% on your own money.
  const m = Roth.employerMatch(90_000, 6, 50, 6, 5, 30);
  t.near("your contribution", m.yourContrib, 5_400, 1e-9);
  t.near("the employer's addition", m.employerAdds, 2_700, 1e-9);
  t.near("the instant return on your money", m.instantReturn, 0.5, 1e-12);
  t.eq("nothing is left behind at the full match", m.leavingBehind, 0);
  t.near(
    "30 years of $2,700 at 5% is the annuity factor",
    m.matchFV,
    2_700 * ((1.05 ** 30 - 1) / 0.05),
    1e-9
  );

  const half = Roth.employerMatch(90_000, 3, 50, 6, 5, 30);
  t.near("contributing half the match limit leaves half on the table", half.leavingBehind, 1_350, 1e-9);
  t.near("…and the employer only matches what you put in", half.employerAdds, 1_350, 1e-9);
  const over = Roth.employerMatch(90_000, 10, 50, 6, 5, 30);
  t.near("contributing past the limit does not raise the match", over.employerAdds, 2_700, 1e-9);
  t.eq("…and leaves nothing behind", over.leavingBehind, 0);

  // The return slider's own minimum is 0%, where the annuity factor is n.
  // Before 2026-12-22 this divided by a guard value of 1 and reported $0.
  const flat = Roth.employerMatch(90_000, 6, 50, 6, 0, 30);
  t.near("at a 0% return the match is still 30 years of contributions", flat.matchFV, 2_700 * 30, 1e-9);
  t.ok("…which is not zero", flat.matchFV > 0, `$${flat.matchFV.toFixed(0)}`);
  const aroundZero = [-0.5, -0.1, 0, 0.1, 0.5, 1];
  t.every(
    "the match value rises smoothly through zero",
    aroundZero,
    (r, i) => {
      const v = Roth.employerMatch(90_000, 6, 50, 6, r, 30).matchFV;
      if (i === 0) return Number.isFinite(v) && v > 0;
      const prev = Roth.employerMatch(90_000, 6, 50, 6, aroundZero[i - 1], 30).matchFV;
      return Number.isFinite(v) && v > prev;
    }
  );
  t.eq("a zero salary gives a zero match, not NaN", Roth.employerMatch(0, 6, 50, 6, 5, 30).instantReturn, 0);
  t.finite("no NaN in the match at any slider end", [
    Roth.employerMatch(0, 0, 0, 0, 0, 0),
    Roth.employerMatch(1e6, 100, 100, 100, 8, 45),
  ]);
});
