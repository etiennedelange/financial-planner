import { deflate } from "./money-time"

export interface LifetimeTotalBasis {
  displayMode: "nominal" | "real"
  currentAge: number
  /** Annual inflation as a decimal (0.055) */
  inflationRate: number
}

/**
 * Sum of a yearly amount over many years, in the chosen display basis.
 *
 * In today's rands EACH YEAR is deflated by its own distance from now, then added up. A
 * nominal lifetime total cannot be converted afterwards: deflating R100 of tax paid at 89
 * as if it were paid at 65 leaves 24 years of inflation in it. The lifetime tax and medical
 * totals did exactly that until 2026-12-25 and read far too high in Today's Value mode.
 */
export function sumLifetime<T extends { age: number }>(
  rows: readonly T[],
  pick: (row: T) => number,
  { displayMode, currentAge, inflationRate }: LifetimeTotalBasis,
): number {
  return rows.reduce((sum, row) => {
    const amount = pick(row)
    return (
      sum + (displayMode === "real" ? deflate(amount, row.age - currentAge, inflationRate) : amount)
    )
  }, 0)
}
