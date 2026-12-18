import { MAX_SIMULATION_MONTHS } from './prepayment'
import { monthsToReach, requiredMonthlyFor } from './real-projection'

export interface FinancialFreedomInputs {
  monthlyLivingExpense: number
  liquidAssets: number
  monthlyFeasibleSavings: number
  /** Annual safe withdrawal rate in %. Default 4 (25× annual spending). */
  withdrawalRatePercent?: number
  /** Expected effective annual return in %. Default 0. */
  annualReturnPercent?: number
  /** Expected annual inflation in %. Default 0. */
  inflationPercent?: number
  /** Horizon (years) for the required monthly contribution. Default 20. */
  desiredYears?: number
}

export interface FinancialFreedomResult {
  monthlyLivingExpense: number
  liquidAssets: number
  /** Capital needed, in today's pesos. */
  targetPatrimony: number
  progressPercent: number
  /** Null when the target is reached or not reachable within MAX_SIMULATION_MONTHS. */
  monthsToTarget: number | null
  /** Same projection with a 0% return (benefit comparison); null past the same cap. */
  monthsWithoutReturn: number | null
  targetReached: boolean
  /** True when there is saving but the horizon exceeds MAX_SIMULATION_MONTHS. */
  targetUnreachable: boolean
  desiredYears: number
  /** Monthly contribution (today's pesos, indexed to inflation) that reaches the target in `desiredYears`. */
  requiredMonthlyForDesired: number
  /** True when the current feasible savings already cover the required contribution. */
  currentSavingsSuffices: boolean
}

export const DEFAULT_WITHDRAWAL_RATE_PERCENT = 4
export const DEFAULT_FI_DESIRED_YEARS = 20

// monthsToReach keeps an uncapped closed form for neutral assumptions, so the cap is applied
// here: a horizon past 50 years is "not reachable", never "538 years".
function withinCap(months: number | null): number | null {
  return months !== null && months <= MAX_SIMULATION_MONTHS ? months : null
}

export function calcFinancialFreedom(inputs: FinancialFreedomInputs): FinancialFreedomResult {
  const { monthlyLivingExpense, liquidAssets, monthlyFeasibleSavings } = inputs
  const withdrawal = inputs.withdrawalRatePercent ?? DEFAULT_WITHDRAWAL_RATE_PERCENT
  const annualReturnPercent = inputs.annualReturnPercent ?? 0
  const inflationPercent = inputs.inflationPercent ?? 0
  const desiredYears = inputs.desiredYears ?? DEFAULT_FI_DESIRED_YEARS

  // × 100 / rate keeps 4% exactly equal to the historical × 12 × 25.
  const targetPatrimony = (monthlyLivingExpense * 12 * 100) / withdrawal
  const hasTarget = targetPatrimony > 0
  const progressPercent = hasTarget ? Math.min(100, (liquidAssets / targetPatrimony) * 100) : 0
  // Without living expenses there is no target to reach (avoid claiming "Goal reached!" at $0).
  const targetReached = hasTarget && liquidAssets >= targetPatrimony
  // Without saving there is no horizon: the assets may be funding the monthly gap.
  const projectable = hasTarget && !targetReached && monthlyFeasibleSavings > 0

  const reach = {
    targetToday: targetPatrimony,
    balance: liquidAssets,
    monthlyContrib: monthlyFeasibleSavings,
    inflationPercent,
  }
  const monthsToTarget = projectable
    ? withinCap(monthsToReach({ ...reach, annualReturnPercent }))
    : null
  const monthsWithoutReturn = projectable
    ? withinCap(monthsToReach({ ...reach, annualReturnPercent: 0 }))
    : null

  const requiredMonthlyForDesired =
    !hasTarget || targetReached
      ? 0
      : requiredMonthlyFor({
          targetToday: targetPatrimony,
          balance: liquidAssets,
          months: desiredYears * 12,
          annualReturnPercent,
          inflationPercent,
        })

  return {
    monthlyLivingExpense,
    liquidAssets,
    targetPatrimony,
    progressPercent,
    monthsToTarget,
    monthsWithoutReturn,
    targetReached,
    targetUnreachable: projectable && monthsToTarget === null,
    desiredYears,
    requiredMonthlyForDesired,
    currentSavingsSuffices: hasTarget && monthlyFeasibleSavings >= requiredMonthlyForDesired,
  }
}
