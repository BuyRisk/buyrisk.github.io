/**
 * Debt: the single-balance amortizer (DebtLab, "the cost of debt") and the
 * multi-debt avalanche/snowball simulator (DebtPayoffLab). The two tools are
 * cross-linked on the site, so they are also checked against each other.
 *
 * Independent answers: the closed-form number of payments
 * n = −ln(1 − rB/PMT) / ln(1+r), a hand-worked three-month schedule, and the
 * invariants a payoff plan cannot violate — every debt reaches zero, interest
 * is never negative, more money never costs more, and avalanche (highest rate
 * first) never pays more interest than snowball.
 */
import { suite } from "../harness.mjs";
import { load } from "../load.mjs";

/** Months to clear `balance` at a fixed `pmt`, monthly rate `r` (closed form). */
const payoffMonths = (balance, pmt, r) =>
  r === 0 ? balance / pmt : -Math.log(1 - (r * balance) / pmt) / Math.log(1 + r);

suite("debt", async (t) => {
  const D = await load("src/components/DebtLab.tsx");
  const Payoff = await load("src/components/DebtPayoffLab.tsx");
  const fixed = (pmt) => () => pmt;

  // -------------------------------------------------------------------------
  t.group("single-balance amortization");

  const plan = D.amortize(10_000, 18, fixed(300));
  t.eq(
    "$10,000 at 18% paying $300 takes 47 months (closed form says 46.6)",
    plan.months,
    Math.ceil(payoffMonths(10_000, 300, 0.015))
  );
  t.ok("…and it does pay off", plan.neverPaysOff === false);
  t.rel("total paid is principal plus interest", plan.totalPaid, 10_000 + plan.totalInterest, 1e-12);
  t.ok(
    "the interest bill is most of a year's payments",
    plan.totalInterest > 3_000 && plan.totalInterest < 4_500,
    `$${plan.totalInterest.toFixed(0)}`
  );
  t.every(
    "the balance only ever falls",
    plan.path.slice(1),
    (p, i) => p.balance <= plan.path[i].balance + 1e-9
  );
  t.eq("the schedule starts at the full balance", plan.path[0].balance, 10_000);
  t.near("…and ends at zero", plan.path[plan.path.length - 1].balance, 0, 0.005);

  for (const [bal, apr, pmt] of [
    [5_000, 24, 200],
    [25_000, 6.5, 500],
    [1_200, 29.99, 60],
  ]) {
    const got = D.amortize(bal, apr, fixed(pmt)).months;
    t.eq(
      `closed form agrees: $${bal} at ${apr}% paying $${pmt}`,
      got,
      Math.ceil(payoffMonths(bal, pmt, apr / 100 / 12))
    );
  }

  t.eq("a 0% loan is balance ÷ payment", D.amortize(2_400, 0, fixed(100)).months, 24);

  // A payment that does not cover the interest never clears the debt, and the
  // tool must say so rather than running to its cap.
  const never = D.amortize(10_000, 24, fixed(150)); // interest alone is $200/mo
  t.ok("a payment below the interest never pays off", never.neverPaysOff === true);
  t.eq("…and reports infinite months", never.months, Infinity);
  t.eq("…and infinite interest", never.totalInterest, Infinity);

  // Interest plus 1% of principal, floored at $25: the real credit-card minimum.
  const min = D.amortize(6_000, 22, D.minPaymentFn);
  t.ok("the typical minimum payment does eventually clear the card", min.neverPaysOff === false);
  t.ok(
    "…but it takes many years",
    min.months > 150,
    `${min.months} months (${(min.months / 12).toFixed(1)} years)`
  );
  t.ok(
    "…and costs more in interest than paying a flat $200",
    min.totalInterest > D.amortize(6_000, 22, fixed(200)).totalInterest
  );
  t.eq("the $25 floor is what makes it terminate", D.minPaymentFn(100, 1), 25);
  t.near("above the floor it is interest plus 1%", D.minPaymentFn(6_000, 110), 110 + 60, 1e-12);

  // -------------------------------------------------------------------------
  t.group("the payoff simulator, hand-worked");

  // One $1,000 debt at 12% APR (1%/month), no minimum, $500 extra:
  //   month 1: +$10.00 interest, pay 500 → 510.00
  //   month 2: +$5.10,            pay 500 →  15.10
  //   month 3: +$0.151,           pay all →   0
  const one = [{ id: 1, name: "card", typeId: "card", balance: 1_000, apr: 12, minPayment: 0 }];
  const hand = Payoff.simulate(one, 500, "avalanche");
  t.eq("three months to clear", hand.months, 3);
  t.near("total interest is $15.25 (hand-worked)", hand.totalInterest, 10 + 5.1 + 0.1510, 1e-6);
  t.eq("the debt is marked paid in month 3", hand.paidMonth[1], 3);
  t.near("the balance history ends at zero", hand.history[hand.history.length - 1], 0, 0.5);
  t.eq("history has one entry per month plus the start", hand.history.length, 4);

  // The same single debt, run through the other lab's amortizer.
  const viaAmortize = D.amortize(1_000, 12, fixed(500));
  t.eq("the two debt tools agree on the month count", hand.months, viaAmortize.months);
  t.near("…and on the interest, to the cent", hand.totalInterest, viaAmortize.totalInterest, 0.01);

  // -------------------------------------------------------------------------
  t.group("avalanche vs snowball");

  // The orderings have to disagree for there to be anything to compare: the
  // big card carries the worst rate, the small one the mildest.
  const cards = [
    { id: 1, name: "Card A", typeId: "card", balance: 9_000, apr: 24.99, minPayment: 180 },
    { id: 2, name: "Card B", typeId: "card", balance: 800, apr: 9.9, minPayment: 25 },
    { id: 3, name: "Car", typeId: "auto", balance: 14_000, apr: 6.9, minPayment: 310 },
    { id: 4, name: "Student", typeId: "student", balance: 22_000, apr: 5.5, minPayment: 240 },
  ];
  const av = Payoff.simulate(cards, 400, "avalanche");
  const sn = Payoff.simulate(cards, 400, "snowball");

  t.ok("both strategies clear every debt", Number.isFinite(av.months) && Number.isFinite(sn.months));
  t.every("avalanche pays off every debt", cards, (d) => av.paidMonth[d.id] !== undefined);
  t.every("snowball pays off every debt", cards, (d) => sn.paidMonth[d.id] !== undefined);
  t.near("avalanche ends at zero", av.history[av.history.length - 1], 0, 0.5);
  t.near("snowball ends at zero", sn.history[sn.history.length - 1], 0, 0.5);
  t.eq("both start from the same total balance", av.history[0], 45_800);
  t.ok(
    "avalanche costs less interest, which is the whole claim",
    av.totalInterest < sn.totalInterest,
    `$${av.totalInterest.toFixed(0)} vs $${sn.totalInterest.toFixed(0)}`
  );
  t.ok(
    "snowball clears its first debt no later, which is the counter-claim",
    Math.min(...Object.values(sn.paidMonth)) <= Math.min(...Object.values(av.paidMonth))
  );

  // When the worst rate happens to sit on the smallest balance, the two rules
  // pick the same debt every time and the answer is identical. The tool has to
  // survive that honestly rather than inventing a difference.
  const aligned = [
    { id: 1, name: "Card", typeId: "card", balance: 2_000, apr: 24.99, minPayment: 50 },
    { id: 2, name: "Car", typeId: "auto", balance: 14_000, apr: 6.9, minPayment: 310 },
    { id: 3, name: "Student", typeId: "student", balance: 22_000, apr: 5.5, minPayment: 240 },
  ];
  const avTie = Payoff.simulate(aligned, 400, "avalanche");
  const snTie = Payoff.simulate(aligned, 400, "snowball");
  t.eq("when the orderings agree, so do the results (months)", avTie.months, snTie.months);
  t.near("…and the interest, exactly", avTie.totalInterest, snTie.totalInterest, 1e-9);

  // The ordering claim must hold generally, not just for the demo numbers.
  const rng = (() => {
    let a = 20261222;
    return () => {
      a = (a * 1664525 + 1013904223) >>> 0;
      return a / 4294967296;
    };
  })();
  let worseInterest = 0;
  let worseMonths = 0;
  let cases = 0;
  for (let k = 0; k < 120; k++) {
    const n = 2 + Math.floor(rng() * 4);
    const debts = Array.from({ length: n }, (_, i) => {
      const balance = Math.round(500 + rng() * 25_000);
      const apr = Math.round((3 + rng() * 27) * 100) / 100;
      return {
        id: i + 1,
        name: `d${i}`,
        typeId: "card",
        balance,
        // A minimum that always covers the interest, so every case terminates.
        minPayment: Math.max(25, Math.round(balance * 0.02)),
        apr,
      };
    });
    const extra = Math.round(rng() * 600);
    const a = Payoff.simulate(debts, extra, "avalanche");
    const s = Payoff.simulate(debts, extra, "snowball");
    if (!Number.isFinite(a.months) || !Number.isFinite(s.months)) continue;
    cases++;
    if (a.totalInterest > s.totalInterest + 1e-6) worseInterest++;
    if (a.months > s.months) worseMonths++;
  }
  t.ok("the random cases all terminated", cases > 100, `${cases} of 120`);
  t.eq("avalanche never pays more interest than snowball", worseInterest, 0);
  t.eq("avalanche is never slower than snowball", worseMonths, 0);

  // -------------------------------------------------------------------------
  t.group("payoff invariants");

  t.ok(
    "more extra money never costs more or takes longer",
    [0, 100, 250, 500, 1_000].every((extra, i, arr) => {
      if (i === 0) return true;
      const prev = Payoff.simulate(cards, arr[i - 1], "avalanche");
      const now = Payoff.simulate(cards, extra, "avalanche");
      return now.months <= prev.months && now.totalInterest <= prev.totalInterest + 1e-6;
    })
  );
  t.ok(
    "a higher APR on the same balance costs more interest",
    Payoff.simulate([{ ...cards[0], apr: 29 }], 100, "avalanche").totalInterest >
      Payoff.simulate([{ ...cards[0], apr: 9 }], 100, "avalanche").totalInterest
  );
  t.eq("a zero balance is already paid off", Payoff.simulate([{ ...cards[0], balance: 0 }], 0, "avalanche").months, 0);
  t.eq(
    "a minimum below the interest runs to the cap and reports never",
    Payoff.simulate([{ id: 1, name: "x", typeId: "card", balance: 20_000, apr: 25, minPayment: 100 }], 0, "avalanche")
      .months,
    Infinity
  );
  t.finite("no NaN in a payoff history", av.history);
  t.ok("interest is never negative", av.totalInterest >= 0 && sn.totalInterest >= 0);
  t.ok(
    "paying the balance in full in month one costs one month's interest",
    (() => {
      const r = Payoff.simulate([{ id: 1, name: "x", typeId: "card", balance: 1_000, apr: 12, minPayment: 0 }], 2_000, "avalanche");
      return r.months === 1 && Math.abs(r.totalInterest - 10) < 1e-9;
    })()
  );
});
