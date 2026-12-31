import { getSuccessRateBand } from "./success-rate"

export type PlanVerdictTone = "neutral" | "success" | "good" | "warning" | "danger"

export interface PlanVerdict {
  tone: PlanVerdictTone
  headline: string
}

interface PlanVerdictInput {
  successRate: number | null
  /** `ProjectionResult.portfolioDepletionAge`: non-null only if money runs out during the plan */
  depletionAge: number | null
}

/**
 * Build the one-line page-level verdict for the charts gallery: does the plan
 * hold? The Monte Carlo success rate sets the base tone, and an income
 * depletion overrides the verdict — running out of money is always the headline even when
 * the median succeeds. The engine only reports a depletion age inside the plan's own
 * horizon, so there is no age to compare it with here (a fixed 90 used to hide depletion
 * from plans that run to 95 or 100).
 *
 * Tone and headline come from the shared SUCCESS_RATE_BANDS, so they agree with the
 * metric label. The Risk page passes the CAUTIOUS (lower) end of the success range.
 */
export function buildPlanVerdict({ successRate, depletionAge }: PlanVerdictInput): PlanVerdict {
  if (depletionAge !== null) {
    return {
      tone: "danger",
      headline: `Income runs out at age ${depletionAge}`,
    }
  }

  if (successRate === null) {
    return { tone: "neutral", headline: "Run the simulation to see whether your plan holds" }
  }

  const { tone, headline } = getSuccessRateBand(successRate)
  return { tone, headline }
}
