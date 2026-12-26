import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { expect, it } from "vite-plus/test"

// In a static export, Next 16.4 answers <Link prefetch> by fetching the page itself instead of
// its .txt data. The router then waits forever and every navigation hangs, only in production.
it("no <Link> sets the prefetch prop", () => {
  const offending = ["app", "components"].flatMap((dir) =>
    readdirSync(dir, { recursive: true, encoding: "utf8" })
      .filter((file) => file.endsWith(".tsx"))
      .map((file) => join(dir, file))
      .filter((file) => /<Link\b[^>]*\sprefetch\b(?!=\{false\})/.test(readFileSync(file, "utf8"))),
  )
  expect(offending).toEqual([])
})
