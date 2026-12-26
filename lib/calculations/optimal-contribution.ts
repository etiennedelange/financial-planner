import type { PersonalInfo, RetirementGoals, DrawdownConfig, CompoundingMethod } from "@/types"
import { SA_DEFAULTS } from "@/lib/constants/defaults"
import { projectFinalSavings } from "./utils/projection"
import { escalate, percentToRate } from "./utils/money-time"
import { finiteOrZero } from "./utils/invariant-guards"
import { MAX_MONETARY_AMOUNT } from "@/lib/constants/limits"

interface OptimalContributionParams {
  currentSavings: number
  personalInfo: PersonalInfo
  retirementGoals: RetirementGoals
  drawdownConfig: DrawdownConfig
  expectedReturn: number // decimal
  fees: number // decimal
  contributionEscalation: number // decimal
  compoundingMethod: CompoundingMethod
}

interface OptimalContributionResult {
  optimalMonthlyContribution: number
  targetNestEgg: number
  projectedNestEgg: number
  yearsToRetirement: number
  /**
   * False when no monthly contribution up to MAX_MONETARY_AMOUNT reaches the target, which
   * is always the case with no years left to contribute. `optimalMonthlyContribution` is
   * then 0 and must NOT be read as "nothing more is needed".
   */
  isAchievable: boolean
}

/** Contributions are recommended in steps of this many rands. */
const CONTRIBUTION_STEP = 100

/**
 * The smallest monthly contribution, in whole R100s, that reaches the nest egg needed for
 * the desired retirement income.
 *
 * Solved directly rather than searched for: every contribution compounds independently, so
 * final savings = (growth of what is already saved) + contribution × (final value of R1 a
 * month). The earlier binary search stopped within R100 and THEN rounded up, so it could
 * recommend R100 a month more than needed.
 */
export function calculateOptimalContribution(
  params: OptimalContributionParams,
): OptimalContributionResult {
  const {
    currentSavings,
    personalInfo,
    retirementGoals,
    drawdownConfig,
    expectedReturn,
    fees,
    contributionEscalation,
    compoundingMethod,
  } = params

  const yearsToRetirement = finiteOrZero(personalInfo.retirementAge - personalInfo.currentAge)
  const inflationRate = percentToRate(retirementGoals.inflationRate)
  const netReturn = finiteOrZero(expectedReturn - fees)
  const safeCurrentSavings = finiteOrZero(currentSavings)
  const safeEscalation = finiteOrZero(contributionEscalation)

  // Calculate target nest egg based on desired income
  const desiredMonthlyAtRetirement = escalate(
    retirementGoals.desiredMonthlyIncome,
    yearsToRetirement,
    inflationRate,
  )
  const desiredAnnualAtRetirement = desiredMonthlyAtRetirement * 12

  // Use withdrawal rate to determine required nest egg.
  // A 0% (or non-finite) withdrawal rate would otherwise divide to Infinity — a
  // non-finite target nest egg that leaks into the result (Phase 9.1). Guard it.
  const withdrawalRate = finiteOrZero(drawdownConfig.initialWithdrawalRate) / 100
  const targetNestEgg = withdrawalRate > 0 ? desiredAnnualAtRetirement / withdrawalRate : 0

  // Handle edge case: already have enough
  const currentProjection = projectFinalSavings(
    safeCurrentSavings,
    0,
    yearsToRetirement,
    safeEscalation,
    netReturn,
    compoundingMethod,
  )
  // With nothing withdrawn, no nest egg pays an income: that is not "already enough"
  if (withdrawalRate <= 0 && desiredAnnualAtRetirement > 0) {
    return {
      optimalMonthlyContribution: 0,
      targetNestEgg,
      projectedNestEgg: currentProjection,
      yearsToRetirement,
      isAchievable: false,
    }
  }
  if (currentProjection >= targetNestEgg) {
    return {
      optimalMonthlyContribution: 0,
      targetNestEgg,
      projectedNestEgg: currentProjection,
      yearsToRetirement,
      isAchievable: true,
    }
  }

  const projectWith = (monthlyContribution: number) =>
    projectFinalSavings(
      safeCurrentSavings,
      monthlyContribution,
      yearsToRetirement,
      safeEscalation,
      netReturn,
      compoundingMethod,
    )

  // Final value of R1/month. Zero with no years left to contribute, in which case nothing
  // the user pays in can help: report the goal as unachievable, never as "on track".
  const valueOfOneRand = projectFinalSavings(
    0,
    1,
    yearsToRetirement,
    safeEscalation,
    netReturn,
    compoundingMethod,
  )
  const exact = valueOfOneRand > 0 ? (targetNestEgg - currentProjection) / valueOfOneRand : Infinity
  if (exact > MAX_MONETARY_AMOUNT) {
    return {
      optimalMonthlyContribution: 0,
      targetNestEgg,
      projectedNestEgg: currentProjection,
      yearsToRetirement,
      isAchievable: false,
    }
  }

  // The small tolerance keeps rounding noise (R3,000.0000001) from costing a whole step
  let optimalMonthlyContribution =
    Math.max(1, Math.ceil(exact / CONTRIBUTION_STEP - 1e-9)) * CONTRIBUTION_STEP
  if (projectWith(optimalMonthlyContribution) < targetNestEgg) {
    optimalMonthlyContribution += CONTRIBUTION_STEP
  }

  return {
    optimalMonthlyContribution,
    targetNestEgg,
    projectedNestEgg: projectWith(optimalMonthlyContribution),
    yearsToRetirement,
    isAchievable: true,
  }
}
