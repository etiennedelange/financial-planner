import { SA_DEFAULTS } from "@/lib/constants/defaults"
import { escalate } from "./utils/money-time"

interface MedicalCostParams {
  currentAge: number
  retirementAge: number
  lifeExpectancy: number
  currentMedicalCostMonthly?: number // Optional override for current medical aid cost
  generalInflation?: number // decimal
  medicalInflation?: number // decimal
}

interface YearlyMedicalCost {
  age: number
  yearInRetirement: number
  monthlyMedicalCost: number
  annualMedicalCost: number
  cumulativeMedicalCost: number
}

interface MedicalCostProjection {
  yearlyBreakdown: YearlyMedicalCost[]
  totalMedicalCostInRetirement: number
  averageMonthlyMedicalCost: number
  medicalCostAtRetirement: number
  /**
   * Null when the plan has no retirement year at that age (retiring later, or a shorter life
   * expectancy). These used to hold a cost from some OTHER age, which was then labelled "at
   * age 75" and deflated as if it were.
   */
  medicalCostAt75: number | null
  medicalCostAt85: number | null
  percentageOfExpenses: {
    atRetirement: number
    at75: number
    at85: number
  }
}

/**
 * Calculate projected medical costs throughout retirement
 * Takes into account:
 * 1. Medical inflation (typically 9% in SA vs 5.5% general inflation)
 * 2. Age-related cost increases (medical costs increase with age)
 * 3. Cumulative lifetime medical expenses in retirement
 */
export function projectMedicalCosts(params: MedicalCostParams): MedicalCostProjection {
  const {
    currentAge,
    retirementAge,
    lifeExpectancy,
    currentMedicalCostMonthly = SA_DEFAULTS.baseMedicalCostMonthly,
    generalInflation = SA_DEFAULTS.inflation,
    medicalInflation = SA_DEFAULTS.medicalInflation,
  } = params

  const yearsToRetirement = retirementAge - currentAge
  const yearsInRetirement = lifeExpectancy - retirementAge

  // Calculate medical cost at retirement (inflated from today)
  const medicalCostAtRetirementMonthly = escalate(
    currentMedicalCostMonthly,
    yearsToRetirement,
    medicalInflation,
  )

  const yearlyBreakdown: YearlyMedicalCost[] = []
  let cumulativeCost = 0

  for (let year = 0; year < yearsInRetirement; year++) {
    const age = retirementAge + year

    // Base medical cost increases with medical inflation
    const baseCost = escalate(medicalCostAtRetirementMonthly, year, medicalInflation)

    // Additional age-related increase (medical needs grow with age)
    const ageMultiplier = 1 + SA_DEFAULTS.medicalCostGrowthAge * year
    const monthlyMedicalCost = baseCost * ageMultiplier

    const annualMedicalCost = monthlyMedicalCost * 12
    cumulativeCost += annualMedicalCost

    yearlyBreakdown.push({
      age,
      yearInRetirement: year + 1,
      monthlyMedicalCost,
      annualMedicalCost,
      cumulativeMedicalCost: cumulativeCost,
    })
  }

  const costAtAge = (age: number) =>
    yearlyBreakdown.find((y) => y.age === age)?.monthlyMedicalCost ?? null

  const averageMonthlyMedicalCost =
    yearlyBreakdown.length > 0
      ? yearlyBreakdown.reduce((sum, y) => sum + y.monthlyMedicalCost, 0) / yearlyBreakdown.length
      : 0

  return {
    yearlyBreakdown,
    totalMedicalCostInRetirement: cumulativeCost,
    averageMonthlyMedicalCost,
    medicalCostAtRetirement: medicalCostAtRetirementMonthly,
    medicalCostAt75: costAtAge(75),
    medicalCostAt85: costAtAge(85),
    percentageOfExpenses: {
      atRetirement: 0, // Will be calculated by caller with actual expenses
      at75: 0,
      at85: 0,
    },
  }
}

/**
 * Calculate what percentage of retirement expenses medical costs represent
 */
export function calculateMedicalPercentage(
  medicalCostMonthly: number,
  totalMonthlyExpenses: number,
): number {
  if (totalMonthlyExpenses <= 0) return 0
  return (medicalCostMonthly / totalMonthlyExpenses) * 100
}

/**
 * Calculate the additional savings needed to cover medical inflation premium
 * (the difference between medical inflation and general inflation)
 */
export function calculateMedicalInflationPremium(params: {
  retirementAge: number
  lifeExpectancy: number
  baseMedicalCostMonthly: number
  generalInflation: number
  medicalInflation: number
}): number {
  const {
    retirementAge,
    lifeExpectancy,
    baseMedicalCostMonthly,
    generalInflation,
    medicalInflation,
  } = params

  const yearsInRetirement = lifeExpectancy - retirementAge
  let totalAtMedicalInflation = 0
  let totalAtGeneralInflation = 0

  for (let year = 0; year < yearsInRetirement; year++) {
    const ageMultiplier = 1 + SA_DEFAULTS.medicalCostGrowthAge * year

    // Cost with medical inflation
    const costMedical =
      escalate(baseMedicalCostMonthly, year, medicalInflation) * ageMultiplier * 12
    totalAtMedicalInflation += costMedical

    // Cost with general inflation
    const costGeneral =
      escalate(baseMedicalCostMonthly, year, generalInflation) * ageMultiplier * 12
    totalAtGeneralInflation += costGeneral
  }

  // The premium is the additional amount needed due to higher medical inflation
  return totalAtMedicalInflation - totalAtGeneralInflation
}
