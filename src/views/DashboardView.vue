<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import DayOverview from '@/components/dashboard/day/DayOverview.vue'
import BudgetDonut from '@/components/dashboard/BudgetDonut.vue'
import CashFlowChart from '@/components/dashboard/CashFlowChart.vue'
import DashboardGreeting from '@/components/dashboard/DashboardGreeting.vue'
import DashboardHero from '@/components/dashboard/DashboardHero.vue'
import DebtStatusCard from '@/components/dashboard/DebtStatusCard.vue'
import DashboardTier2Toggle from '@/components/dashboard/DashboardTier2Toggle.vue'
import FinancialFreedomCompact from '@/components/dashboard/FinancialFreedomCompact.vue'
import HealthScore from '@/components/dashboard/HealthScore.vue'
import KpiStrip from '@/components/dashboard/KpiStrip.vue'
import NetWorthCards from '@/components/dashboard/NetWorthCards.vue'
import PassiveCoverageCompact from '@/components/dashboard/PassiveCoverageCompact.vue'
import ProjectionChart from '@/components/dashboard/ProjectionChart.vue'
import RunwayCard from '@/components/dashboard/RunwayCard.vue'
import SavingsGapCard from '@/components/dashboard/SavingsGapCard.vue'
import SavingsProjectionChart from '@/components/dashboard/SavingsProjectionChart.vue'
import VariableBudgetsCard from '@/components/dashboard/VariableBudgetsCard.vue'
import QuickAddFAB from '@/components/variable/QuickAddFAB.vue'
import { useChartTheme } from '@/composables/useChartTheme'
import { useCashFlowProjection } from '@/composables/useCashFlowProjection'
import { useDashboardInsights } from '@/composables/useDashboardInsights'
import { useDashboardTier2 } from '@/composables/useDashboardTier2'
import { useDayOverview } from '@/composables/useDayOverview'
import { useHealthScore } from '@/composables/useHealthScore'
import { useMonthlyFlow } from '@/composables/useMonthlyFlow'
import { projectionMonthLabels } from '@/lib/format/locale'
import { useAllocationStore } from '@/stores/allocationStore'
import { useSettingsStore } from '@/stores/settingsStore'
import { useVariableExpensesStore } from '@/stores/variableExpensesStore'

const { t } = useI18n()
const allocation = useAllocationStore()
const settings = useSettingsStore()
const variable = useVariableExpensesStore()
const { options: chartTheme } = useChartTheme()
const { months: cashflowMonths, startCalendarMonth, startYear } = useCashFlowProjection()
const { result: healthScoreResult, labelKey } = useHealthScore()
const { hasDonutData, hasProjectionData, donutInsight, projectionInsight } = useDashboardInsights()
const { tier2Visible, canToggle, isExpanded, toggle } = useDashboardTier2()
const { points: monthlyFlowPoints } = useMonthlyFlow()
// Without anything due soon the block only repeats "no payments"; hide it (20261209).
const { hasUpcoming } = useDayOverview()

const latestScore = computed(() => healthScoreResult.value.score)

const healthLabel = computed(() => t(labelKey.value))

const projectionMonths = computed(() => {
  const labels = projectionMonthLabels(
    startYear.value,
    startCalendarMonth.value,
    cashflowMonths.value.length,
    settings.state.lang
  )
  return cashflowMonths.value.map((m, i) => ({
    label: labels[i] ?? `M${i + 1}`,
    balance: m.projectedBalance,
  }))
})
</script>

<template>
  <section class="mx-auto flex max-w-5xl flex-col gap-6 px-4 py-6">
    <DashboardGreeting />

    <DayOverview v-if="hasUpcoming" />

    <DashboardHero />

    <div
      data-testid="dashboard-status-grid"
      class="grid gap-4 md:grid-cols-2"
    >
      <DebtStatusCard />
      <VariableBudgetsCard />
    </div>

    <NetWorthCards />

    <section
      data-testid="dashboard-flow-section"
      class="card"
      :aria-label="t('dashboard.flow.title')"
    >
      <h2 class="card-title">
        {{ t('dashboard.flow.title') }}
      </h2>
      <p class="mb-3 text-xs text-slate-500 dark:text-slate-400">
        {{ t('dashboard.flow.subtitle') }}
      </p>
      <CashFlowChart
        :points="monthlyFlowPoints"
        :text-color="chartTheme.color"
        :grid-color="chartTheme.gridColor"
        :currency="settings.state.currency"
      />
    </section>

    <DashboardTier2Toggle
      v-if="canToggle"
      :expanded="isExpanded"
      @toggle="toggle"
    />

    <div
      v-if="tier2Visible"
      data-testid="dashboard-tier-2"
      class="flex flex-col gap-6"
    >
      <SavingsGapCard />

      <KpiStrip />

      <FinancialFreedomCompact />

      <div class="grid gap-4 md:grid-cols-2">
        <RunwayCard />
        <PassiveCoverageCompact />
      </div>

      <HealthScore
        variant="breakdown"
        :score="latestScore"
        :label="healthLabel"
        :breakdown="healthScoreResult.components"
        :default-open="false"
      />

      <div class="grid gap-6 md:grid-cols-2">
        <section class="card">
          <h2 class="card-title mb-3">
            {{ t('dashboard.donut.title') }}
          </h2>
          <BudgetDonut
            :needs="allocation.state.needs"
            :wants="allocation.state.wants"
            :savings="allocation.state.savings"
            :text-color="chartTheme.color"
            :background-color="chartTheme.backgroundColor"
            :insight="donutInsight"
            :empty-message="hasDonutData ? '' : t('dashboard.empty.donut')"
          />
        </section>
        <section class="card">
          <h2 class="card-title mb-3">
            {{ t('dashboard.projection.title') }}
          </h2>
          <ProjectionChart
            :months="projectionMonths"
            :text-color="chartTheme.color"
            :grid-color="chartTheme.gridColor"
            :insight="projectionInsight"
            :dataset-label="t('dashboard.projection.datasetLabel')"
            :currency="settings.state.currency"
            :empty-message="hasProjectionData ? '' : t('dashboard.empty.projection')"
          />
        </section>
      </div>

      <SavingsProjectionChart />
    </div>

    <QuickAddFAB
      v-if="variable.state.items.length > 0"
      route="/dashboard"
      :categories="variable.state.items"
      @record="(p) => variable.recordSpending(p.categoryId, p.amount)"
    />
  </section>
</template>
