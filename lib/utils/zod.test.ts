import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it, vi } from "vite-plus/test"
import { z } from "./zod"

const ROOT = join(__dirname, "..", "..")

describe("zod under the CSP", () => {
  it("validates objects without generating code, which the CSP would report", () => {
    const generate = vi.fn()
    vi.stubGlobal("Function", generate)
    try {
      const schema = z.object({ age: z.number().min(18) })
      expect(schema.safeParse({ age: 30 }).success).toBe(true)
      expect(schema.safeParse({ age: 3 }).success).toBe(false)
    } finally {
      vi.unstubAllGlobals()
    }
    expect(generate).not.toHaveBeenCalled()
  })

  it("is the only place that imports zod itself", () => {
    const importers = ["app", "components", "lib"].flatMap((dir) =>
      readdirSync(join(ROOT, dir), { recursive: true, encoding: "utf8" })
        .filter((file) => /\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file))
        .map((file) => join(dir, file))
        .filter((file) =>
          /from\s+["']zod(\/[^"']*)?["']/.test(readFileSync(join(ROOT, file), "utf8")),
        ),
    )
    expect(importers).toEqual([join("lib", "utils", "zod.ts")])
  })
})
