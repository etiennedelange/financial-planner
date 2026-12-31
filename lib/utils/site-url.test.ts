import { readFileSync } from "node:fs"
import { afterEach, describe, expect, it, vi } from "vite-plus/test"
import { PRODUCTION_URL, resolveSiteUrl } from "./site-url"

describe("resolveSiteUrl", () => {
  afterEach(() => vi.unstubAllEnvs())

  it("is the published address by default", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "")
    expect(resolveSiteUrl()).toBe(PRODUCTION_URL)
  })

  it("can be overridden", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://example.com")
    expect(resolveSiteUrl()).toBe("https://example.com")
  })

  it("adds https:// to a value without a scheme, which new URL() would reject", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "example.com")
    expect(resolveSiteUrl()).toBe("https://example.com")
  })

  it("matches the domain wrangler deploys to", () => {
    const config = readFileSync("wrangler.jsonc", "utf8")
    expect(config).toContain(`"pattern": "${new URL(PRODUCTION_URL).host}"`)
  })
})
