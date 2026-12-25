import { describe, expect, it } from "vite-plus/test"
import type { Account } from "@/types"
import { calculateProjection } from "../projection-engine"
import { escalate } from "./money-time"
import { sumLifetime } from "./lifetime-total"

const ra: Account = {
  id: "ra",
  name: "RA",
  provider: "",
  type: "retirement_annuity",
  currentBalance: 2_000_000,
  monthlyContribution: 10_000,
  expectedReturn: 10,
  annualFees: 1,
  contributionEscalation: 6,
}

describe("sumLifetime", () => {
  describe("Critical SA scenarios", () => {
    const projection = calculateProjection(
      [ra],
      { currentAge: 40, retirementAge: 65, lifeExpectancy: 90, annualIncome: 900_000 },
      { desiredMonthlyIncome: 30_000, inflationRate: 5.5, legacyAmount: 0 },
      {
        strategy: "fixed_percentage",
        initialWithdrawalRate: 5,
        minimumWithdrawal: 0,
        maximumWithdrawal: 1e9,
        lumpSumPercentage: 0,
        monthlyMedicalAid: 4000,
      },
    )
    const basis = { currentAge: 40, inflationRate: 0.055 }

    it("matches the engine's nominal lifetime totals", () => {
      const rows = projection.yearlyProjections
      expect(
        sumLifetime(rows, (r) => r.incomeTax, { ...basis, displayMode: "nominal" }),
      ).toBeCloseTo(projection.totalLifetimeIncomeTax, 4)
      expect(
        sumLifetime(rows, (r) => r.medicalAidContribution, { ...basis, displayMode: "nominal" }),
      ).toBeCloseTo(projection.totalMedicalAidContributions, 4)
    })

    it("is well below the nominal total deflated only to retirement", () => {
      const real = sumLifetime(projection.yearlyProjections, (r) => r.incomeTax, {
        ...basis,
        displayMode: "real",
      })
      const deflatedOnce = projection.totalLifetimeIncomeTax / escalate(1, 25, 0.055)
      expect(real).toBeGreaterThan(0)
      expect(real).toBeLessThan(deflatedOnce * 0.7)
    })
  })

  describe("Edge cases", () => {
    const rows = [50, 51, 52].map((age) => ({ age, amount: escalate(100, age - 50, 0.06) }))

    it("an amount that only keeps up with inflation sums to years × today's amount", () => {
      const real = { displayMode: "real" as const, currentAge: 50, inflationRate: 0.06 }
      expect(sumLifetime(rows, (r) => r.amount, real)).toBeCloseTo(300, 8)
    })

    it("both bases agree at 0% inflation, and no rows sum to zero", () => {
      const zero = { currentAge: 50, inflationRate: 0 }
      expect(sumLifetime(rows, (r) => r.amount, { ...zero, displayMode: "real" })).toBe(
        sumLifetime(rows, (r) => r.amount, { ...zero, displayMode: "nominal" }),
      )
      expect(
        sumLifetime([] as typeof rows, (r) => r.amount, { ...zero, displayMode: "real" }),
      ).toBe(0)
    })
  })
})
