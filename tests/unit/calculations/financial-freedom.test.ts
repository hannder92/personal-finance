import { describe, expect, it } from 'vitest'
import { calcFinancialFreedom } from '@/lib/calculations/financial-freedom'
import { MAX_SIMULATION_MONTHS } from '@/lib/calculations/prepayment'

describe('lib/calculations/financial-freedom', () => {
  it('TC-U-002 (AC-5.1–AC-5.4): living expense, target, months to FIRE', () => {
    const result = calcFinancialFreedom({
      monthlyLivingExpense: 4_000_000,
      liquidAssets: 50_000_000,
      monthlyFeasibleSavings: 5_000_000,
    })
    expect(result.monthlyLivingExpense).toBe(4_000_000)
    expect(result.liquidAssets).toBe(50_000_000)
    expect(result.targetPatrimony).toBe(4_000_000 * 12 * 25)
    expect(result.monthsToTarget).toBe(Math.ceil((4_000_000 * 12 * 25 - 50_000_000) / 5_000_000))
    expect(result.targetReached).toBe(false)
  })

  it('TC-U-002 (AC-5.4): target already reached', () => {
    const target = 4_000_000 * 12 * 25
    const result = calcFinancialFreedom({
      monthlyLivingExpense: 4_000_000,
      liquidAssets: target,
      monthlyFeasibleSavings: 500_000,
    })
    expect(result.targetReached).toBe(true)
    expect(result.monthsToTarget).toBeNull()
  })

  it('does not mark targetReached when monthlyLivingExpense is 0 (no target yet)', () => {
    for (const liquidAssets of [0, 10_000_000]) {
      const result = calcFinancialFreedom({
        monthlyLivingExpense: 0,
        liquidAssets,
        monthlyFeasibleSavings: 1_000_000,
      })
      expect(result.targetPatrimony).toBe(0)
      expect(result.progressPercent).toBe(0)
      expect(result.targetReached).toBe(false)
      expect(result.targetUnreachable).toBe(false)
      expect(result.monthsToTarget).toBeNull()
      expect(result.requiredMonthlyForDesired).toBe(0)
      expect(result.currentSavingsSuffices).toBe(false)
    }
  })

  it('rate 0 (explicit) matches the plain division exactly', () => {
    const cases = [
      { living: 4_000_000, liquid: 50_000_000, saving: 5_000_000 },
      { living: 4_000_000, liquid: 50_000_000, saving: 500_000 }, // 2,300 months → capped
      { living: 2_500_000, liquid: 0, saving: 1_234_567 },
      { living: 1_000_000, liquid: 299_000_000, saving: 3 },
    ]
    for (const c of cases) {
      const target = c.living * 12 * 25
      const result = calcFinancialFreedom({
        monthlyLivingExpense: c.living,
        liquidAssets: c.liquid,
        monthlyFeasibleSavings: c.saving,
        annualReturnPercent: 0,
      })
      const expected = Math.ceil((target - c.liquid) / c.saving)
      if (expected > MAX_SIMULATION_MONTHS) {
        expect(result.targetUnreachable).toBe(true)
      } else {
        expect(result.monthsToTarget).toBe(expected)
        expect(result.targetUnreachable).toBe(false)
      }
    }
  })

  it('returns the unreachable state for 283,322/month against a 1.83B target', () => {
    const result = calcFinancialFreedom({
      monthlyLivingExpense: 6_100_000, // 6.1M × 12 × 25 = 1.83B
      liquidAssets: 0,
      monthlyFeasibleSavings: 283_322,
    })
    expect(result.targetPatrimony).toBe(1_830_000_000)
    expect(result.targetReached).toBe(false)
    expect(result.targetUnreachable).toBe(true)
    expect(result.monthsToTarget).toBeNull()
  })

  it('a horizon of exactly MAX_SIMULATION_MONTHS is still reachable', () => {
    const result = calcFinancialFreedom({
      monthlyLivingExpense: 1_000_000, // target 300M
      liquidAssets: 0,
      monthlyFeasibleSavings: 500_000, // 300M / 500K = 600
    })
    expect(result.monthsToTarget).toBe(MAX_SIMULATION_MONTHS)
    expect(result.targetUnreachable).toBe(false)
  })

  it('compounds monthly at the projection rate (checked against the annuity future value)', () => {
    // 12% TEA → r = 1.12^(1/12) − 1. FV of 1M at month-end: 1M × ((1+r)^n − 1) / r.
    // Computed independently: FV(70) ≈ 98,736,561 < 100M ≤ FV(71) ≈ 100,673,452.
    const result = calcFinancialFreedom({
      monthlyLivingExpense: 100_000_000 / 300, // target exactly 100M
      liquidAssets: 0,
      monthlyFeasibleSavings: 1_000_000,
      annualReturnPercent: 12,
    })
    expect(result.monthsToTarget).toBe(71)
    const r = Math.pow(1.12, 1 / 12) - 1
    const fv = (n: number) => (1_000_000 * (Math.pow(1 + r, n) - 1)) / r
    expect(fv(70)).toBeCloseTo(98_736_560.94, 1)
    expect(fv(71)).toBeCloseTo(100_673_451.72, 1)
  })

  it('compounding also grows the starting liquid balance', () => {
    const result = calcFinancialFreedom({
      monthlyLivingExpense: 100_000_000 / 300,
      liquidAssets: 20_000_000,
      monthlyFeasibleSavings: 1_000_000,
      annualReturnPercent: 12,
    })
    // Month-by-month simulation (balance × (1+r) + 1M) crosses 100M at month 53.
    expect(result.monthsToTarget).toBe(53)
  })

  it('a positive rate can bring an unreachable horizon back under the cap', () => {
    const result = calcFinancialFreedom({
      monthlyLivingExpense: 6_100_000,
      liquidAssets: 0,
      monthlyFeasibleSavings: 283_322,
      annualReturnPercent: 10,
    })
    expect(result.targetUnreachable).toBe(false)
    expect(result.monthsToTarget).toBe(499)
  })

  it('without feasible saving there is no horizon even with a rate', () => {
    const result = calcFinancialFreedom({
      monthlyLivingExpense: 4_000_000,
      liquidAssets: 50_000_000,
      monthlyFeasibleSavings: 0,
      annualReturnPercent: 10,
    })
    expect(result.monthsToTarget).toBeNull()
    expect(result.targetUnreachable).toBe(false)
  })
})

describe('calcFinancialFreedom — 50-year cap with assumptions', () => {
  it('caps the no-return comparison too, so the benefit never claims centuries', () => {
    const r = calcFinancialFreedom({
      monthlyLivingExpense: 6_100_000,
      liquidAssets: 0,
      monthlyFeasibleSavings: 283_322,
      annualReturnPercent: 10,
    })
    expect(r.monthsToTarget).toBe(499)
    expect(r.monthsWithoutReturn).toBeNull()
  })

  it('inflation alone can push a reachable target past the cap', () => {
    const base = { monthlyLivingExpense: 4_000_000, liquidAssets: 50_000_000 }
    const saving = { monthlyFeasibleSavings: 2_000_000 }
    expect(calcFinancialFreedom({ ...base, ...saving }).monthsToTarget).toBe(575)
    const inflated = calcFinancialFreedom({ ...base, ...saving, inflationPercent: 5 })
    expect(inflated.monthsToTarget).toBeNull()
    expect(inflated.targetUnreachable).toBe(true)
    expect(inflated.requiredMonthlyForDesired).toBeGreaterThan(0)
  })
})

// Feature: 20261002-proyecciones-reales · T-003
describe('lib/calculations/financial-freedom — real projections', () => {
  const base = {
    monthlyLivingExpense: 4_000_000,
    liquidAssets: 50_000_000,
    monthlyFeasibleSavings: 2_000_000,
  }
  const assumptions = { annualReturnPercent: 9, inflationPercent: 5, withdrawalRatePercent: 4 }

  it('TC-U-010 (AC-2.1): capital needed follows the withdrawal rate', () => {
    expect(calcFinancialFreedom({ ...base, withdrawalRatePercent: 4 }).targetPatrimony).toBe(
      1_200_000_000
    )
    expect(
      Math.round(calcFinancialFreedom({ ...base, withdrawalRatePercent: 3.5 }).targetPatrimony)
    ).toBe(1_371_428_571)
  })

  it('TC-U-011 (AC-2.2): months with return and inflation; neutral equals legacy', () => {
    expect(calcFinancialFreedom({ ...base, ...assumptions }).monthsToTarget).toBe(430)
    expect(calcFinancialFreedom(base).monthsToTarget).toBe(575)
  })

  it('TC-U-012 (AC-2.3): required monthly for the desired horizon', () => {
    const r20 = calcFinancialFreedom({ ...base, ...assumptions, desiredYears: 20 })
    expect(Math.round(r20.requiredMonthlyForDesired)).toBe(4_545_244)
    expect(r20.currentSavingsSuffices).toBe(false)
    const r10 = calcFinancialFreedom({ ...base, ...assumptions, desiredYears: 10 })
    expect(Math.round(r10.requiredMonthlyForDesired)).toBe(9_679_098)
    const rich = calcFinancialFreedom({
      ...base,
      ...assumptions,
      monthlyFeasibleSavings: 5_000_000,
    })
    expect(rich.currentSavingsSuffices).toBe(true)
  })

  it('TC-U-013 (AC-2.4): months without return for the benefit comparison', () => {
    const r = calcFinancialFreedom({ ...base, ...assumptions })
    expect(r.monthsWithoutReturn).toBeNull()
    const noInflation = calcFinancialFreedom({
      ...base,
      annualReturnPercent: 9,
      inflationPercent: 0,
    })
    expect(noInflation.monthsToTarget).toBe(210)
    expect(noInflation.monthsWithoutReturn).toBe(575)
  })

  it('TC-U-014 (AC-2.6): unreachable without return when inflation outpaces savings', () => {
    const r = calcFinancialFreedom({ ...base, annualReturnPercent: 0, inflationPercent: 5 })
    expect(r.monthsToTarget).toBeNull()
    expect(r.targetReached).toBe(false)
    expect(r.requiredMonthlyForDesired).toBeGreaterThan(0)
  })
})
