export const SECURITY_HEADERS: Record<string, string> = {
  "X-Frame-Options": "DENY",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=()",
  // Live, Cloudflare's own HSTS setting for the whole domain replaces this one.
  // No `preload`: it lets anyone submit the domain to the browsers' hard-to-undo preload list.
  "Strict-Transport-Security": "max-age=63072000; includeSubDomains",
  // Pages on other sites that open ours, or that we open, can't reach its window.
  "Cross-Origin-Opener-Policy": "same-origin",
}

/**
 * Where `fetch`/XHR/WebSocket may connect: this site only. The app makes no outbound
 * requests at all (no analytics, no AI provider calls) — the user's data stays in the
 * browser — and the CSP enforces that even if a script were ever injected.
 */
const CONNECT_SRC = ["'self'"] as const

export interface CspOptions {
  /** Forces http:// → https:// upgrades. Off when the request itself is plain http (local). */
  upgradeInsecureRequests: boolean
}

/**
 * Per-request CSP. The nonce must be generated per request and threaded into every script
 * tag (worker/index.ts does both) — a static nonce is no better than 'unsafe-inline'.
 *
 * style-src keeps 'unsafe-inline': Next.js and Tailwind both emit inline styles,
 * and there is no nonce hook for them. Inline styles are a materially smaller
 * risk than inline scripts.
 */
export function buildCsp(nonce: string, options: CspOptions): string {
  const scriptSrc = ["'self'", `'nonce-${nonce}'`, "'strict-dynamic'"].join(" ")

  return [
    `default-src 'self'`,
    `script-src ${scriptSrc}`,
    `style-src 'self' 'unsafe-inline'`,
    `img-src 'self' data: blob:`,
    `font-src 'self' data:`,
    // Exfiltration guard: nothing can be sent to another origin.
    `connect-src ${CONNECT_SRC.join(" ")}`,
    // Without this, workers fall back to script-src, where 'strict-dynamic' makes browsers
    // ignore 'self' and a worker cannot carry a nonce: the Monte Carlo worker could be
    // refused. blob: covers bundlers that start workers from a blob URL.
    `worker-src 'self' blob:`,
    `frame-src 'none'`,
    `frame-ancestors 'none'`,
    `form-action 'self'`,
    `base-uri 'self'`,
    `object-src 'none'`,
    // Strings can't become code unless the "default" policy in trusted-types.ts allows it.
    `require-trusted-types-for 'script'`,
    `trusted-types default`,
    options.upgradeInsecureRequests ? `upgrade-insecure-requests` : "",
  ]
    .filter(Boolean)
    .join("; ")
}
