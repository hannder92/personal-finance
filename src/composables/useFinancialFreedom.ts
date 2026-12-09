import { computed, type ComputedRef } from 'vue'
import {
  calcFinancialFreedom,
  type FinancialFreedomResult,
} from '@/lib/calculations/financial-freedom'
import { MAX_SIMULATION_MONTHS } from '@/lib/calculations/prepayment'
import { useLiquidMetrics } from '@/composables/useLiquidMetrics'
import { useSavingsFeasibility } from '@/composables/useSavingsFeasibility'
import { useSettingsStore } from '@/stores/settingsStore'

export const MAX_HORIZON_YEARS = MAX_SIMULATION_MONTHS / 12

export type UseFinancialFreedom = {
  [K in keyof FinancialFreedomResult]: ComputedRef<FinancialFreedomResult[K]>
}

export function useFinancialFreedom(): UseFinancialFreedom {
  const { liquidAssets, monthlyLivingExpense } = useLiquidMetrics()
  const { feasible } = useSavingsFeasibility()
  const settings = useSettingsStore()

  const result = computed(() =>
    calcFinancialFreedom({
      monthlyLivingExpense: monthlyLivingExpense.value,
      liquidAssets: liquidAssets.value,
      monthlyFeasibleSavings: feasible.value,
      annualRatePercent: settings.state.projectionAnnualRatePercent,
    })
  )

  return {
    monthlyLivingExpense: computed(() => result.value.monthlyLivingExpense),
    liquidAssets: computed(() => result.value.liquidAssets),
    targetPatrimony: computed(() => result.value.targetPatrimony),
    progressPercent: computed(() => result.value.progressPercent),
    monthsToTarget: computed(() => result.value.monthsToTarget),
    targetReached: computed(() => result.value.targetReached),
    targetUnreachable: computed(() => result.value.targetUnreachable),
    annualRatePercent: computed(() => result.value.annualRatePercent),
  }
}
