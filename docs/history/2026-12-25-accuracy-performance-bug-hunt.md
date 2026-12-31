---
type: History Entry
title: "2026-12-25 — Accuracy and performance bug hunt"
description: "Fixes to figures that contradicted the projection engine (income target, lifetime totals, scenario duration and ranking, Today's Value on What If and two charts), range checks on imported plans, and a faster Monte Carlo with bit-identical results."
date: 2026-12-25
tags: [bug-fix, calculations, performance, monte-carlo, display-basis]
---

# 2026-12-25 — Accuracy and performance bug hunt

The projection engine itself was sound. Nearly every defect was in code around it that worked
something out a second way, or showed an amount in the wrong year's rands.

## Wrong figures

| Where | Was | Now |
| --- | --- | --- |
| Income Through Retirement chart | Target ignored the spending phases, so a fully funded plan showed a 20% gap from year 16 | Target uses `incomeGoalForDrawdownYear`, as the engine does |
| Risk verdict | Compared depletion with a fixed age of 90, so a plan to 100 that ran out at 93 was not flagged | Any depletion the engine reports is flagged |
| Lifetime tax and medical totals (Projections, print, Insights) | In Today's Value, the nominal total was deflated only to the retirement date | Each year is deflated by its own distance (`sumLifetime`) |
| What If, Cost of Delay, Sensitivity | Always future rands, unlabelled, beside figures that did convert | Follow the display mode and say which; each nest egg is deflated from its own retirement date |
| Medical cost "at age 75 / 85" | Showed another age's cost when the plan had no such year | Row is left out |
| Scenario "Lasts" | A year's income taken on day one, plain annual growth, compounding method ignored | Uses `runDrawdownYear`; agrees with the projection's depletion age |
| Scenario success and recommendation | Independent random draws; about ±1.5 points of noise could change the recommendation on an unchanged plan | One seed shared by all three, so they face the same markets |
| Optimal contribution | Search stopped within R100, then rounded up: up to R100 too high | Solved directly; R100 less provably misses. 0% withdrawal is no longer "on track" |
| Average escalation | Plain average, so a preservation fund at 0% halved an RA's 6% | Weighted by contribution |
| Lump-sum preview | Percentage of the whole portfolio | Percentage of pension, RA and preservation money |
| "Explain my plan" prompt | Target in today's rands next to income in future rands, unlabelled | Bases labelled; today's-money equivalents given |

Copy corrected against the code: medical credits (R376/R254, read from the tax config), TFSA
limit (R46,000), withdrawal order (TFSA last), the monthly formula, the drawdown steps.

## Unchecked plan values

`sanitizePlan` checked amounts and market rates but not ages, withdrawal settings or account
rates. A backup with `lifeExpectancy: 1e9` looped once per year and froze the tab, and the plan
had already been saved, so reloading froze again. A fractional age gave R0 income. These are now
repaired to the form's ranges (`lib/utils/plan-ranges.ts`), and the goal's inflation rate, which
the engine uses, wins if a file holds two. Persist version is now 5 so already-saved plans are
repaired when they load. Valid plans are unchanged.

## Performance

Every Monte Carlo run recomputed the same contribution schedule (a `Math.pow` per account per
month), TFSA admission, cost bases and tax scales. They are now worked out once per simulation
(`buildRunPlan`), and percentiles sort typed arrays.

| 1,000 runs, 55 years, median of 7 | Before | After |
| --- | --- | --- |
| 1 account | 79.7 ms | 47.4 ms |
| 5 accounts | 235.3 ms | 90.4 ms |
| Three-scenario comparison (one sample) | 246 ms | 142 ms |

## Verification

- An MD5 of the full seeded simulation output is the same before and after, for one and five
  accounts (including two TFSAs sharing the limits, a lump sum and guardrails). Golden files
  are unchanged.
- The new regression tests were run against the previous code and fail there.

## Not changed

- Contributions restart at today's amount after a "cost of delay" wait; escalating them during
  the wait would lower the cost shown. A modelling choice.
- `legacyAmount` feeds no calculation.
- The zero-balance weighting rule, still pending from 2026-11-14.
- Production build in a browser: a saved plan with `lifeExpectancy: 1e9` loads (capped at 120),
  the changed pages convert between Today's Value and future rands, no console errors, and no
  Debug reconciliation check mismatches.
