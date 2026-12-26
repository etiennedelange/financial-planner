// @vitest-environment node
// A browser environment drops Accept-Encoding, which the worker reads.
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"
import { TRUSTED_TYPES_SCRIPT } from "../lib/security/trusted-types"
import worker from "./index"

interface FakeElement {
  setAttribute(name: string, value: string): void
  prepend(content: string): void
}
type Handler = { element(element: FakeElement): void }

/** Stands in for the Workers runtime's HTMLRewriter: records what each selector would set. */
const rewrites: { selector: string; name: string; value: string }[] = []
const prepends: { selector: string; content: string }[] = []
class FakeRewriter {
  on(selector: string, handler: Handler) {
    handler.element({
      setAttribute: (name, value) => void rewrites.push({ selector, name, value }),
      prepend: (content) => void prepends.push({ selector, content }),
    })
    return this
  }
  transform(response: Response) {
    return response
  }
}

const page = () =>
  new Response("<html></html>", {
    headers: { "Content-Type": "text/html; charset=utf-8", ETag: '"build-1"' },
  })

function setup(respond: () => Response = page) {
  const assets = vi.fn((_request: Request) => Promise.resolve(respond()))
  const get = (url: string, headers?: Record<string, string>) =>
    worker.fetch(new Request(url, { headers }), { ASSETS: { fetch: assets } })
  return { assets, get }
}

const csp = (response: Response) => response.headers.get("Content-Security-Policy") ?? ""
const nonceOf = (response: Response) => /'nonce-([0-9a-f]{32})'/.exec(csp(response))?.[1]

describe("worker", () => {
  beforeEach(() => {
    rewrites.length = 0
    prepends.length = 0
    vi.stubGlobal("HTMLRewriter", FakeRewriter)
  })
  afterEach(() => vi.unstubAllGlobals())

  it("puts the policy's nonce on every script and script preload", async () => {
    const nonce = nonceOf(await setup().get("https://planner.example/calculator/plan"))
    expect(nonce).toBeTruthy()
    expect(rewrites).toEqual([
      { selector: "script", name: "nonce", value: nonce },
      { selector: 'link[rel="preload"][as="script"]', name: "nonce", value: nonce },
    ])
  })

  it("puts the Trusted Types policy first in <head>, with the nonce", async () => {
    const nonce = nonceOf(await setup().get("https://planner.example/calculator/plan"))
    expect(prepends).toEqual([
      { selector: "head", content: `<script nonce="${nonce}">${TRUSTED_TYPES_SCRIPT}</script>` },
    ])
  })

  it("mints a fresh nonce for every request", async () => {
    const { get } = setup()
    const a = nonceOf(await get("https://planner.example/print"))
    expect(nonceOf(await get("https://planner.example/print"))).not.toBe(a)
  })

  it("never lets a page be revalidated, so a stored page can't meet a new nonce", async () => {
    const { assets, get } = setup()
    const response = await get("https://planner.example/print", {
      "If-None-Match": '"build-1"',
      "If-Modified-Since": "Sat, 26 Dec 2026 00:00:00 GMT",
    })
    const forwarded = assets.mock.calls[0]![0]
    expect(forwarded.headers.has("If-None-Match")).toBe(false)
    expect(forwarded.headers.has("If-Modified-Since")).toBe(false)
    expect(response.headers.has("ETag")).toBe(false)
    expect(response.headers.get("Cache-Control")).toContain("no-cache")
  })

  it("forbids Cloudflare from changing pages, so it can't inject its analytics script", async () => {
    for (const path of ["/calculator/plan", "/nope"]) {
      const response = await setup().get(`https://planner.example${path}`)
      expect(response.headers.get("Cache-Control")).toContain("no-transform")
    }
  })

  // The runtime compresses the body to match this header; Cloudflare won't, given no-transform.
  it.each([
    ["gzip, deflate, br, zstd", "br"],
    ["gzip, deflate", "gzip"],
    ["br;q=0, gzip;q=0.5", "gzip"],
    ["identity", null],
    ["", null],
  ])("compresses pages for a browser that accepts %j with %s", async (accept, encoding) => {
    const response = await setup().get("https://planner.example/print", {
      "Accept-Encoding": accept,
    })
    expect(response.headers.get("Content-Encoding")).toBe(encoding)
    expect(response.headers.get("Vary")).toBe("Accept-Encoding")
  })

  it("trusts the browser's own Accept-Encoding over the one Cloudflare rewrote", async () => {
    const request = new Request("https://planner.example/print", {
      headers: { "Accept-Encoding": "gzip, br" },
    })
    Object.defineProperty(request, "cf", { value: { clientAcceptEncoding: "gzip" } })
    const response = await worker.fetch(request, { ASSETS: { fetch: async () => page() } })
    expect(response.headers.get("Content-Encoding")).toBe("gzip")
  })

  it.each(["/", "/calculator"])("redirects %s to the overview, with the headers", async (path) => {
    const { assets, get } = setup()
    const response = await get(`https://planner.example${path}`)
    expect(response.status).toBe(307)
    expect(response.headers.get("Location")).toBe("/calculator/overview")
    expect(response.headers.get("X-Frame-Options")).toBe("DENY")
    expect(assets).not.toHaveBeenCalled()
  })

  it("keeps the status of the not-found page and still secures it", async () => {
    const response = await setup(
      () => new Response("", { status: 404, headers: { "Content-Type": "text/html" } }),
    ).get("https://planner.example/nope")
    expect(response.status).toBe(404)
    expect(csp(response)).toContain("frame-ancestors 'none'")
  })

  it("leaves files that aren't pages cacheable", async () => {
    const response = await setup(
      () => new Response("x", { headers: { "Content-Type": "text/plain", ETag: '"f"' } }),
    ).get("https://planner.example/file")
    expect(response.headers.get("ETag")).toBe('"f"')
    expect(response.headers.has("Content-Encoding")).toBe(false)
    expect(rewrites).toEqual([])
  })

  it("upgrades insecure requests over https only", async () => {
    const { get } = setup()
    expect(csp(await get("https://planner.example/print"))).toContain("upgrade-insecure-requests")
    expect(csp(await get("http://localhost:8787/print"))).not.toContain("upgrade-insecure")
  })
})
