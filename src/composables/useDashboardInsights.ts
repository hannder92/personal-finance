import { computed, type ComputedRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { formatCurrency } from '@/lib/currency/format'
import { useAllocationStore } from '@/stores/allocationStore'
import { useSettingsStore } from '@/stores/settingsStore'
import { useNetIncome } from '@/composables/useNetIncome'

export interface UseDashboardInsights {
  hasDonutData: ComputedRef<boolean>
  donutInsight: ComputedRef<string | null>
}

export function useDashboardInsights(): UseDashboardInsights {
  const { t } = useI18n()
  const allocation = useAllocationStore()
  const settings = useSettingsStore()
  const { netIncome } = useNetIncome()

  const hasDonutData = computed(
    () =>
      netIncome.value > 0 &&
      allocation.state.needs + allocation.state.wants + allocation.state.savings > 0
  )

  const savingsObjective = computed(() =>
    Math.round((netIncome.value * allocation.state.savings) / 100)
  )

  const donutInsight = computed(() => {
    if (!hasDonutData.value) return null
    return t('dashboard.insight.donut', {
      amount: formatCurrency(savingsObjective.value, settings.state.currency),
      percent: allocation.state.savings,
    })
  })

  return {
    hasDonutData,
    donutInsight,
  }
}
