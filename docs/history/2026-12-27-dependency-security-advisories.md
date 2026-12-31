---
type: History Entry
title: "2026-12-27 — Dependency security advisories cleared; pnpm 12.31 and Vite+ 1.5.1"
description: "Cleared every pnpm audit finding: pnpm and Vite+ moved past critical advisories, wrangler, es-toolkit and semver refreshed, and a temporary cross-spawn override added for shadscan."
date: 2026-12-27
tags: [security, tooling, dependencies]
---

# 2026-12-27 — Dependency security advisories cleared; pnpm 12.31 and Vite+ 1.5.1

`pnpm audit` went from 11 findings to none.

## What changed

- `pnpm` 12.6.0 → 12.31.0: a package could write files outside the store during install
  (GHSA-jg5c-8mvg-5wph, critical, fixed in 12.10.0).
- `vite-plus` and `@voidzero-dev/vite-plus-core` 1.4.0 → 1.5.1: remote code execution on a dev
  server exposed to the network (GHSA-p4f5-76q4-ffq7, critical), plus GHSA-p79r-mf8q-r78h and
  GHSA-5qr3-w62x-jmwx. The two versions must match. `vitest`, `@vitest/coverage-v8` and
  `@vitest/ui` moved to 5.1.0, the version Vite+ 1.5.1 bundles.
- `wrangler` ^4.177.0, with `ws` refreshed throughout the lockfile (GHSA-37g9-w4hg-h9qr).
- `es-toolkit` (GHSA-mc5p-3gj7-h877) and `semver` (GHSA-rfgr-cjwv-66j6) refreshed.
- Temporary override `"@shadscan/cli>cross-spawn": "^7.1.2"` in `pnpm-workspace.yaml`: shadscan
  0.17.0 is the latest release and pins 7.0.6 exactly (GHSA-ghv9-86vm-4v8m, critical;
  GHSA-m6qr-m48x-3xhh; GHSA-w3gc-668g-rf8f). Drop it once a shadscan release moves up.

## Verification

| Check | Result |
| --- | --- |
| `check`, `typecheck`, `docs:check` | pass |
| `test:coverage` | 1602/1602, thresholds met |
| `build`, `wrangler deploy --dry-run` | pass |
| `shadscan:gate` | 91/100 (A) |
| `pnpm audit` | no known vulnerabilities |
