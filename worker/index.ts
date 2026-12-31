import { SECURITY_HEADERS, buildCsp } from "../lib/security/headers"
import { TRUSTED_TYPES_SCRIPT } from "../lib/security/trusted-types"

/** The parts of the Workers runtime this file uses, so the DOM types can stay project-wide. */
interface RewriterElement {
  setAttribute(name: string, value: string): unknown
  prepend(content: string, options: { html: boolean }): unknown
}
interface Rewriter {
  on(selector: string, handler: { element(element: RewriterElement): void }): Rewriter
  transform(response: Response): Response
}
declare const HTMLRewriter: new () => Rewriter

interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> }
}

const START_PAGE = "/calculator/overview"

/**
 * Serves the exported pages (out/) with the security headers and a fresh CSP nonce. This is
 * the only server code. It never sees plan data, which stays in the browser. Scripts, fonts
 * and images don't pass through here: see run_worker_first in wrangler.jsonc, and
 * public/_headers for their headers.
 */
const worker = {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url)
    const https = url.protocol === "https:"
    const nonce = crypto.randomUUID().replace(/-/g, "")

    // A static export can only redirect with JavaScript, after loading an empty page.
    if (url.pathname === "/" || url.pathname === "/calculator") {
      return secure(new Response(null, { status: 307, headers: { Location: START_PAGE } }), {
        nonce,
        https,
      })
    }

    // Never revalidate a page: "304 Not Modified" would pair this request's nonce with the
    // browser's stored page, whose scripts carry the old one, and the CSP would block them all.
    const assetRequest = new Request(request)
    assetRequest.headers.delete("If-None-Match")
    assetRequest.headers.delete("If-Modified-Since")

    const page = secure(await env.ASSETS.fetch(assetRequest), { nonce, https })
    if (!page.headers.get("Content-Type")?.startsWith("text/html")) return page

    page.headers.delete("ETag")
    // no-transform stops Cloudflare injecting its Web Analytics script, which is on for the
    // whole etiennecodes.dev zone. This app promises no analytics and no outbound requests.
    page.headers.set("Cache-Control", "private, no-cache, no-transform")
    // Every script in the page came from our own build, so each may carry the nonce.
    const addNonce = {
      element: (element: RewriterElement) => void element.setAttribute("nonce", nonce),
    }
    const policy = `<script nonce="${nonce}">${TRUSTED_TYPES_SCRIPT}</script>`
    const html = new HTMLRewriter()
      .on("head", { element: (head) => void head.prepend(policy, { html: true }) })
      .on("script", addNonce)
      .on('link[rel="preload"][as="script"]', addNonce)
      .transform(page)
    return compress(html, request)
  },
}

/**
 * no-transform also stops Cloudflare compressing the page, so ask the Workers runtime to: it
 * encodes the body to match Content-Encoding.
 */
function compress(page: Response, request: Request): Response {
  const compressed = new Response(page.body, page)
  compressed.headers.append("Vary", "Accept-Encoding")
  const encoding = pickEncoding(request)
  if (encoding) compressed.headers.set("Content-Encoding", encoding)
  return compressed
}

function pickEncoding(request: Request): "br" | "gzip" | undefined {
  // Cloudflare rewrites Accept-Encoding; the browser's own value is in `cf`.
  const { cf } = request as Request & { cf?: { clientAcceptEncoding?: string } }
  const header = cf?.clientAcceptEncoding ?? request.headers.get("Accept-Encoding") ?? ""
  const accepted = header
    .toLowerCase()
    .split(",")
    .map((entry) => entry.trim())
    .filter((entry) => !/;\s*q=0(\.0*)?$/.test(entry))
    .map((entry) => entry.split(";")[0]!.trim())
  return (["br", "gzip"] as const).find((encoding) => accepted.includes(encoding))
}

function secure(response: Response, { nonce, https }: { nonce: string; https: boolean }): Response {
  const secured = new Response(response.body, response)
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) secured.headers.set(name, value)
  secured.headers.set(
    "Content-Security-Policy",
    // Upgrading to https would break `wrangler dev`, which serves plain http.
    buildCsp(nonce, { upgradeInsecureRequests: https }),
  )
  return secured
}

export default worker
