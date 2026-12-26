/**
 * Range repair for plan numbers that did not come through a form: imported backups and
 * older persisted state. The forms reject these values with a message; here there is no one
 * to tell, so the nearest usable value is taken instead.
 */

/** `value` limited to `[min, max]`, or `fallback` when it is missing or not a number. */
export function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback
  return Math.min(max, Math.max(min, value))
}

export const AGE_BOUNDS = {
  currentAge: { min: 18, max: 100 },
  retirementAge: { min: 40, max: 100 },
  lifeExpectancy: { min: 60, max: 120 },
} as const

interface Ages {
  currentAge: number
  retirementAge: number
  lifeExpectancy: number
}

/**
 * Whole ages in range and in order. Both properties are load-bearing: the engines index
 * their yearly rows by age, so a fractional age (39.5) read the first retirement year as
 * missing and reported R0 income; and an unbounded life expectancy loops once per year, so
 * 1e9 froze the tab — permanently, because the plan is saved before it is computed.
 */
export function sanitizeAges(ages: Partial<Record<keyof Ages, unknown>>, defaults: Ages): Ages {
  const age = (key: keyof Ages) =>
    Math.round(clampNumber(ages[key], AGE_BOUNDS[key].min, AGE_BOUNDS[key].max, defaults[key]))
  const currentAge = age("currentAge")
  const retirementAge = Math.max(currentAge, age("retirementAge"))
  return {
    currentAge,
    retirementAge,
    lifeExpectancy: Math.max(retirementAge, age("lifeExpectancy")),
  }
}
