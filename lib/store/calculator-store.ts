"use client"

import { SA_DEFAULTS, SA_DEFAULTS_DISPLAY } from "@/lib/constants/defaults"
import { SA_TAX_LIMITS } from "@/lib/constants/limits"
import { DRAWDOWN_STRATEGY_LABELS } from "@/types"
import type {
  Account,
  DrawdownConfig,
  MarketAssumptions,
  PersonalInfo,
  RetirementGoals,
} from "@/types"
import { create } from "zustand"
import { persist } from "zustand/middleware"
import { createGatedPersistStorage } from "@/lib/store/persist-gate"
import { clampMonetaryAmount } from "@/lib/utils/monetary"
import { sanitizeAssumptionRate } from "@/lib/utils/assumption-rates"
import { clampNumber, sanitizeAges } from "@/lib/utils/plan-ranges"

export const CALCULATOR_STORAGE_KEY = "financial-planner-storage"

// See persist-gate.ts: writes are held back until the first rehydrate() settles,
// so an early set() can never clobber the user's saved plan with the defaults.
type PersistedCalculatorState = {
  personalInfo: PersonalInfo
  assumptions: MarketAssumptions
  retirementGoals: RetirementGoals
  drawdownConfig: DrawdownConfig
  displayMode: "nominal" | "real"
  accounts: Account[]
}
const storage = createGatedPersistStorage<PersistedCalculatorState>()

export interface CalculatorState {
  accounts: Account[]
  personalInfo: PersonalInfo
  retirementGoals: RetirementGoals
  assumptions: MarketAssumptions
  drawdownConfig: DrawdownConfig
  displayMode: "nominal" | "real"

  addAccount: (account: Account) => void
  seedAccounts: (accounts: Omit<Account, "id">[]) => void
  updateAccount: (id: string, account: Partial<Account>) => void
  removeAccount: (id: string) => void
  setPersonalInfo: (info: Partial<PersonalInfo>) => void
  setRetirementGoals: (goals: Partial<RetirementGoals>) => void
  setAssumptions: (assumptions: Partial<MarketAssumptions>) => void
  setDrawdownConfig: (config: Partial<DrawdownConfig>) => void
  setDisplayMode: (mode: "nominal" | "real") => void
  resetToDefaults: () => void
  loadPlan: (plan: {
    personalInfo: PersonalInfo
    retirementGoals: RetirementGoals
    assumptions: MarketAssumptions
    drawdownConfig: DrawdownConfig
    displayMode: "nominal" | "real"
    accounts: Account[]
  }) => void
}

const defaultSettings = {
  personalInfo: {
    currentAge: SA_DEFAULTS.defaultCurrentAge,
    retirementAge: SA_DEFAULTS.defaultRetirementAge,
    lifeExpectancy: SA_DEFAULTS.lifeExpectancy,
    annualIncome: 600000,
  } as PersonalInfo,
  retirementGoals: {
    desiredMonthlyIncome: 30000,
    inflationRate: SA_DEFAULTS_DISPLAY.inflation,
  } as RetirementGoals,
  assumptions: {
    equityReturn: SA_DEFAULTS_DISPLAY.equityReturn,
    bondReturn: SA_DEFAULTS_DISPLAY.bondReturn,
    cashReturn: SA_DEFAULTS_DISPLAY.cashReturn,
    equityVolatility: SA_DEFAULTS_DISPLAY.equityVolatility,
    bondVolatility: SA_DEFAULTS_DISPLAY.bondVolatility,
    inflationRate: SA_DEFAULTS_DISPLAY.inflation,
    compoundingMethod: "nominal" as const,
    taxThresholdRelief: "historical" as const,
  } as MarketAssumptions,
  drawdownConfig: {
    strategy: "fixed_percentage" as const,
    initialWithdrawalRate: SA_DEFAULTS_DISPLAY.safeWithdrawalRate,
    minimumWithdrawal: 15000,
    maximumWithdrawal: 60000,
    lumpSumPercentage: 0,
    // Standard Guyton-Klinger guardrail bands (20% above/below the target rate)
    upperGuardrail: 20,
    lowerGuardrail: 20,
  } as DrawdownConfig,
  displayMode: "nominal" as const,
}

type PlanShape = Pick<
  CalculatorState,
  "personalInfo" | "retirementGoals" | "assumptions" | "drawdownConfig" | "accounts"
> &
  Partial<Pick<CalculatorState, "displayMode">>

/**
 * Clamps/sanitises a plan loaded from anywhere untrusted — an older persisted
 * payload (migrate) or an imported backup file (plan-io). Idempotent. Exported so
 * both callers share ONE implementation instead of drifting apart.
 */
export function sanitizePlan<T extends Partial<PlanShape>>(s: T) {
  const defaults = defaultSettings.assumptions
  const assumptions = s.assumptions ?? defaults
  const drawdownDefaults = defaultSettings.drawdownConfig
  const drawdown = s.drawdownConfig
  // The legacy goal was removed on 2026-12-26 (no calculation ever used it). Older saved
  // plans and backups still carry it, so drop it here.
  const { legacyAmount: _removed, ...currentGoals } = (s.retirementGoals ??
    {}) as Partial<RetirementGoals> & { legacyAmount?: unknown }
  // One inflation rate drives the whole plan; the form writes it to both places. A file
  // where they differ would project at one rate and print at the other, so the goal's rate
  // (the one the engine uses) wins.
  const inflationRate = sanitizeAssumptionRate(
    s.retirementGoals?.inflationRate ?? assumptions.inflationRate,
    "inflationRate",
    defaults.inflationRate,
  )
  return {
    ...s,
    displayMode: s.displayMode === "real" ? ("real" as const) : ("nominal" as const),
    assumptions: {
      ...assumptions,
      equityReturn: sanitizeAssumptionRate(
        assumptions.equityReturn,
        "equityReturn",
        defaults.equityReturn,
      ),
      bondReturn: sanitizeAssumptionRate(assumptions.bondReturn, "bondReturn", defaults.bondReturn),
      cashReturn: sanitizeAssumptionRate(assumptions.cashReturn, "cashReturn", defaults.cashReturn),
      equityVolatility: clampNumber(assumptions.equityVolatility, 0, 40, defaults.equityVolatility),
      bondVolatility: clampNumber(assumptions.bondVolatility, 0, 40, defaults.bondVolatility),
      inflationRate,
      compoundingMethod:
        assumptions.compoundingMethod === "compound" ? ("compound" as const) : ("nominal" as const),
    },
    personalInfo: {
      ...s.personalInfo,
      ...sanitizeAges(s.personalInfo ?? {}, defaultSettings.personalInfo),
      annualIncome: clampMonetaryAmount(s.personalInfo?.annualIncome ?? 0),
    },
    retirementGoals: {
      ...currentGoals,
      inflationRate,
      desiredMonthlyIncome: clampMonetaryAmount(s.retirementGoals?.desiredMonthlyIncome ?? 0),
    },
    drawdownConfig: {
      ...drawdown,
      strategy:
        drawdown?.strategy && Object.hasOwn(DRAWDOWN_STRATEGY_LABELS, drawdown.strategy)
          ? drawdown.strategy
          : drawdownDefaults.strategy,
      initialWithdrawalRate: clampNumber(
        drawdown?.initialWithdrawalRate,
        2,
        8,
        drawdownDefaults.initialWithdrawalRate,
      ),
      lumpSumPercentage: clampNumber(
        drawdown?.lumpSumPercentage,
        0,
        SA_TAX_LIMITS.maxLumpSumCommutationPercentage,
        drawdownDefaults.lumpSumPercentage,
      ),
      medicalAidDependants:
        drawdown?.medicalAidDependants == null
          ? undefined
          : Math.round(clampNumber(drawdown.medicalAidDependants, 0, 10, 0)),
      upperGuardrail: clampNumber(
        drawdown?.upperGuardrail,
        5,
        50,
        drawdownDefaults.upperGuardrail!,
      ),
      lowerGuardrail: clampNumber(
        drawdown?.lowerGuardrail,
        5,
        50,
        drawdownDefaults.lowerGuardrail!,
      ),
      minimumWithdrawal: clampMonetaryAmount(s.drawdownConfig?.minimumWithdrawal ?? 0),
      maximumWithdrawal: clampMonetaryAmount(s.drawdownConfig?.maximumWithdrawal ?? 0),
      monthlyMedicalAid:
        s.drawdownConfig?.monthlyMedicalAid == null
          ? undefined
          : clampMonetaryAmount(s.drawdownConfig.monthlyMedicalAid),
    },
    accounts: (s.accounts ?? []).map((a) => ({
      ...a,
      currentBalance: clampMonetaryAmount(a.currentBalance ?? 0),
      monthlyContribution: clampMonetaryAmount(a.monthlyContribution ?? 0),
      expectedReturn: clampNumber(a.expectedReturn, 0, 30, SA_DEFAULTS.defaultExpectedReturn),
      annualFees: clampNumber(a.annualFees, 0, 5, SA_DEFAULTS.defaultAnnualFees),
      contributionEscalation: clampNumber(
        a.contributionEscalation,
        0,
        20,
        SA_DEFAULTS.defaultContributionEscalation,
      ),
      tfsaContributionsToDate:
        a.tfsaContributionsToDate == null
          ? undefined
          : clampMonetaryAmount(a.tfsaContributionsToDate),
    })),
  }
}

const initialState = {
  accounts: [] as Account[],
  ...defaultSettings,
}

export const useCalculatorStore = create<CalculatorState>()(
  persist(
    (set) => ({
      ...initialState,

      addAccount: (account) => set((state) => ({ accounts: [...state.accounts, account] })),

      seedAccounts: (accounts) =>
        set({ accounts: accounts.map((account) => ({ ...account, id: crypto.randomUUID() })) }),

      updateAccount: (id, updates) =>
        set((state) => ({
          accounts: state.accounts.map((acc) => (acc.id === id ? { ...acc, ...updates } : acc)),
        })),

      removeAccount: (id) =>
        set((state) => ({ accounts: state.accounts.filter((acc) => acc.id !== id) })),

      setPersonalInfo: (info) =>
        set((state) => ({ personalInfo: { ...state.personalInfo, ...info } })),

      setRetirementGoals: (goals) =>
        set((state) => ({ retirementGoals: { ...state.retirementGoals, ...goals } })),

      setAssumptions: (assumptions) =>
        set((state) => ({ assumptions: { ...state.assumptions, ...assumptions } })),

      setDrawdownConfig: (config) =>
        set((state) => ({ drawdownConfig: { ...state.drawdownConfig, ...config } })),

      setDisplayMode: (mode) => set({ displayMode: mode }),

      resetToDefaults: () => set({ ...initialState }),

      loadPlan: (plan) =>
        set({
          personalInfo: plan.personalInfo,
          retirementGoals: plan.retirementGoals,
          assumptions: plan.assumptions,
          drawdownConfig: plan.drawdownConfig,
          displayMode: plan.displayMode,
          accounts: plan.accounts,
        }),
    }),
    {
      name: CALCULATOR_STORAGE_KEY,
      storage,
      skipHydration: true,
      // v5: ages, withdrawal settings and account rates are range-checked too. Backups
      // imported before that could hold values that break the engines (see plan-ranges.ts);
      // re-running the migration repairs any already saved.
      // v4: the scenario machinery is gone. A v3 payload still carries
      // `activeScenarioId`; zustand's default merge would resurrect it as a stray
      // key on the live state, so migrate drops it.
      version: 5,
      // Sanitize monetary fields persisted before the input bounds fix (R1 trillion
      // cap): stale absurd values are clamped on rehydrate so they can neither break
      // layout nor poison calculations. Version 1 data predates the cap.
      // Version 2 data may hold invalid Market Assumptions rates: before the form
      // validated (issue #34) a cleared field persisted as null and any typed value was
      // stored. Those are reset to the defaults. Every step is idempotent, so the whole
      // function runs for any older version.
      onRehydrateStorage: () => () => storage?.release(),
      migrate: (persistedState) => {
        const { activeScenarioId: _legacyScenarioId, ...s } =
          persistedState as Partial<PlanShape> & {
            activeScenarioId?: unknown
          }
        return sanitizePlan(s) as PersistedCalculatorState
      },
      partialize: (state): PersistedCalculatorState => ({
        personalInfo: state.personalInfo,
        assumptions: state.assumptions,
        retirementGoals: state.retirementGoals,
        drawdownConfig: state.drawdownConfig,
        displayMode: state.displayMode,
        accounts: state.accounts,
      }),
    },
  ),
)
