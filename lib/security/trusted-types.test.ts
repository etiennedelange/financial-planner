import { describe, expect, it, vi } from "vite-plus/test"
import { TRUSTED_TYPES_SCRIPT } from "./trusted-types"

type Rule = (value: string) => string | null

function loadPolicy() {
  const createPolicy = vi.fn<(name: string, rules: Record<string, Rule>) => void>()
  const trustedTypes = { createPolicy }
  const location = { origin: "https://planner.example", protocol: "https:" }
  // eslint-disable-next-line no-new-func, typescript/no-implied-eval
  new Function("window", "trustedTypes", "location", TRUSTED_TYPES_SCRIPT)(
    { trustedTypes },
    trustedTypes,
    location,
  )
  const [name, rules] = createPolicy.mock.calls[0]!
  return { name, rules }
}

describe("TRUSTED_TYPES_SCRIPT", () => {
  const { name, rules } = loadPolicy()

  it("is the default policy, and never turns strings into code", () => {
    expect(name).toBe("default")
    expect(Object.keys(rules).sort()).toEqual(["createHTML", "createScriptURL"])
  })

  it.each(["/_next/static/chunks/a.js", "/sw.js", "https://planner.example/w.js#params=1"])(
    "allows this site's script %s",
    (url) => expect(rules.createScriptURL!(url)).toBe(url),
  )

  it.each([
    "https://evil.example/a.js",
    "//evil.example/a.js",
    "http://planner.example/a.js",
    "data:text/javascript,alert(1)",
    "blob:https://planner.example/1234",
    "javascript:alert(1)",
    "https://",
  ])("refuses the script URL %s", (url) => expect(rules.createScriptURL!(url)).toBeNull())

  it.each(["", ".chart { --color-a: red; }", "<script></script>"])("allows the HTML %j", (html) =>
    expect(rules.createHTML!(html)).toBe(html),
  )

  it.each(["<img src=x onerror=alert(1)>", "<script>alert(1)</script>", "<b>hi</b>"])(
    "refuses the HTML %j",
    (html) => expect(rules.createHTML!(html)).toBeNull(),
  )

  it("can sit inside a script tag, and does nothing in browsers without Trusted Types", () => {
    expect(TRUSTED_TYPES_SCRIPT).not.toContain("</")
    // eslint-disable-next-line no-new-func, typescript/no-implied-eval
    expect(() => new Function("window", TRUSTED_TYPES_SCRIPT)({})).not.toThrow()
  })
})
