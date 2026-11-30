---
type: History Entry
title: "2026-11-30 — pnpm-only guard without npx"
description: "The preinstall `npx -y only-allow pnpm` guard ran an unpinned package from npm on every install; npm is now refused by `engines.npm` with `engine-strict`, which needs no download."
date: 2026-11-30
tags: [security, tooling, supply-chain]
---

# 2026-11-30 — pnpm-only guard without npx

AUTH-008 added `"preinstall": "npx -y only-allow pnpm"` so that `npm install` and `yarn install`
fail instead of writing a second lockfile. The guard worked, but `npx -y` fetches the latest
`only-allow` from npm and runs it on every install. That code isn't in `pnpm-lock.yaml`, so the
supply-chain settings in `pnpm-workspace.yaml` (`minimumReleaseAge`, `trustPolicy`,
`strictDepBuilds`) never see it.

## Change

- `package.json`: the `preinstall` script is removed; `engines.npm` is `"use-pnpm-not-npm"`, a
  range no npm version satisfies.
- `.npmrc` (new): `engine-strict=true`, so npm treats that as an error, not a warning.

## Verification

- `npm install` (npm 11.19.1) on a copy of `package.json` and `.npmrc` with the `catalog:`
  versions removed fails with `EBADENGINE` and writes no `package-lock.json` or `node_modules`.
  With the real `package.json`, npm already fails earlier: it can't read `catalog:` versions.
- `pnpm install --frozen-lockfile` (pnpm 12.6.0) succeeds; pnpm ignores `engines.npm`.
- `npm run typecheck` still works, so CI's `npm run` steps are unaffected.
- Rejected alternative: `devEngines.packageManager` with `onFail: "error"` also blocks
  `npm install`, but npm applies it to `npm run` too, which CI uses.

## Not covered

Yarn is no longer refused by a script. It isn't installed in the devcontainer or CI, and
`packageManager` names pnpm, so Corepack (when enabled) refuses it.
