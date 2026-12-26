---
type: Phase
title: "Phase 9: Site-Wide Improvement"
description: "Phase 9: site-wide improvements found by a parallel agent audit (calculations, UI/UX, test coverage)."
---

# Phase 9: Site-Wide Improvement

_Identified 2026-06-07 via parallel agent audit (UI/UX, calculations, test coverage)._

## Status: 📋 Planned

---

## 9.1 — Calculation Correctness & Deduplication

### Critical
- [x] **Negative years guard** (2026-06-20) — `calculateProjection` now returns a safe degenerate `ProjectionResult` (via new `buildEmptyProjectionResult` helper, shared with the empty-accounts path) when `yearsToRetirement < 0 || yearsInRetirement < 0`; 3 new tests covering inverted ages and the valid zero-years edge case
- [x] **CGT rate to constants** (2026-06-20) — `0.40` moved to `SA_TAX_LIMITS.cgtInclusionRateIndividual` in `lib/constants/limits.ts`; `projection-engine.ts` imports it
- [x] **Monte Carlo duplication** (2026-06-20) — `scenario-comparison.ts`'s `runFullMonteCarloSimulation` no longer reimplements accumulation/drawdown; it now wraps the scenario's aggregate inputs into a single synthetic `Account` and calls `runMonteCarloSimulation` from `simulation-engine.ts` directly. Removed the local `generateRandomReturn` sampler (now uses the shared log-normal RNG in `random-returns.ts`)
- [x] **`calculateMonthlyReturn()` triplicated** (2026-06-20) — removed the duplicate in `projection-engine.ts` and the inline version in `simulation-engine.ts`; both now import the canonical version from `lib/calculations/utils/projection.ts`
- [x] **Lump sum commutation applied to non-pension balances** (2026-06-20) — `sa-retirement-calc-validator` audit found `projection-engine.ts` and `simulation-engine.ts` applied `lumpSumPercentage` uniformly across ALL accounts, incorrectly extending the retirement-fund lump-sum tax treatment to TFSA/discretionary money. Both engines now compute the lump sum against the pension/RA/preservation-fund balance only and apply the resulting fraction solely to `PENSION_TYPES` accounts
- [x] **Missing one-third annuitisation cap** (2026-06-20) — neither engine enforced the SA one-third commutation limit independently of the UI slider; added `SA_TAX_LIMITS.maxLumpSumCommutationPercentage` (`100/3`) to `tax-year.config.ts`/`limits.ts` and clamp `lumpSumPercentage` to it at the call site in both `projection-engine.ts` and `simulation-engine.ts` (not inside `calculateLumpSumCommutation`, which has its own test suite asserting unclamped behavior for >33% inputs as pure tax math)

### High Priority
- [x] **R40,000 CGT annual exclusion missing** (2026-06-20) — discretionary withdrawals were taxed on 40% of the full realized gain with no annual exclusion applied; added `CGT_ANNUAL_EXCLUSION_CONFIG`/`SA_TAX_LIMITS.cgtAnnualExclusion` (R40,000, s5(1) Eighth Schedule) and subtract it from the year's realized gain (summed across all discretionary accounts, since the exclusion is per-taxpayer not per-account) before applying the 40% inclusion rate, in both engines
- [x] **Monte Carlo used one blended pool for drawdown, no tax tracking** (2026-06-20) — `simulateSingleRun` previously combined all accounts into a single balance at retirement and withdrew from it with a blended return, with a code comment admitting tax was only "implicitly included." Rewrote drawdown to track each account separately (continuing its own per-account stochastic return sequence) and withdraw in the same TFSA → discretionary → pension order as the deterministic engine, computing per-year income/CGT tax (with the R40k exclusion) for reporting via a new optional `SimulationRun.lifetimeIncomeTax` / `SimulationResult.averageLifetimeIncomeTax` field. Tax is informational only in both engines — it does not deplete the portfolio further, matching existing deterministic-engine behavior
- [x] **Stale 2026/2027 SARS figures** (2026-06-20) — `tax-year.config.ts` still had the prior tax year's income tax brackets, medical aid tax credits, and CGT annual exclusion. Updated `INCOME_TAX_BRACKETS_CONFIG`, `MEDICAL_AID_CREDITS_CONFIG` (R376/R254), and `CGT_ANNUAL_EXCLUSION_CONFIG.individual` (R40,000 → R50,000) to current SARS figures; `TAX_REBATES_CONFIG`/`TAX_THRESHOLDS_CONFIG` verified internally self-consistent and left unchanged
- [x] **`monthlyNetIncomeAtRetirement` disagreed with the detailed payslip breakdown** (2026-06-20) — `projection-engine.ts` recomputed tax on the full gross withdrawal via `calculateIncomeTaxWithRebates`, ignoring medical aid credits and account-type tax segregation (TFSA/discretionary vs pension). Replaced with a direct read of the first drawdown year's already-correct `netIncome`, so the two figures now reconcile
- [x] **Monte Carlo never taxed the lump sum itself** (2026-06-20) — `simulateSingleRun` deducted the commuted lump sum from pension-type balances but had no call to `calculateLumpSumCommutation`, so `lifetimeIncomeTax` excluded lump-sum tax entirely. Added a per-run lump sum tax calculation reported via new optional `SimulationRun.lumpSumTax` / `SimulationResult.averageLumpSumTax` (separate field, mirrors the deterministic engine's `totalLumpSumTax`/`totalLifetimeIncomeTax` split); does not change the success-rate metric since that only depends on portfolio balance
- [x] **TFSA re-contribution room in drawdown** (2026-08-14) — validated against SARS Budget Tax Guide 2026/2027 and resolved as **not-applicable**: the engines make no contributions after retirement, so there is no re-contribution room to track and `tfsaContributionsToDate` is correctly read-only in drawdown. Documented the s12T rule (withdrawals restore the *lifetime* limit next tax year, not "annual room" as the original note said) in `docs/FINANCIAL_LOGIC_REFERENCE.md` §1.6. The `391-398` line ref was stale post-Phase-10.
- [x] **Medical aid credit minimum threshold** (2026-08-14) — **premise incorrect**: the s6A medical scheme fees tax credit is a flat amount per covered person with no minimum contribution level; the 3×/4× and 7.5%-of-taxable-income thresholds apply to the *additional* medical expenses credit (s6B), which this app does not model. Documented in `docs/FINANCIAL_LOGIC_REFERENCE.md` §1.7 and `retirement-tax.ts`. No validation added because none is legally required.
- [x] **Dividend withholding tax** (2026-08-14) — 20% rate confirmed current (Budget Tax Guide 2026/2027). **Decision: document as known simplification, do not model** — returns are treated as 100% capital appreciation; modelling DWT would require a dividend-yield assumption and would only affect `discretionary` accounts (retirement funds/TFSAs are DWT-exempt). Noted in `docs/FINANCIAL_LOGIC_REFERENCE.md` §3b and `tax-year.config.ts`.
- [x] **Spending phase multipliers documented** (2026-08-14) — the 100/80/70 thresholds derive from US "retirement spending smile" research (Kitces); no directly equivalent SA panel study exists. Documented the source caveat + the medical-premium rationale (SA medical inflation 9% vs CPI 5.5%) in `docs/FINANCIAL_LOGIC_REFERENCE.md` §12 and `spending-phase.ts`. Multipliers kept unchanged.

### Medium Priority
- [ ] **Hardcoded thresholds to constants** — spending phase year breakpoints, scenario comparison success thresholds (`>=70%`, `>=75%` in `scenario-comparison.ts:268,279`), binary search precision (`R100` in `optimal-contribution.ts:77`)
- [x] **NaN/Infinity guards** (2026-08-14) — non-finite inputs (direct engine calls, debug tools, malformed saved plans) used to poison every downstream division into NaN/±Infinity. Added `finiteOrZero`, `safePositiveDivide`, and `sanitizeAccounts` to `lib/calculations/utils/invariant-guards.ts`; applied at the entry points of `calculateProjection`, `runAccumulationPhase`, `runDrawdownPhase`, `runMonteCarloSimulation`, and `calculateOptimalContribution`, plus the `gainFraction` divisions. Non-finite ages now route through the degenerate empty result (same as inverted ages) instead of silently projecting from age 0; non-finite balances/returns degrade to 0; a 0% (or non-finite) withdrawal rate no longer yields `targetNestEgg: Infinity`. 20 new tests (17 helper + 3 in `nan-infinity-guards.test.ts`). Coverage gap closed: branches 84.61% → 85.1%.
- [x] **Supabase error context** (2026-08-14) — audited against current code: already resolved. `accounts.ts`/`expenses.ts`/`scenarios.ts` all `throw error` on failure (the "returns empty array" premise was stale — it has thrown since Phase 4); `fetchScenario` returns `null` only for `PGRST116` (no rows); no-data returns `[]`/`null` while errors throw, and stores log via `console.error`. No code change needed; existing tests already cover error paths.

---

## 9.2 — Test Coverage

### Critical
- [x] **`calculator-store.ts` — 27 comprehensive tests** (2026-06-16) — `setSessionId`, all account operations (add/update/remove/seed), personal info/goals/assumptions/drawdown/display mode updates, plan loading, reset to defaults, all scenario ops (switch/create/rename/delete), syncFromDb (existing/first sign-in/scenario restore), sync debouncing, edge cases
- [x] **`expenses-store.ts` — 25 comprehensive tests** (2026-06-16) — initialization, session management, group operations (add/update/remove), expense operations (add/update/remove/toggle), sample data loading, clear all, syncFromDb (fetch/dedup), debouncing, concurrent operations, edge cases (missing group, zero/negative amounts)
- [ ] **Coverage gap assessment** — with 52 new store tests (520→520 total), need to run `npm run test:coverage` to verify if 90% threshold now met in store files

### High Priority
- [ ] **`retirement-tax.test.ts`** — add high-income brackets (>R1M, >R2M), medical dependants >4, negative income edge case
- [ ] **`projection-engine.test.ts`** — add multi-account drawdown, zero-account, negative-return years, lump sum commutation during drawdown (not just at start)
- [ ] **`expenses.test.ts`** — add error cases for `upsertGroup`/`upsertExpense` (only deletes currently tested for errors); test partial data (groups exist, expenses don't)
- [ ] **`scenarios.test.ts`** — add error cases for `renameScenario`/`updateScenario`; round-trip create→fetch field integrity test

### Medium Priority
- [ ] **Supabase test strategy** — current tests mock the entire Supabase query chain (brittle to API changes); consider integration tests against the local test DB
- [x] **`monte-carlo/use-monte-carlo-worker.ts`** — worker lifecycle moved to the tested `range-worker-client.ts` (2026-11-04) — [history](../history/2026-11-04-coverage-gaps-worker-currency.md)
- [x] **Global branch coverage below threshold** — back above 85% (82.8% → 85.87%, 2026-11-04) — [history](../history/2026-11-04-coverage-gaps-worker-currency.md). CI still does not run coverage, so a regression would go unflagged
- [x] **`currency.ts`** — negative, large, rounding and non-finite cases tested; five display bugs fixed (2026-11-04) — [history](../history/2026-11-04-coverage-gaps-worker-currency.md). (`formatters.ts` no longer exists)
- [ ] **`scenario-comparison.ts`** — `compareScenarios` function barely tested; missing zero-contribution, short (1-5 year) and long (40+ year) horizon cases

---

## 9.3 — UI/UX Polish

### High Priority
- [x] **Success rate color logic** (2026-06-27) — extracted to `lib/utils/success-rate.ts`; unified thresholds ≥90/75/60/40; all 4 consumer components updated; 10 new tests
- [x] **Hardcoded color classes** (2026-06-27) — `text-green-*`, `text-red-*`, `text-orange-*` replaced with `text-success`, `text-destructive`, `text-warning`, `text-chart-2/4` semantic tokens across all affected components
- [x] **Accessibility: aria labels** (2026-06-27) — added `aria-label="Main navigation"` + `aria-current="page"` to sidebar; `aria-label` on icon buttons (rename/delete scenario, delete account); `role="img"` + `aria-label` on success gauge; `aria-label` on success rate badge; charts already had labels from prior implementation
- [x] **Confirmation before delete** (2026-06-27) — AlertDialog added to `scenario-switcher.tsx`; accounts page already had it
- [x] **Success feedback** (2026-06-27) — shadcn toast system added (`lib/hooks/use-toast.ts`, `components/ui/toaster.tsx`, mounted in calculator layout); wired to: add/edit/delete account, scenario rename/delete, export plan, reset to defaults
- [x] **Floating bottom action bar** (2026-06-28) — new `components/ui/floating-action-bar.tsx` with scroll-hide behavior (hides on scroll-down >80px, shows on scroll-up); added to Accounts page (primary: Add Account, secondary: Seed) and Expenses page (primary: New Group); clears BottomNav on mobile (`bottom-14`) and sidebar on desktop (`md:left-[220px]`)
- [x] **Redundant CTAs cleaned up** (2026-06-28) — removed ghost "Add another account" button from populated accounts list; removed "Add accounts" banner from `dashboard-metrics-grid.tsx`; overview now shows `GettingStarted` exclusively when no projection exists (no parallel empty key-insights card)
- [x] **Plan page delight pass** (2026-07-02) — `/impeccable delight` applied to the 4 Plan forms: drawdown strategy's conditional fields (Withdrawal Floor & Ceiling, Guardrail Bands) now mount/unmount with a height+opacity reveal (`motion/react`, `useReducedMotion`-aware) instead of an instant layout jump; slider thumbs get a tactile scale+ring on active drag (`components/ui/slider.tsx`); the Compounding Method selector replaced its hard color-swap with a shared-`layoutId` sliding gold pill; the SA-defaults reset button icon spins on click; new reusable `components/ui/field-error.tsx` gives validation errors a fade/slide-in instead of popping in abruptly (used in personal-info-form, retirement-goals-form)
- [x] **Accounts dialog live portfolio impact preview** (2026-07-04) — `/impeccable overdrive` applied to `account-form-dialog.tsx`: new `components/accounts/portfolio-impact-strip.tsx` shows a "Portfolio impact" panel inside the Add/Edit dialog that recomputes total balance, weighted net return, and monthly contribution against the store's other accounts live as the user types, with spring-animated ticking numbers (`components/ui/spring-number.tsx`, critically damped, no overshoot) and up/down arrows on the rows that actually change. Caught and fixed a display bug where an epsilon-based raw-delta "changed" check could disagree with the rounded text shown to the user; switched to comparing formatted strings instead. Removed the dead unused `AnimatedNumber` function that had been left in `accounts-page.tsx`.
- [x] **Debug window redesigned** (2026-07-11) — Migrated from side Sheet to centered Dialog with improved UX; implemented 4 color-coded section categories (Critical Metrics, Calculation Inputs, Calculated Results, Reference Data); visual hierarchy enhanced with monospace values and teal/gray palette; all 100+ metrics preserved, copy-all functionality maintained; aesthetic improved to "stats for nerds" style.
- [x] **Charts page — Monte Carlo demoted, visualisations centralised** (2026-08-09) — Overview carried two charts plotting the same portfolio-balance story (deterministic line + MC fan), and the MC card's success rate already lived in the metrics grid + key insights. Added `/calculator/charts` hosting every visualisation as standalone cards (portfolio growth, reworked "Will It Last?" median+band, income-vs-target sustainability, sensitivity tornado, scenario comparison, cost-of-delay bars); removed the Overview chart grid and replaced it with a quiet `SimulationRunStatus` line proving the sim ran (scenario count + success rate + link to Charts). New tested calc utils `income-sustainability.ts` + `sensitivity-tornado.ts` reuse the shared projection engine so the charts can't drift. Full write-up: [history/2026-08-09-charts-page-monte-carlo-demoted.md](../history/2026-08-09-charts-page-monte-carlo-demoted.md)
- [x] **Charts page — critique fixes: MC live on route, honest copy, success-rate hierarchy, contrast** (2026-08-10) — Impeccable critique (27/40) surfaced a dead "Will It Last?" chart on direct load (worker was overview-only), a false "curate which appear on the main pages" promise, an unconditionally-green success checkmark buried in a 12px footnote, sub-AA `--muted-foreground` contrast on both themes, and duplicate H1s. Fixes: `calculator-context.tsx` runs the MC worker on overview/charts/projections and exposes `simulationError`; `use-monte-carlo-worker.ts` gains a `hasError` state (reducer extracted + 4 new unit tests); `monte-carlo-chart.tsx` splits no-accounts/running/error empty states, promotes the success rate to a `text-2xl` figure coloured via `getSuccessRateStyle`, and names the 10–90 band; charts-page intro rewritten honestly + `max-w-2xl`; `--muted-foreground` dark `220 12% 50% → 54%` (#7c8598) and light `220 12% 48% → 44%` (#636c7e) both clearing 4.5:1; duplicate content `<h1>`s on charts/projections demoted (top-bar keeps the single H1). 810/810 tests, typecheck + build clean.
- [x] **Next 16.3 adoption: error boundaries, Rust React Compiler, Instant Navigations** (2026-08-10) — zero `error.tsx` files existed, so any render-time exception crashed the route with the default error screen. Added root `app/error.tsx` + calculator-scoped `app/calculator/error.tsx` using the new 16.3 `retry()` API (re-fetches failed server children; replaces the old `reset`), sharing `components/error/error-fallback.tsx` (PageCard + destructive label + digest + retry UI). `next.config.js` gained `cacheComponents: true` + `partialPrefetching: true` (Instant Navigations) and `experimental.turbopackRustReactCompiler` (native Rust compiler, ~34–46% faster warm dev). Root layout exports `export const instant = false` so the fully-dynamic app (CSP nonce via `connection()`/`headers()`) opts out of PPR shell prerendering — all routes still `ƒ` Dynamic. Sidebar/bottom-nav links get `prefetch` for SPA-snappy tab switches. Verified: build clean (config logs confirm all three features), typecheck clean, lint clean on touched files, 854/854 tests, error boundary exercised live (throw → fallback with digest → retry → recover). Full write-up: [history/2026-08-10-next-16-3-upgrade-adoption.md](../history/2026-08-10-next-16-3-upgrade-adoption.md)
- [x] **Charts page — critique fixes round 2: truthful tooltips, keyboard focus, gallery hierarchy** (2026-08-10) — Impeccable critique (23/40) found tooltips actively lying (scenario success rate rendered "R 100" not "100%", headers read "Age undefined" via `labelFormatter` receiving the series label, MC bands unlabeled), chart SVGs keyboard-focusable with no visible focus, a flat six-card gallery, amber negative bars, and a duplicated title. Fixes: new shared `lib/utils/chart-tooltip.ts` (`resolveTooltipLabelValue` passes the raw x value; `formatPercentileTooltip` names MC rows; `formatScenarioTooltip` keys off dataKey so %-vs-currency is right) with `chart.tsx` importing it instead of owning a private resolver; `chart.tsx` swaps `outline-none` for a 2px teal `:focus-visible` ring on surfaces (accessibility layer kept — verified arrow keys navigate the tooltip); page-level verdict strip from new `lib/utils/plan-verdict.ts`; cards reordered by decision impact; tornado/cost-of-delay negative bars to `--destructive`; scenario subtitle names the recommended strategy. 862/862 tests (22 new), typecheck + build clean. Full write-up: [history/2026-08-10-charts-page-critique-fixes-round-2.md](../history/2026-08-10-charts-page-critique-fixes-round-2.md)
- [x] **Persisted plan wiped on reload** (2026-08-15) — both stores use `skipHydration` with the layout calling `rehydrate()` in an effect, and zustand persist writes to storage on every `set()`; `SupabaseProvider`'s `setSessionId` (init + the `onAuthStateChange` callback) fired before rehydrate's read settled, persisting the pre-hydration DEFAULT state over the saved plan. Signed-in reloads masked it via `syncFromDb`; signed-out reloads lost the plan permanently. New `createGatedPersistStorage` (`lib/store/persist-gate.ts`) drops all writes until the first rehydrate settles (`onRehydrateStorage`), and `SupabaseProvider.init()` now awaits both stores' `rehydrate()` before `getUser()`. 7 new tests incl. a regression test that reproduces the exact race and fails without the gate. 926/926 tests. Full write-up: [history/2026-08-15-persist-write-gate.md](../history/2026-08-15-persist-write-gate.md)
- [x] **AnimateIcons icon motion: the instrument responds to touch** (2026-08-24) — `@animateicons/react@0.4.3` (path-level animated icons, built on `motion/react`) replaces static lucide icons on every interactive control: sidebar + bottom-nav icons are the focal moment (they animate when their row is hovered/focused), supported by hover/focus feedback on quick actions, account/expense row actions, expand chevrons, scenario switcher, theme buttons/toggle, reset/retry/export. Informational icons (metric cards, chart headers, alerts, spinners, Radix chrome, in-retirement toggles) deliberately stay static. New primitives `components/ui/animated-icon.tsx` (`useAnimatedIcon` hook wiring the control's hover/focus to the icon's imperative handle) + `components/ui/animated-icon-button.tsx`. Reduced-motion respected (verified live). 990/990 tests, typecheck/lint/build clean, shadscan 93/100 (unchanged from HEAD). Known cost: 84.7 KB gzip on the shared shell chunk — the 509-icon barrel isn't tree-shaken by Turbopack. Follow-up same day: theme-toggle moon icon never animated (AnimatePresence keyed remount nulls the shared ref) — fixed with dual mounted icons + CSS crossfade. Full write-up: [history/2026-08-24-animateicons-icon-motion.md](../history/2026-08-24-animateicons-icon-motion.md)
- [x] **shadscan accessibility & polish audit: 40 → 98/100** (2026-08-16) — `@shadscan/cli@0.16.0` baseline 40/100 (F). Fixed: error-boundary retry buttons now live in the `error.tsx` files themselves (`ErrorFallback` takes an `actions` slot); `/print` Suspense fallback skeleton; `aria-label`s on every unlabeled SelectTrigger/Slider/Input (account type, model tier, 6 sliders, expense/group/income/import/scenario/command-search inputs); `focus-visible` rings where `outline-none` had no replacement (dropdown items, select items, command input); account-row actions div no longer fakes interactivity; auth modal status messages announced (`role="status"`); `role="alert"` form summaries + missing monthly-contribution error; reauth input `required`; account dialog submit is async-capable with `isSubmitting` pending/disabled/`aria-busy`; `d` theme hotkey (`components/theme-shortcut.tsx`); command palette rewritten on shadcn `command` (cmdk) and mounted at the root layout; `<Toaster />` moved to the root layout; `app/not-found.tsx`; `app/opengraph-image.tsx` + `app/twitter-image.tsx` + `metadataBase`; `data-icon="inline-start"` on all 22 icon+text buttons; "No data yet" empty states on cost-of-delay + scenario-comparison charts; `app/robots.ts` + `app/sitemap.ts`; SelectItems wrapped in SelectGroup; light `--primary` 34%→30% and dark `--destructive` 50%→58% (+navy foreground) so both text and buttons clear 4.5:1 — verified in-browser in both themes and at 320px. `mobile-nav-present` waived (bottom tab bar is the mobile pattern). 985/985 tests, coverage 92.7%, build/typecheck/lint clean, browser-verified. Full write-up: [history/2026-08-16-shadscan-accessibility-audit.md](../history/2026-08-16-shadscan-accessibility-audit.md) · later restyled to the pre-audit design on cmdk + account-search P0 fixed: [history/2026-08-16-command-palette-restyle.md](../history/2026-08-16-command-palette-restyle.md)
- [x] **PWA: installable + offline-capable** (2026-08-29) — manifest (`app/manifest.ts`, `display: standalone`, teal theme/background, start_url `/calculator`), shared-artwork icons (`/icon1` 192, `/icon2` 512, `/apple-icon` 180 via `lib/pwa/icon-artwork.tsx`), hand-written `public/sw.js` (network-first navigations with inline offline fallback page, cache-first `/_next/static/*` into `static-assets-v1`, `no-store` headers on `/sw.js`), production-only registration in the root layout + `appleWebApp` metadata + theme-adaptive `themeColor`. No new dependencies. Verified against a production build: manifest/icons/headers 200, SW active + controlling, 38 cached chunks served offline, fallback renders offline with zero console errors, zero CSP violations, Lighthouse 11.7.1 PWA 0.88/1 (`installable-manifest` 1; sole advisory `maskable-icon`). 1002/1002 tests, typecheck/lint/build clean, shadscan 93/100 unchanged. Full write-up: [history/2026-08-29-pwa-installable.md](../history/2026-08-29-pwa-installable.md)
- [x] **PWA icon: safe-zone padding, maskable manifest entries, single icon route** (2026-08-29) — confirmed `icon.tsx`/`icon1.tsx`/`icon2.tsx`/`apple-icon.tsx` were all live Next file-convention routes (not dead code — verified in the rendered `<head>`), then collapsed the three near-identical `icon.tsx`/`icon1.tsx`/`icon2.tsx` files into one `app/icon.tsx` via `generateImageMetadata()` (now serves `/icon/32`, `/icon/192`, `/icon/512`); `apple-icon.tsx` stays separate since it's a distinct Next convention. Closed the `maskable-icon` advisory left open above: `PwaIconArtwork`'s foreground glyph now sits in an inset `<g transform="translate(2.3 2.14) scale(0.83)">` (background stays full-bleed) so OS icon masks — Windows taskbar/Start pinning, Android adaptive icons, iOS auto-rounding — can't clip the bars/trend-line/dot; `app/manifest.ts` adds explicit `purpose: "maskable"` `/icon/192`+`/icon/512` entries. 1003/1003 tests (4 new), typecheck/lint/build clean, shadscan 93/100 unchanged. Full write-up: [history/2026-08-29-pwa-maskable-icon-safe-zone.md](../history/2026-08-29-pwa-maskable-icon-safe-zone.md)

- [x] **Overview redesigned: verdict first** (2026-11-04) — the 6-tile metrics grid, Key Insights and the steady-returns `RiskLink` line are replaced by one verdict sentence with the market-risk caveat (linking to Risk) under it, a proportional timeline, three today figures and a next-best-step card. Derivation moved into new tested `lib/calculations/utils/overview-summary.ts`. → [history/2026-11-04-overview-verdict-first.md](../history/2026-11-04-overview-verdict-first.md)

### Medium Priority
- [x] **Responsive gaps** (2026-08-14) — audited against current code: all three sub-items were already resolved. Sidebar is `hidden md:flex` + a mobile `BottomNav` (no drawer needed); `dashboard-metrics-grid.tsx:139` has a `grid-cols-2` base below `sm`; expenses page grid is single-column below `lg` with `order-first lg:order-last` summary. No changes needed.
- [x] **Sidebar width as CSS variable** (2026-08-14) — added `--sidebar-width` (220px) to `@theme inline`/`:root` in `app/globals.css`; `sidebar.tsx`, `app-shell.tsx`, and `floating-action-bar.tsx` now use `w-(--sidebar-width)` / `md:pl-(--sidebar-width)` / `md:left-(--sidebar-width)` instead of the hardcoded `[220px]` (a third duplication the doc didn't list).
- [x] **Chart heights as CSS variables** (2026-08-14) — added `--chart-height-compact` (180px) and `--chart-height-full` (260px); all 6 chart components' `h-[180px] md:h-[260px]` replaced with `h-(--chart-height-compact) md:h-(--chart-height-full)`.
- [x] **Button/input size standardization** (2026-08-14) — added an `icon-sm` size variant (`h-7 w-7`) to `components/ui/button.tsx`; all inline `h-6 w-6`/`h-7 w-7` icon-button overrides in expenses-page and accounts-page now use `size="icon-sm"`; the raw `<button>` chevron in accounts-page (which used a bare `h-6 w-6`) is now a `Button size="icon-sm"`.
- [x] **Missing loading states** (2026-08-14) — import plan: `settings-page.tsx` now disables the button + shows "Importing…" while `parsePlanFile` runs; account form submit: `Step2`/`EditForm` disable the submit button via RHF `isSubmitting` ("Adding…"/"Saving…"); print page: `/print` now triggers `rehydrate()` itself and gates on `useAuth().isLoaded` (fixing a latent bug where the standalone route read an unhydrated store and always showed "No projection data").

### Low Priority
- [x] **Rename to financial-planner + public-repo readiness** (2026-09-27) — display name "SA Financial Planner", README/LICENSE/SECURITY.md, CI least-privilege, full-history secret scan clean. → [history/2026-09-27-rename-financial-planner-public-ready.md](../history/2026-09-27-rename-financial-planner-public-ready.md)
- [x] **Vercel build crash: protocol-less site URL** (2026-08-16) — `next build` failed on Vercel with `ERR_INVALID_URL` at `app/layout.tsx` because `VERCEL_PROJECT_PRODUCTION_URL` is injected without a scheme (`retirement-calculator-claude.vercel.app`), and the fallback `http://localhost:3000` masked it locally. Extracted `resolveSiteUrl()` into `lib/utils/site-url.ts` (prefers `NEXT_PUBLIC_SITE_URL`, normalises protocol-less values to `https://`, falls back to localhost) and used it in `app/layout.tsx`, `app/robots.ts`, and `app/sitemap.ts` — robots/sitemap would otherwise have emitted protocol-less URLs in production. 5 new tests; reproduced the exact Vercel failure locally before fixing. → [history/2026-08-16-vercel-build-url-fix.md](../history/2026-08-16-vercel-build-url-fix.md)
- [x] **Chart accessibility** (2026-08-14) — new reusable `components/ui/chart-data-table.tsx`: a collapsible, closed-by-default data table under each chart (shadcn Table) so keyboard/screen-reader users get exact values without the table dominating the visual. Wired into all 6 charts (portfolio growth, income sustainability, Monte Carlo percentiles, scenario comparison, sensitivity tornado, cost of delay) with currency/percent formatters and captions. `components/charts/success-gauge.tsx` deleted — confirmed dead (imported nowhere).
- [x] **`<div>` as button** (2026-08-14) — audited against current code: already resolved. Group collapse in `expenses-page.tsx:241` is now a real `<button>` with `aria-expanded`; no `cursor-pointer` `<div>` remains in that file.
- [x] **Color theme parity** (resolved 2026-07-06) — the gold/teal-yellow dual-theme switcher this item referred to has been retired entirely; the system is back to a single locked accent (now teal), so there's no second theme to reconcile against. See [history/2026-07-06-teal-accent-migration.md](../history/2026-07-06-teal-accent-migration.md).
- [x] **Form error messages** (2026-08-14) — added SA-context Zod messages across `personal-info-form.tsx`, `retirement-goals-form.tsx`, `assumptions-form.tsx`, and `account-form-dialog.tsx` (e.g. "Age must be between 18 and 100", "Annual income cannot be negative", "Max lifetime limit is R500,000"). Generic Zod defaults like "must be positive" replaced.
- [x] **Empty states** (2026-08-14) — audited against current code: both already resolved. Expenses page has an `EmptyGroups` state (expenses-page.tsx:164); insights panel shows a "Configure your accounts and plan…" empty state (key-insights-summary.tsx:76).
- [x] **NaN console error when clearing numeric inputs** (fixed 2026-07-04) — `personal-info-form.tsx` rendered year calculations directly without guarding against NaN values; when numeric inputs were cleared, `valueAsNumber` converted empty string to NaN, causing "Received NaN for the `children` attribute" error. Added `isValidYears` guard using `Number.isFinite()` to conditionally render the year summary only when values are valid.
- [x] **Insufficient padding around guardrail band sliders** (fixed 2026-07-04) — guardrail bands section had minimal spacing and no horizontal padding around sliders. Added `px-3` to the section wrapper and increased vertical spacing between sliders (`space-y-2` → `space-y-4`) for improved visual breathing room.
- [x] **Personal Info / Retirement Goals validation never fires** (2026-08-14) — audited against current code: already resolved. Both forms (plus assumptions-form and account-form-dialog) now use `mode: "onChange"`, so Zod `superRefine` checks fire as the user types; verified live that clearing a field shows the error.
- [x] **Monetary inputs accept absurdly large numbers** (2026-08-14) — six unbounded monetary fields accepted values far past `Number.MAX_SAFE_INTEGER` (e.g. a 40-digit figure), which lost precision as doubles and poisoned every calculation. Added `MAX_MONETARY_AMOUNT` (R1 trillion, `lib/constants/limits.ts`) + `isAllowedMonetaryInput`/`clampMonetaryAmount`/`predictInsertedValue` (`lib/utils/monetary.ts`). `useBoundedMonetary` (`lib/hooks/use-bounded-monetary.ts`) **blocks over-cap input before it enters the DOM** via `beforeinput` `preventDefault` (plus a precise ref-based `onChange` fallback) on every monetary field — holding a key just stops adding digits, with no flicker/reset; `.max()` + `max` attr + gated store writes remain as defence. Both stores persist `version: 2` + `migrate` to clamp stale pre-fix garbage on rehydrate. Full write-up: [history/2026-08-14-input-max-bounds.md](../history/2026-08-14-input-max-bounds.md)

## 9.4 — Application Lifecycle & Data Ownership

### High Priority

- [x] **Centralize bootstrap and data ownership** (2026-08-15) — one serialized XState coordinator now owns hydration (once per guest/user scope, never concurrent), verified auth, MFA gating, claim, and sync; the auth listener is a pure event forwarder. Guest/user persistence scopes with one-time legacy-key migration, sign-out eviction, stale-transition cancellation, generation-checked sync, explicit claim sources, and reload/account-switch/MFA/print e2e regressions. Implementation plan (plan removed 2026-11-14 with the auth system) · [planning record](../history/2026-08-15-bootstrap-data-ownership-hardening-plan.md) · [implementation record](../history/2026-08-15-bootstrap-data-ownership-hardening.md)

---

## 9.5 — SA Retirement Calculation Audit (2026-10-31)

Full write-up, sources and measured effects: [history](../history/2026-10-31-sa-retirement-calc-audit.md).

- [x] **Tax thresholds indexed** — brackets, rebates, s6A credits, lump-sum table, CGT exclusion and s11F cap (`taxThresholdScale`)
- [x] **Future Tax Relief setting** — default from 2016/17–2026/27 history (`historical`), plus `full` and a `none` stress test; caveat shown under the setting, in the tax breakdown and the printed report
- [x] **Living annuity 2.5%–17.5% band** enforced per annuity in both engines
- [x] **Monthly drawdown honouring `compoundingMethod`** — shared `runDrawdownYear` replaces the two copied loops
- [x] **Monte Carlo accounts correlated** (one market shock per year) and depletion no longer a year late
- [x] **TFSA limits per taxpayer**, enforced in Monte Carlo too (`tfsa-allowance.ts`)
- [x] **Optimal contribution reports unreachable goals** (`isAchievable`) instead of R0 / "on track"
- [x] **Debug window year-1 tax reads the engine row** — it re-taxed the gross withdrawal with the unindexed table, no s11F credit, no account mix

### Pending (statutory rules not yet modelled)
- [ ] De minimis commutation (R360k retirement interest; R150k living annuity)
- [ ] Two-pot savings-pot withdrawals before retirement
- [ ] Minimum retirement-fund access age (55) when retirement age is earlier
- [ ] Lifetime aggregation of retirement/withdrawal lump sums
- [ ] Annual tax on discretionary interest/dividends (interest exemption, DWT)
- [ ] Reinvest after-tax living-annuity income above the target (2.5% minimum) instead of spending it

---

## 9.6 — Risk Page (2026-10-31)

Write-up: [history](../history/2026-10-31-risk-page.md).

- [x] **Monte Carlo and volatility moved to `/calculator/risk`**; other pages deterministic, Overview links to Risk
- [x] **Simulation runs only on Risk**; what-if and insights no longer run their own simulations
- [x] **AI narrative** no longer receives or quotes the success rate

### Pending
- [x] Per-account investment types with verified volatilities and one-factor correlation (2026-11-04) — [research](../history/2026-11-04-investment-type-risk-research.md), [feature](../history/2026-11-04-investment-types-per-account.md); handoff plan: [plans/2026-11-01-investment-types-range-stress-test.md](../superpowers/plans/2026-11-01-investment-types-range-stress-test.md) (also covers the next two items)
- [x] Show success as a range (cautious–central volatility) instead of one figure (2026-11-04) — [history](../history/2026-11-04-success-range.md)
- [x] Historical stress test (e.g. a 2008-style fall at retirement), sourced from verified SA fund data (2026-11-04) — [history](../history/2026-11-04-historical-stress-test.md)
- [ ] Rebuild the investment-scenario comparison on the user's own accounts and the living annuity rules (currently a pooled discretionary model with hard-coded returns)
- [x] Plan → Market Assumptions: equity/bond/cash expected returns feed no calculation (labelled "reference only" 2026-10-31) — **decided: keep as-is** (Etienne, 2026-11-01); investment types carry their own suggested returns as form hints instead
- [x] Monte Carlo fan chart (and the growth chart) ignored Today's Value and plotted nominal rands — fixed 2026-11-04, [history](../history/2026-11-04-charts-today-value.md)

---

## 9.7 — Audit Fixes (2026-11-01)

Write-up and main-vs-branch comparison: [history](../history/2026-11-01-audit-fixes.md).

- [x] "On Track" means the income goal is met (`incomeGoalShortfallAge`), not merely that money survives
- [x] Headline gross income is the amount actually paid within the living annuity band
- [x] Monte Carlo centred on the projection's effective annual growth (nominal bias removed)
- [x] Withdrawal order: annuity into the tax-free room, discretionary, annuity, TFSA last
- [x] s11F carry-forward absorbed by later deduction room

- [x] Balance charts plotted each year-end balance a year early; table deflation one year short (2026-11-04) — [history](../history/2026-11-04-chart-age-off-by-one.md)

### Pending (from the audit)
- [ ] Medical aid escalation at 9% for decades: cap or taper, and feed it into depletion/on-track
- [x] Expected return is the typical (median) return in Monte Carlo (2026-11-04) — [history](../history/2026-11-04-mc-median-return-basis.md)
- [ ] Longer-history check of "historical" tax relief; neutral option labels
- [ ] Shortfall depth instead of all-or-nothing success (one set of tone labels: done 2026-11-04, [history](../history/2026-11-04-success-range.md))
- [x] Risk page: `compareScenarios` memo depends on the whole `assumptions` object (2026-11-04) — [history](../history/2026-11-04-success-range.md)
- [x] Optimal contribution: 0% withdrawal rate reported as achievable (2026-12-25, see 9.11)
- [ ] Edge cases: negative inflation thresholds, depletion age 0, net return below −100%
- [ ] Docs: two-pot R240k de minimis test, provident vested-rights wording, cite National Treasury for the LA band
- [ ] Single source of truth: tax figures duplicated in `tax-relief-history.ts`, "R550k" copy, 0.4 rates

## 9.11 — Accuracy and Performance Bug Hunt (2026-12-25)

- [x] Income chart target follows the spending phases; Risk verdict works past age 90
- [x] Lifetime tax and medical totals, What If, cost of delay and sensitivity charts convert correctly in Today's Value mode
- [x] Scenario "Lasts" uses the shared drawdown year; the three scenarios share one random seed
- [x] Optimal contribution solved exactly; portfolio escalation weighted by contribution
- [x] Imported and saved plans are range-checked (persist v5), including a value that hung the app
- [x] Monte Carlo about 2.6× faster with five accounts, results bit-identical
- [x] Contributions keep escalating during a "cost of delay" wait ([history](../history/2026-12-26-cost-of-delay-escalation-legacy-goal-removed.md))
- [x] Legacy goal removed: it was collected and printed but fed no calculation (same history entry)

Details: [history/2026-12-25-accuracy-performance-bug-hunt.md](../history/2026-12-25-accuracy-performance-bug-hunt.md)

---

## 9.10 — AI Providers and Own Key (2026-11-14)

Write-up: [history](../history/2026-11-14-ai-providers-own-key.md).

- [x] Explain My Plan works without sign-in when the visitor brings their own key (it was always 401 with auth off)
- [x] Plans missing `lumpSumPercentage` no longer fail the narrative request schema
- [x] Cloudflare Workers AI alongside Vercel AI Gateway, chosen by env (`AI_PROVIDER`, auto-detect)
- [x] Settings → AI Provider: own AI Gateway key or Workers AI token, browser-only storage
- [x] Real error statuses and messages (bad key, no credit, rate limit); model IDs updated to the 5.5 family
- [ ] A successful generation against a real Gateway key and a real Workers AI token (only the rejected-key path was run live)
- [ ] Shared rate-limit store (the in-memory limiter is per instance; matters more now that signed-out callers are allowed)
- [ ] Optional: the Workers AI `env.AI` binding when deployed on Cloudflare, instead of the REST token

---

## 9.9 — Theme Contrast (2026-11-14)

- [x] Light-mode warning and success text, status buttons and tinted panels reach 4.5:1; input borders reach 3:1 in both themes — [history](../history/2026-11-14-theme-contrast-fixes.md)
- [x] Token contrast regression test covers every text and boundary pair in both themes (`lib/utils/contrast.test.ts`)
- [ ] Rendered visual pass in light and dark mode at 320px and 1280px (tokens verified; the darker light-mode status colours have not been seen on the real pages)
- [ ] `--chart-3` fails 3:1 on card in light mode (1.77:1); unused today, fix before it is used for a series

---

## 9.8 — Bug and Performance Audit (2026-11-14)

- [x] Risk worker recovers from a dead worker, cancels superseded runs, reports failure; CSP `worker-src`
- [x] Expenses/calculator store sync races (resurrected deletes, reset while signed in, scenario switching)
- [x] Shortfall amount applies the spending-phase multiplier (golden file regenerated)
- [x] Render cost: cached `Intl.NumberFormat`, store selectors, memoized context, nested `<main>`
- [ ] Decide whether the breakdown/debug window/`computePortfolioTotals` should share one zero-balance weighting rule

Details: [history/2026-11-14-bug-and-performance-audit.md](../history/2026-11-14-bug-and-performance-audit.md)
- [x] Stale service-worker cache served an old worker script to the Risk page: cache bumped to v2, worker reports malformed requests ([history](../history/2026-11-14-stale-service-worker-cache.md))
- [ ] Consider network-first for worker scripts in `public/sw.js`

---

## Suggested Work Order

1. **9.2 Critical** — store tests first; they block meaningful coverage numbers
2. **9.1 Critical** — negative years guard + CGT constant + Monte Carlo deduplication
3. **9.3 High** — color deduplication + aria labels (high user-facing impact, low risk)
4. **9.2 High** — tax/projection edge case tests
5. **9.1 High** — TFSA drawdown room + dividend tax + medical credit threshold
6. **9.3 Medium + Low** — ✅ Complete (2026-08-14): responsive layout, loading states, CSS-variable extraction, chart data tables, Zod messages
7. Remainder in any order
