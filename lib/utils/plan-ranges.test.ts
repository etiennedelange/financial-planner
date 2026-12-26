import { describe, expect, it } from "vite-plus/test"
import { clampNumber, sanitizeAges } from "./plan-ranges"

const defaults = { currentAge: 35, retirementAge: 65, lifeExpectancy: 90 }

describe("clampNumber", () => {
  it("limits to the range and falls back on anything that is not a number", () => {
    expect(clampNumber(5, 0, 10, 3)).toBe(5)
    expect(clampNumber(-1, 0, 10, 3)).toBe(0)
    expect(clampNumber(11, 0, 10, 3)).toBe(10)
    for (const bad of [null, undefined, NaN, Infinity, "5"]) {
      expect(clampNumber(bad, 0, 10, 3)).toBe(3)
    }
  })
})

describe("sanitizeAges", () => {
  it("leaves valid ages alone", () => {
    const ages = { currentAge: 40, retirementAge: 60, lifeExpectancy: 95 }
    expect(sanitizeAges(ages, defaults)).toEqual(ages)
  })

  it("rounds fractional ages, which the yearly rows cannot be indexed by", () => {
    expect(sanitizeAges({ ...defaults, currentAge: 39.4 }, defaults).currentAge).toBe(39)
  })

  it("bounds a life expectancy that would loop for ever", () => {
    expect(sanitizeAges({ ...defaults, lifeExpectancy: 1e9 }, defaults).lifeExpectancy).toBe(120)
  })

  it("keeps the ages in order", () => {
    expect(
      sanitizeAges({ currentAge: 70, retirementAge: 60, lifeExpectancy: 65 }, defaults),
    ).toEqual({ currentAge: 70, retirementAge: 70, lifeExpectancy: 70 })
  })

  it("uses the defaults for missing or cleared ages", () => {
    expect(sanitizeAges({ currentAge: null }, defaults)).toEqual(defaults)
  })
})
