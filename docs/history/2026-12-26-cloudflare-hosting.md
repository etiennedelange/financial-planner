---
type: History Entry
title: "2026-12-26 — Hosting moves to Cloudflare"
description: "The app is exported as static files and served by a small Cloudflare Worker that adds the CSP nonce and security headers; why not vinext or OpenNext, what it cost (cacheComponents, Link prefetch), and what the address change means for saved plans."
date: 2026-12-26
tags: [hosting, security, architecture]
---

# 2026-12-26 — Hosting moves to Cloudflare

## What changed

- `next build` writes plain files to `out/` (`output: "export"`).
- `worker/index.ts` serves the pages: a fresh CSP nonce on every script, the same security headers
  as before, and real redirects from `/` and `/calculator`. It strips revalidation headers,
  because a `304` would pair a new nonce with a stored page and block all its scripts.
- Scripts, fonts, images and prefetch data skip the Worker, so they are free and don't count
  towards the request limit. Their headers are in `public/_headers`.
- `proxy.ts` and `lib/security/apply-headers.ts` are gone.
- Generated images end in `.png`, because the host picks the content type from the extension.
- The old Vercel project was deleted on 2026-12-26, along with `vercel.json`, which had only
  paused its deployments. Plans saved at the old address can't be opened any more.

## Why a static export

The app runs in the browser; the server only added the nonce. Two alternatives were rejected:

- **vinext** (Cloudflare's default for Next.js) loads Google Fonts from Google at runtime, which
  breaks the no-outbound-requests promise, and its Cache Components support is incomplete.
- **OpenNext** keeps a full Next.js server running to do the nonce's job.

## What it cost

- `cacheComponents` and `partialPrefetching` are off: Next refuses to export with them. Pages now
  unmount when you leave them, so unsaved on-screen state (What If sliders, an open dialog)
  resets. The plan itself is unaffected.
- `<Link prefetch>` had to go: in an export, Next 16.4 fetches the wrong URL for it and every
  navigation hangs. `components/layout/link-prefetch.test.ts` guards this.
- `next dev` no longer sends a CSP. `npm run build && npm run start` does.

## Saved plans and the new address

Browsers store plans per web address. Nothing carries over from the old address by itself:
visitors must download a backup there (Settings) and import it on the new one.

## Verification

- In the local Workers runtime with Chromium: every page loads without console errors or requests
  to other hosts, navigation takes 40-85 ms, Monte Carlo runs under the CSP, reload, back/forward
  and the offline page work.
- E2E journeys 1-3 pass. Journeys 4-7 fail the same way on `main` before this change.

## Live

The Worker, its GitHub build trigger (`main`, `pnpm run build`, `npx wrangler deploy`) and
`planner.etiennecodes.dev` were set up on 2026-12-26. The same browser checks passed on the live
site, except for one finding the local runtime can't show: Cloudflare Web Analytics is on for the
whole `etiennecodes.dev` zone, and Cloudflare injected its script into every page, with our own
CSP nonce, so the CSP did not stop it. Pages now send `Cache-Control: no-transform`, Cloudflare's
documented opt-out. The zone setting is untouched because other sites share it.

`503` answers to page prefetches are Cloudflare's Speed Brain declining to prefetch pages that run
a Worker. They are harmless: navigation uses the exported data files.
