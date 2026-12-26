---
type: History Entry
title: "2026-12-26 — Cost of delay escalates while waiting; legacy goal removed"
description: "Contributions now keep escalating during a cost-of-delay wait, so the cost equals the final value of the contributions missed; the legacy goal, which no calculation used, is removed from the app and stripped from stored plans and backups."
date: 2026-12-26
tags: [calculations, product-decision, cleanup]
---

# 2026-12-26 — Cost of delay escalates while waiting; legacy goal removed

Both were open questions from the [2026-12-25 bug hunt](2026-12-25-accuracy-performance-bug-hunt.md);
the product owner decided them.

## Cost of delay

Someone who waited five years used to start at TODAY'S contribution. Every later contribution was
then smaller too, which overstated the cost. They now start at the amount they would have escalated
to by then, so the cost is exactly the final value of the contributions missed.

R500k saved, R10,000/month escalating 6%, 9% net, 30 years, nominal compounding (future rands):

| Wait | Before | Now |
| --- | --- | --- |
| 1 year | R3.56m (8.6%) | R1.73m (4.2%) |
| 2 years | R6.79m (16.4%) | R3.41m (8.2%) |
| 5 years | R14.70m (35.4%) | R8.13m (19.6%) |

## Legacy goal

The Plan field said it was "added to your target nest egg". It never was: nothing but the print
and Debug pages read it. Removed from the form, types, defaults, print and Debug pages.
`sanitizePlan` drops it from older saved plans and backups, which still load. No persist version
bump: version 5 has not been released, so every released plan still migrates.

## Verification

- A new test sums the missed contributions month by month, without the engine, and matches under
  both compounding methods. It fails on the previous code.
- Removing the legacy goal changed no golden file.
