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
import HealthScore from '@/components/dashboard/HealthScore.vue'
import IndependenceCard from '@/components/dashboard/IndependenceCard.vue'
import KpiStrip from '@/components/dashboard/KpiStrip.vue'
import NetWorthCards from '@/components/dashboard/NetWorthCards.vue'
import SavingsGapCard from '@/components/dashboard/SavingsGapCard.vue'
import SavingsProjectionChart from '@/components/dashboard/SavingsProjectionChart.vue'
import VariableBudgetsCard from '@/components/dashboard/VariableBudgetsCard.vue'
import QuickAddFAB from '@/components/variable/QuickAddFAB.vue'
import DemoInvite from '@/components/demo/DemoInvite.vue'
import { useDemoData } from '@/composables/useDemoData'
import { useChartTheme } from '@/composables/useChartTheme'
import { useDashboardInsights } from '@/composables/useDashboardInsights'
import { useDashboardTier2 } from '@/composables/useDashboardTier2'
import { useDayOverview } from '@/composables/useDayOverview'
import { useHealthScore } from '@/composables/useHealthScore'
import { useMonthlyFlow } from '@/composables/useMonthlyFlow'
import { useSavingsFeasibility } from '@/composables/useSavingsFeasibility'
import { useAllocationStore } from '@/stores/allocationStore'
import { useSettingsStore } from '@/stores/settingsStore'
import { useVariableExpensesStore } from '@/stores/variableExpensesStore'

const { t } = useI18n()
const { hasAnyData } = useDemoData()
const allocation = useAllocationStore()
const settings = useSettingsStore()
const variable = useVariableExpensesStore()
const { options: chartTheme } = useChartTheme()
const { result: healthScoreResult, labelKey } = useHealthScore()
const { hasDonutData, donutInsight } = useDashboardInsights()
const { tier2Visible, canToggle, isExpanded, toggle } = useDashboardTier2()
const { points: monthlyFlowPoints } = useMonthlyFlow()
// Fewer than two closed months: one line instead of an empty chart box (20261209).
const hasFlowChart = computed(() => monthlyFlowPoints.value.length >= 2)
// Without anything due soon the block only repeats "no payments"; hide it (20261209).
const { hasUpcoming } = useDayOverview()
// The donut's "you put X into savings" contradicts a non-viable rule; then only the
// savings gap card (the shortfall alert) is shown, and vice versa (20261209).
const { isRuleViable } = useSavingsFeasibility()

const latestScore = computed(() => healthScoreResult.value.score)

const healthLabel = computed(() => t(labelKey.value))
</script>

<template>
  <section class="mx-auto flex max-w-5xl flex-col gap-4 px-4 py-4 sm:gap-6 sm:py-6">
    <DashboardGreeting />

    <DemoInvite v-if="!hasAnyData" />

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
      v-if="hasFlowChart"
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
    <p
      v-else
      data-testid="dashboard-flow-section"
      class="flex items-baseline gap-2 px-1 text-sm text-slate-500 dark:text-slate-400"
    >
      <span class="font-medium text-slate-700 dark:text-slate-200">{{
        t('dashboard.flow.title')
      }}</span>
      <span data-testid="dashboard-flow-empty">{{ t('dashboard.flow.emptyShort') }}</span>
    </p>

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
      <SavingsGapCard
        v-if="!isRuleViable"
        data-testid="dashboard-savings-gap"
      />

      <KpiStrip />

      <IndependenceCard />

      <HealthScore
        variant="breakdown"
        :score="latestScore"
        :label="healthLabel"
        :breakdown="healthScoreResult.components"
        :default-open="false"
      />

      <section
        v-if="isRuleViable"
        data-testid="dashboard-donut"
        class="card"
      >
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
