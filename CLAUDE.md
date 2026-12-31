# CLAUDE.md

## Rules

1. **Every calculation code change includes unit tests.** People plan their retirement on these numbers, and a wrong one looks as plausible as a right one.
2. **After every meaningful change, update phase docs without being asked.**

---

## Project

SA retirement planning calculator — Monte Carlo simulations, multi-account portfolio, SA tax treatment. Stack: Next.js, TypeScript, shadcn/ui. **No accounts, no database, no outbound requests**: all data is in the browser (localStorage). "Explain my plan" is copy-a-prompt — the app makes no AI calls.

## Dev Commands

```bash
npm run dev              # port 3000
npm run build            # production build: static files in out/
npm run start            # serve out/ through the real Worker on port 3000 (wrangler dev; build first)
npm run typecheck        # tsc --noEmit — REQUIRED: next build does NOT typecheck test files
npm run check            # vp check: Oxfmt + Oxlint (type-aware, incl. money-time guard) + types
npm run lint             # vp lint: Oxlint only — does NOT check formatting; use `check` before pushing
npm run test             # vp test (Vitest 5, bundled with Vite+)
npm run test:coverage    # must stay >90% on calculation files
npm run test:watch
npm run shadscan         # shadcn UI-fundamentals audit (human output)
npm run shadscan:json    # same audit, machine-readable JSON
npm run shadscan:gate    # audit with --fail-under 90 (exits non-zero on regression)
npm run docs:check       # validate docs/ (frontmatter title+description, doc links, log dates)
```

## shadscan audit (run regularly)

`@shadscan/cli@0.17.0` is a pinned devDependency — `pnpm install` restores it on
container reload, so the audit works offline and can never drift versions.

**Run `npm run shadscan` before committing** (or `shadscan:gate` for a
hard-fail at <90/100). Baseline: 91/100 (A). Known non-passing findings
(the only three that reduce the score; the "Worth checking" items do not):
- `mobile-nav-present` — waived (mobile bottom tab bar is the pattern); see
  [docs/history/2026-08-16-shadscan-accessibility-audit.md](docs/history/2026-08-16-shadscan-accessibility-audit.md).
- `icon-buttons-have-labels` at `components/ui/animated-icon-button.tsx` — static
  false positive: the wrapper spreads `...props` onto `Button`, so the scanner can't
  see the label. All 11 call sites (`accounts-page.tsx`, `expenses-page.tsx`) pass
  `aria-label` (verified 2026-10-25). New call sites must keep doing so.
- `empty-state-present` at `components/results/stress-test-card.tsx` — waived 2026-11-04: the
  flagged table is the steady vs 2008-style comparison, which always has exactly three fixed
  rows, so an empty state would be dead code (the per-account falls table does have one); see
  [docs/history/2026-11-04-historical-stress-test.md](docs/history/2026-11-04-historical-stress-test.md).

When a new finding appears, fix it or record an explicit implement/waive
decision; never churn code just to move score-neutral advisories.

## SA Financial Defaults

- Inflation: 5.5% p.a. | Equity: 10-12% | Bonds: 7-9% | Equity vol: 15-18%
- Safe withdrawal: 3-5% | Life expectancy: 90 years
- Tax limits: `lib/constants/tax-year.config.ts` (single source of truth)

## Account Types

Pension Funds, Retirement Annuities (RAs), Preservation Funds, TFSA, Discretionary

## Testing Requirements

**When adding/modifying calculation code:**
1. Write tests first (or alongside)
2. Add to corresponding `.test.ts` (create if missing) — e.g. `projection.ts` → `projection.test.ts`
3. Cover edge cases: R0 contributions, 0% escalation, zero balance, negative years
4. Test both compounding methods: nominal and compound
5. Verify against Excel FV or manual calculations

**Before committing:**
- `npm run check` — format, lint and types (`vp check --fix` formats). Lint, format and tests
  are configured in `vite.config.ts`; test files import from `vite-plus/test`, not `vitest`
- `npm run test` — all pass
- `npm run test:coverage` — >90% on modified files
- `npm run build` — no TS errors
- `npm run typecheck` — no TS errors. `next build` skips test files, so 44 errors once
  accumulated there unnoticed; test fixtures had drifted from the real types and were
  exercising shapes that could not occur in production
- `npm run shadscan` — audit stays ≥90/100 (or `shadscan:gate` for the hard fail)
- `npm run docs:check` — if you touched anything under `docs/`
- Check the Debug page (`/calculator/debug`, model in `lib/debug/debug-model.ts`) — correct compounding method and every reconciliation check reads Match

**Test structure** (see `projection.test.ts` as reference):
```typescript
describe('functionName', () => {
  describe('Critical SA scenarios', () => { /* TFSA at limit, old pension fund */ })
  describe('Compounding methods', () => { /* nominal vs compound */ })
  describe('Edge cases', () => { /* zero years, zero balance, zero contributions */ })
})
```

## Hosting

Cloudflare Worker `financial-planner` (`wrangler.jsonc`). `next dev` sends no CSP: use
`npm run build && npm run start` to check anything the CSP could block. Plans are saved per web
address, so changing the domain hides every visitor's saved plan. Pushes to `main` deploy to
https://planner.etiennecodes.dev (Workers Builds). Keep `no-transform` on pages: without it
Cloudflare injects its Web Analytics script. It also stops Cloudflare compressing pages, so the
Worker sets `Content-Encoding` itself.

## App Structure (post-redesign)

- Layout: fixed left sidebar (220px) + sticky top bar + scrollable page content area
- Routes: `app/calculator/{overview,accounts,plan,expenses,projections,risk,charts,settings,debug}/page.tsx` (debug is reached from ⌘K, not the sidebar; there is no account menu any more)
- **Monte Carlo lives only on Risk** (`components/pages/risk-page.tsx`): volatility inputs, success
  rate, fan chart, investment scenarios. The worker runs only on `/calculator/risk`
  (`lib/context/calculator-context.tsx`); every other page shows deterministic results
- `lib/store/calculator-store.ts` — the single plan (persist v5, fixed key, no sync)
- `lib/store/expenses-store.ts` — real current spending; persisted separately from the plan
- `lib/ai/copy-prompt.ts` — builds the prompt the user copies into their own chat; the app never sends it anywhere

## Key Calculation Files

- `lib/calculations/utils/projection.ts` — **single source of truth** for `projectFinalSavings`
- `lib/calculations/projection-engine.ts` — deterministic projection
- `lib/monte-carlo/simulation-engine.ts` — Monte Carlo
- All calculations must respect `assumptions.compoundingMethod`

## UI Components

### Section labels & cards — canonical pattern

Every new card section must use these two components (never write the raw Tailwind string inline):

- **`components/ui/page-card.tsx`** — `<PageCard>` wraps a `Card` + `CardContent` with a built-in `SectionLabel` header. Use for all standard section cards.
- **`components/ui/section-label.tsx`** — `<SectionLabel>` for standalone labels (e.g. inside chart cards that need a custom CardContent structure).

```tsx
// Standard section card
<PageCard label="Personal Information" contentClassName="space-y-4">
  ...
</PageCard>

// With icon + tooltip
<PageCard label="Optimal Contribution" leading={<Target className="h-4 w-4 text-primary" />} trailing={<InfoTooltip ... />} contentClassName="space-y-3">
  ...
</PageCard>

// Danger zone (red accent)
<PageCard label="Danger Zone" labelVariant="destructive" className="border-destructive/40" contentClassName="space-y-3">
  ...
</PageCard>

// Chart cards (keep dual CardContent structure — use SectionLabel directly)
<Card className="dashboard-card shadow-none">
  <div className="px-6 pt-6 pb-3 space-y-1">
    <SectionLabel>Portfolio Growth Over Time</SectionLabel>
    <p className="text-sm text-muted-foreground pl-3">Description</p>
  </div>
  <CardContent className="...custom chart padding...">
    {chart}
  </CardContent>
</Card>
```

### Numeric fields

Use **`components/ui/number-field.tsx`** (`<NumberField>`) for any labelled numeric form field, wired through
react-hook-form's `<Controller>`. It holds a `number` (NaN = empty), shows formatted text, puts the unit inside the
field (`prefix`/`suffix`), sizes by data (`width`, or `controlClassName` when the label/hint is long), and brings its
own label, tooltip, hint and error. For inline editors with no visible label (table rows, lists) use
**`components/ui/number-input.tsx`** (`<NumberInput size="sm" aria-label=...>`) directly. Parsing and formatting
rules live in `lib/utils/number-field.ts` (tested), never inline. Use `hardMax` only for the absurd-value cap
(`MAX_MONETARY_AMOUNT`, `tfsaLifetimeLimit`); range rules belong in the zod schema so the user is told why. Keep
`outline-hidden` on the inner input (not `outline-none`) so forced-colors mode still shows focus. Never use
`type="number"`. Text fields use the shared `Input` and `FIELD_LABEL_CLASS` from `components/ui/label.tsx`.

### Destructive actions

Prefer **act now, Undo in the toast** over a confirmation dialog when the action is reversible and the thing is
restorable (account delete does this; `DELETE_UNDO_MS` = 8 s). Floating dialogs move the user away from what they
clicked and cost a second click. Keep a confirmation only for actions that cannot be undone (e.g. Clear all
expenses).

Design rules:
- `shadow-none` on all cards (PageCard applies it automatically; add it manually to chart Cards)
- Default label variant is a plain muted mono label (`text-muted-foreground`, no border) — teal is reserved for primary actions, not section headers
- Danger zone: `border-l-2 border-destructive` via `labelVariant="destructive"` (the only variant that renders a border)
- `dashboard-card` utility class has `shadow-sm` baked in — always pair with `shadow-none`

## Common Pitfalls

- ❌ **Never copy calculation logic — export it.** Any engine internal needed by a second
  caller must be exported from `lib/calculations/utils/`, never duplicated. This has now
  bitten twice: `projectFinalSavings` (3 copies, Phase 1.5) and `calculateInitialWithdrawal`
  (3 copies, Phase 10 — the deterministic engine and Monte Carlo silently modelled
  different plans). If a private function is tempting to copy, that is the signal to export it.
- ❌ Don't let debug/UI components own calculation logic — they must call the same shared
  function the engine calls, so they cannot drift out of step with it
- ❌ Don't express a genuine behavioural difference between callers as an *omitted optional
  parameter* — make it a required, named argument (see `WithdrawalBaseline`), so the
  difference is visible at every call site
- ❌ Don't hardcode `monthlyReturn = annualReturn / 12` — use compounding method
- ❌ Don't omit `assumptions` from useMemo deps
- ❌ Don't use local formatCurrency — import from `lib/utils/currency`
- ❌ Don't hardcode colors (`bg-blue-500`) — use semantic tokens (`bg-primary`, `text-foreground`)
- ❌ Don't add accounts, a database, analytics, an AI call, or ANY outbound request — the product promise is that data never leaves the browser. Decided 2026-11-14; see `docs/history/2026-11-14-remove-accounts-local-first.md`. `lib/security/no-outbound-requests.test.ts` enforces it and the CSP is `connect-src 'self'`; widening either is a product decision, not a refactor
- ❌ Don't put plan data in a URL (e.g. a `?q=` prefill on a chat link) — links to chat apps are plain URLs; the user pastes the copied prompt
- ❌ Don't import plan data from a file without `sanitizePlan` / `sanitizeExpenses` (shared with the persist `migrate`)
- ❌ Don't show Monte Carlo results (success rate, percentiles) outside the Risk page — Overview
  links to it instead. Decided 2026-10-31; see `docs/history/2026-10-31-risk-page.md`
- ❌ Don't run expensive work (Monte Carlo, many projections) during render — not even in a
  `useMemo`: it blocks typing (issue #34 page freeze). Run it in a worker from an effect.
  See `docs/history/2026-11-12-page-freeze-scenario-worker.md`
- ❌ Don't add anything that needs a server (`headers()`, `cookies()`, `proxy.ts`, route
  handlers, `cacheComponents`): the build is a static export (`output: "export"`) on
  Cloudflare. Security headers belong in `worker/index.ts` (pages) and `public/_headers`
  (files). See `docs/history/2026-12-26-cloudflare-hosting.md`
- ❌ Don't import from `"zod"` — import `z` from `@/lib/utils/zod`, which turns off the code
  generation our CSP blocks. `lib/utils/zod.test.ts` enforces this
- ❌ Don't write HTML strings (`innerHTML`, `dangerouslySetInnerHTML`) or load scripts from
  elsewhere: Trusted Types refuses them in production, but not in `next dev`. Prefer changing the
  code to widening `lib/security/trusted-types.ts`
- ❌ Don't add `preload` to the HSTS header: the owner declined it on 2026-12-26
- ❌ Don't set `prefetch` on `<Link>`: in a static export Next 16.4 fetches the page instead of
  its `.txt` data and every navigation hangs. The default already prefetches whole pages;
  `components/layout/link-prefetch.test.ts` enforces this
- ❌ Don't add a second Web Worker entry file — route new work through `simulation.worker.ts`
  with a tagged request. Two entries were crossed in the production Turbopack build and the
  Risk page sat on "Waiting for simulation"; `simulation.worker.test.ts` enforces this. See
  `docs/history/2026-11-12-single-worker-entry.md`
- ❌ Don't write raw `<p className="text-[10px] font-mono uppercase...">` — use `<SectionLabel>` or `<PageCard>`
- ❌ Don't use `Card + CardHeader + CardTitle` for section cards — `CardTitle` renders `text-2xl font-semibold` which violates the design system

## Theming

Locked teal accent + light/dark mode (no color-theme switching). Full details: `docs/THEMING.md`.

## Documentation Rules

**Meaningful change** = calculation/architecture/security change, completed phase task, or bug fix touching >2 files. Typos, copy, and comment-only changes are exempt.

After a meaningful change, update all three tiers — detail lives in exactly ONE place:

1. `docs/history/YYYY-MM-DD-<slug>.md` — the ONLY full write-up: what changed, why, verification
2. `docs/project-phases/<phase>.md` — flip checkboxes, update pending list, link to the history file; don't repeat its content
3. `docs/log.md` — one-line entry under a `## YYYY-MM-DD` heading, newest first (title + history link + one sentence). `docs/project-phases.md` changes only when a phase's status emoji actually changes

Every doc under `docs/` needs `title` and `description` frontmatter (OKF-style; the description is how an agent decides whether to open it). Run `pnpm docs:check` after adding or renaming one.

Full conventions: `docs/README.md`

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
