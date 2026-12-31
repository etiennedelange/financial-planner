---
type: History Entry
title: "2026-12-26 — Trusted Types and window isolation"
description: "Lighthouse's optional security suggestions: the CSP now refuses strings as code (Trusted Types, one small default policy added by the Worker) and pages send COOP same-origin. HSTS preload was declined and its directive removed."
date: 2026-12-26
tags: [security, hosting]
---

# 2026-12-26 — Trusted Types and window isolation

Lighthouse scored the live site 100 but listed three unscored hardening steps. Two are in, one
was declined.

## Trusted Types: added

The CSP gains `require-trusted-types-for 'script'; trusted-types default`. The browser then refuses
a plain string anywhere it could become code: `innerHTML`, script and worker URLs, script text.

The app still needs some strings (the bundler's chunk loader, both workers, Radix's `<style>` tags,
React creating a script element), so `lib/security/trusted-types.ts` defines one "default" policy.
It allows script URLs on this site, HTML with no `<` in it, and React's one literal.

`worker/index.ts` puts the policy first in `<head>` with the nonce, because it must run before any
other script. `next dev` has neither the policy nor the CSP, so test changes like a new library that
writes HTML with `npm run build && npm run start`.

## Cross-Origin-Opener-Policy: added

`same-origin` on every page, so another site that opens ours can't reach its window. The report
opened from Settings is on this site and still works.

## HSTS preload: declined

The owner won't submit the domain to the browsers' preload list. The `preload` directive lets
anyone submit it, so it is gone from `lib/security/headers.ts` and `public/_headers`. On the live
site it was never sent: Cloudflare's HSTS setting for the whole `etiennecodes.dev` zone (one year,
subdomains included, no preload) replaces ours.

## Not changed

Lighthouse also suggests `'unsafe-inline'` and `https:` in `script-src` as fallbacks for old
browsers. Those browsers can't run this app, and the fallbacks only loosen the policy.

## Verification

Production build in the local Workers runtime with Chromium: all nine calculator pages, the report
and the not-found page load with no CSP violations. Adding an account, moving between pages, the
Monte Carlo worker, the command palette, the service worker and the report window all work.
Injected HTML, scripts from other sites, `data:` and `blob:` scripts, script text and extra
policies are refused. Firefox and Safari were not tested.
