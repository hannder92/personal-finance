import { MAX_SIMULATION_MONTHS } from './prepayment'

export interface FinancialFreedomInputs {
  monthlyLivingExpense: number
  liquidAssets: number
  monthlyFeasibleSavings: number
  /** Expected annual return (TEA, percent) on liquid assets; 0 or omitted = no returns. */
  annualRatePercent?: number
}

export interface FinancialFreedomResult {
  monthlyLivingExpense: number
  liquidAssets: number
  targetPatrimony: number
  progressPercent: number
  /** Null when the target is reached, there is no saving, or it is unreachable. */
  monthsToTarget: number | null
  targetReached: boolean
  /** True when the horizon would exceed MAX_SIMULATION_MONTHS at the current saving. */
  targetUnreachable: boolean
  annualRatePercent: number
}

// Absorbs floating-point noise in the logarithm so an exact month does not round up.
const MONTH_EPSILON = 1e-9

// Months until balance + level end-of-month contributions, compounding monthly, reach the
// target: solves A(1+r)^n + C((1+r)^n − 1)/r ≥ T for n. Same convention as
// calcContributionGrowth (TEA → (1 + TEA)^(1/12) − 1) so both screens agree.
function monthsToReach(
  target: number,
  start: number,
  contribution: number,
  annualRatePercent: number
): number {
  if (annualRatePercent <= 0) return Math.ceil((target - start) / contribution)
  const rate = Math.pow(1 + annualRatePercent / 100, 1 / 12) - 1
  const base = Math.max(0, start)
  const n =
    Math.log((target * rate + contribution) / (base * rate + contribution)) / Math.log(1 + rate)
  return Math.max(1, Math.ceil(n - MONTH_EPSILON))
}

export function calcFinancialFreedom(inputs: FinancialFreedomInputs): FinancialFreedomResult {
  const { monthlyLivingExpense, liquidAssets, monthlyFeasibleSavings } = inputs
  const annualRatePercent = Math.max(0, inputs.annualRatePercent ?? 0)
  const targetPatrimony = monthlyLivingExpense * 12 * 25
  const progressPercent =
    targetPatrimony > 0 ? Math.min(100, (liquidAssets / targetPatrimony) * 100) : 0
  const targetReached = liquidAssets >= targetPatrimony
  let monthsToTarget: number | null = null
  let targetUnreachable = false
  if (!targetReached && monthlyFeasibleSavings > 0) {
    const months = monthsToReach(
      targetPatrimony,
      liquidAssets,
      monthlyFeasibleSavings,
      annualRatePercent
    )
    if (months > MAX_SIMULATION_MONTHS) targetUnreachable = true
    else monthsToTarget = months
  }
  return {
    monthlyLivingExpense,
    liquidAssets,
    targetPatrimony,
    progressPercent,
    monthsToTarget,
    targetReached,
    targetUnreachable,
    annualRatePercent,
  }
}
