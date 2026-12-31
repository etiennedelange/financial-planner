---
type: History Entry
title: "2026-12-26 — Compressed pages, no CSP violation"
description: "Two findings from a Lighthouse run on the live site: no-transform had turned off HTML compression, so the Worker now compresses pages; and Zod's code generation tripped the CSP on every page, so it is switched off."
date: 2026-12-26
tags: [hosting, performance, security]
---

# 2026-12-26 — Compressed pages, no CSP violation

A Lighthouse run on the live site scored 100 for performance, accessibility and SEO, and 96 for
best practices. Two findings were ours; most of the rest came from browser extensions.

## Pages were sent uncompressed

`Cache-Control: no-transform` keeps Cloudflare's analytics script out, but it also turns off
Cloudflare's compression, so the overview page was 44 KB on the wire. `worker/index.ts` now sets
`Content-Encoding` (Brotli, else gzip) and the Workers runtime compresses the body to match. It
reads the browser's own `Accept-Encoding` from `request.cf`, because Cloudflare rewrites the header.

`wrangler dev` gzips pages whatever the Worker does, so a missing `Content-Encoding` can't be
noticed locally. `worker/index.test.ts` covers it.

## Zod tripped the CSP on every page

Zod 4 tests whether it may use `new Function`. The CSP refuses and Zod catches the error, but the
browser still reports a violation. `lib/utils/zod.ts` sets `jitless` before any schema exists, and
everything imports `z` from there; a test enforces that. Validation behaves the same, and the
schemas here are far too small for the lost speed-up to matter.

## Not changed

- Unused and unminified JavaScript: nearly all from browser extensions in the tested browser.
- The 14 KB of legacy polyfills are Next.js's own.

## Verification

Production build in the local Workers runtime with Chromium: all nine calculator pages went from
one CSP violation each to none, with no console errors. The overview page is 7.8 KB gzipped.
Compression on the live site can only be confirmed after deployment.
