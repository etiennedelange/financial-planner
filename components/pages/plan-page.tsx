"use client"

import { AssumptionsForm } from "@/components/inputs/assumptions-form"
import { DrawdownStrategyForm } from "@/components/inputs/drawdown-strategy-form"
import { PersonalInfoForm } from "@/components/inputs/personal-info-form"
import { RetirementGoalsForm } from "@/components/inputs/retirement-goals-form"
import { selectCommutableBalanceAtRetirement } from "@/lib/calculations/projection-engine"
import { useCalculatorStore } from "@/lib/store/calculator-store"
import type { ProjectionResult } from "@/types"

interface PlanPageProps {
  projection: ProjectionResult | null
  displayMode: "nominal" | "real"
}

export function PlanPage({ projection, displayMode }: PlanPageProps) {
  const accounts = useCalculatorStore((s) => s.accounts)
  return (
    <div className="space-y-6">
      <PersonalInfoForm />
      <RetirementGoalsForm />
      <AssumptionsForm />
      <DrawdownStrategyForm
        commutableBalance={
          projection ? selectCommutableBalanceAtRetirement(projection, accounts) : undefined
        }
        displayMode={displayMode}
      />
    </div>
  )
}
