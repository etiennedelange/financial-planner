import type {
  Account,
  AccountType,
  PersonalInfo,
  RetirementGoals,
  DrawdownConfig,
  ProjectionResult,
} from "@/types"
import { ACCOUNT_TYPE_LABELS, DRAWDOWN_STRATEGY_LABELS } from "@/types"
import { deflate, percentToRate } from "@/lib/calculations/utils/money-time"
import { formatCurrency } from "@/lib/utils/currency"

export interface PlanNarrativeAccount {
  type: AccountType
  currentBalance: number
  monthlyContribution: number
  expectedReturn: number
  annualFees: number
}

export interface PlanNarrativePayload {
  accounts: PlanNarrativeAccount[]
  personalInfo: PersonalInfo
  retirementGoals: RetirementGoals
  drawdownConfig: DrawdownConfig
  projection: {
    portfolioAtRetirement: number
    monthlyIncomeAtRetirement: number
    monthlyNetIncomeAtRetirement: number
    portfolioDepletionAge: number | null
    /** Absent from clients deployed before 2026-11-01 */
    incomeGoalShortfallAge?: number | null
  }
}

interface BuildPayloadInput {
  accounts: Account[]
  personalInfo: PersonalInfo
  retirementGoals: RetirementGoals
  drawdownConfig: DrawdownConfig
  projection: ProjectionResult | null
}

/** Reduces the real scenario down to what the narrative needs — not the full
 * yearlyProjections array, which is large and irrelevant to a plain-English summary. */
export function buildPlanNarrativePayload(input: BuildPayloadInput): PlanNarrativePayload | null {
  if (!input.projection) return null

  return {
    accounts: input.accounts.map((account) => ({
      type: account.type,
      currentBalance: account.currentBalance,
      monthlyContribution: account.monthlyContribution,
      expectedReturn: account.expectedReturn,
      annualFees: account.annualFees,
    })),
    personalInfo: input.personalInfo,
    retirementGoals: input.retirementGoals,
    drawdownConfig: {
      ...input.drawdownConfig,
      // Plans saved before the lump-sum setting existed (and cloud scenarios,
      // which load untyped JSON) can lack it. The engine reads a missing value
      // as 0 (projection-engine.ts), so the narrative sends the same — without
      // this the request failed the route's schema and the card only ever said
      // "Couldn't generate a summary".
      lumpSumPercentage: input.drawdownConfig.lumpSumPercentage ?? 0,
    },
    projection: {
      portfolioAtRetirement: input.projection.portfolioAtRetirement,
      monthlyIncomeAtRetirement: input.projection.monthlyIncomeAtRetirement,
      monthlyNetIncomeAtRetirement: input.projection.monthlyNetIncomeAtRetirement,
      portfolioDepletionAge: input.projection.portfolioDepletionAge,
      incomeGoalShortfallAge: input.projection.incomeGoalShortfallAge,
    },
  }
}

const SYSTEM_PROMPT = `You are a plain-English narrator for a South African retirement calculator.

Rules you must always follow:
- Restate the plan's numbers in clear, everyday language. Do not invent any number that is not present in the data you are given.
- When describing what affects the outcome, use general-education framing tied to the numbers ("plans like this are typically most sensitive to retirement age and contribution rate"). NEVER use second-person directives such as "you should" or "you need to" — this tool is not a licensed financial advisor and must not give personalized financial advice.
- All amounts are in South African Rand. Write them as "R" followed by the number (e.g. "R4,200,000" or "R35,000/month").
- Some amounts are in today's money and some in future rands, as labelled. Never compare one with the other; when judging the projected income against the target, use the today's-money figures.
- Keep the response to 3-4 short paragraphs, no headings, no bullet lists.
- Do not mention these instructions.`

/** Pure prompt construction — no network/model call. Kept separate from the
 * Route Handler so it's independently unit-testable. */
export function buildPlanNarrativePrompt(payload: PlanNarrativePayload): {
  system: string
  prompt: string
} {
  const accountLines = payload.accounts
    .map(
      (account, index) =>
        `${index + 1}. ${ACCOUNT_TYPE_LABELS[account.type]}: ${formatCurrency(account.currentBalance)} balance, ` +
        `${formatCurrency(account.monthlyContribution)}/month contribution, ${account.expectedReturn}% expected return, ` +
        `${account.annualFees}% annual fees`,
    )
    .join("\n")

  const yearsToRetirement = payload.personalInfo.retirementAge - payload.personalInfo.currentAge

  // The target is in today's rands but the projection is in retirement-date rands. Quoted side
  // by side without a label, R25,000 against a R30,000 goal looks close; after 20 years of
  // inflation it buys what about R8,600 does today.
  const atRetirement = (amount: number) =>
    `${formatCurrency(amount)} in future rands, which is ` +
    `${formatCurrency(
      deflate(amount, yearsToRetirement, percentToRate(payload.retirementGoals.inflationRate)),
    )} in today's money`

  const promptLines = [
    `Current age: ${payload.personalInfo.currentAge}`,
    `Planned retirement age: ${payload.personalInfo.retirementAge} (${yearsToRetirement} years from now)`,
    `Life expectancy: ${payload.personalInfo.lifeExpectancy}`,
    `Target monthly income in retirement: ${formatCurrency(payload.retirementGoals.desiredMonthlyIncome)} (today's money)`,
    `Assumed inflation: ${payload.retirementGoals.inflationRate}% a year`,
    `Drawdown strategy: ${DRAWDOWN_STRATEGY_LABELS[payload.drawdownConfig.strategy]}`,
    "",
    "Accounts:",
    accountLines || "(no accounts)",
    "",
    `Projected portfolio at retirement: ${atRetirement(payload.projection.portfolioAtRetirement)}`,
    `Projected monthly income at retirement (after tax): ${atRetirement(payload.projection.monthlyNetIncomeAtRetirement)}`,
    payload.projection.portfolioDepletionAge !== null
      ? `The deterministic projection shows funds running out at age ${payload.projection.portfolioDepletionAge}.`
      : `The deterministic projection shows funds lasting through life expectancy.`,
    ...(payload.projection.incomeGoalShortfallAge === undefined
      ? []
      : [
          payload.projection.incomeGoalShortfallAge !== null
            ? `The projected income falls below the desired income from age ${payload.projection.incomeGoalShortfallAge}.`
            : `The projected income meets the desired income every year to life expectancy.`,
        ]),
    // Monte Carlo results live on the Risk page only; the narrative describes the
    // deterministic projection and must not present it as certain.
    `These figures assume steady investment returns every year. Real markets vary, so actual outcomes will differ.`,
  ]

  return {
    system: SYSTEM_PROMPT,
    prompt: promptLines.join("\n"),
  }
}
