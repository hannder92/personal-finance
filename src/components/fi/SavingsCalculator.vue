<script setup lang="ts">
import {
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Tooltip,
} from 'chart.js'
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { Line } from 'vue-chartjs'
import { useAssumptions } from '@/composables/useAssumptions'
import { useChartTheme } from '@/composables/useChartTheme'
import { useFormat } from '@/composables/useFormat'
import { useSavingsCalculator } from '@/composables/useSavingsCalculator'
import { inflateToMonth } from '@/lib/calculations/real-projection'
import { useSettingsStore } from '@/stores/settingsStore'

ChartJS.register(CategoryScale, LinearScale, LineElement, PointElement, Tooltip, Legend)

const MAX_YEARS = 50

const { t } = useI18n()
const fmtx = useFormat()
const settings = useSettingsStore()
const { options: chartTheme } = useChartTheme()

// null = follow today's feasible saving until the user types an amount.
const typedSaving = ref<number | null>(null)
const years = ref(10)
const includeDebts = ref(true)

const monthlySaving = computed(() => typedSaving.value ?? suggestedSaving.value)
const {
  suggestedSaving,
  startingBalance,
  annualRatePercent,
  yearly,
  finalValue,
  contributed,
  earned,
  hasDebtPlan,
  debtFreeDate,
  savingWhilePaying,
  savingAfterDebts,
} = useSavingsCalculator({ monthlySaving, years, includeDebts })

const savingModel = computed({
  get: () => monthlySaving.value,
  set: (value: number | string) => {
    const n = Number(value)
    typedSaving.value = Number.isFinite(n) && n >= 0 ? n : null
  },
})
const yearsModel = computed({
  get: () => years.value,
  set: (value: number | string) => {
    const n = Math.round(Number(value))
    if (Number.isFinite(n)) years.value = Math.min(MAX_YEARS, Math.max(1, n))
  },
})
const rateModel = computed({
  get: () => settings.state.projectionAnnualRatePercent,
  set: (value: number) => settings.setProjectionAnnualRatePercent(value),
})

// The rest of the screen is in today's money; without this line the nominal total can look
// like it already covers the target.
const { inflationPercent } = useAssumptions()
const finalToday = computed(
  () => finalValue.value / inflateToMonth(1, years.value * 12, inflationPercent.value)
)

const debtsHint = computed(() =>
  debtFreeDate.value
    ? t('fi.calculator.debtsHint', {
        date: fmtx.monthYear(debtFreeDate.value),
        during: fmtx.currency(savingWhilePaying.value),
        after: fmtx.currency(savingAfterDebts.value),
      })
    : ''
)

const chartData = computed(() => ({
  labels: yearly.value.map((p) => t('fi.calculator.year', { n: (p.month + 1) / 12 })),
  datasets: [
    {
      label: t('fi.calculator.chartContributed'),
      data: yearly.value.map((p) => p.contributed),
      borderColor: '#10b981',
      backgroundColor: 'rgba(16, 185, 129, 0.2)',
      borderWidth: 2,
      pointRadius: 0,
      pointHoverRadius: 4,
      tension: 0.2,
    },
    {
      label: t('fi.calculator.chartWithReturns'),
      data: yearly.value.map((p) => p.withReturns),
      borderColor: '#3b82f6',
      backgroundColor: 'rgba(59, 130, 246, 0.2)',
      borderDash: [5, 5],
      borderWidth: 2,
      pointRadius: 0,
      pointHoverRadius: 4,
      tension: 0.2,
    },
  ],
}))

const chartOptions = computed(() => ({
  responsive: true,
  maintainAspectRatio: false,
  interaction: { mode: 'index' as const, intersect: false },
  plugins: {
    legend: {
      position: 'bottom' as const,
      labels: { color: chartTheme.value.color, usePointStyle: true, pointStyle: 'line' },
    },
    tooltip: {
      callbacks: {
        label: (ctx: { dataset: { label?: string }; parsed: { y: number | null } }) =>
          `${ctx.dataset.label ?? ''}: ${fmtx.currency(ctx.parsed.y ?? 0)}`,
      },
    },
  },
  scales: {
    x: {
      ticks: { color: chartTheme.value.color, maxRotation: 0, autoSkip: true, maxTicksLimit: 6 },
      grid: { display: false },
    },
    y: {
      ticks: {
        color: chartTheme.value.color,
        maxTicksLimit: 5,
        callback: (value: number | string) => fmtx.compactCurrency(Number(value)),
      },
      grid: { color: chartTheme.value.gridColor },
      border: { display: false },
    },
  },
}))

const inputClass =
  'min-h-[44px] w-full rounded-md border border-slate-300 px-3 py-2 dark:border-slate-600 dark:bg-slate-900'
</script>

<template>
  <section
    data-testid="savings-calculator"
    class="card flex flex-col gap-4"
  >
    <header>
      <h2 class="card-title">
        {{ t('fi.calculator.title') }}
      </h2>
      <p class="mt-1 text-sm text-slate-600 dark:text-slate-400">
        {{ t('fi.calculator.subtitle', { start: fmtx.currency(startingBalance) }) }}
      </p>
    </header>

    <div class="grid gap-3 sm:grid-cols-3">
      <label class="flex flex-col gap-1 text-sm">
        <span>{{ t('fi.calculator.monthlyLabel') }}</span>
        <input
          v-model.number="savingModel"
          data-testid="calculator-monthly"
          type="number"
          min="0"
          step="10000"
          inputmode="numeric"
          :class="inputClass"
        >
      </label>
      <label class="flex flex-col gap-1 text-sm">
        <span>{{ t('fi.calculator.rateLabel') }}</span>
        <input
          v-model.number="rateModel"
          data-testid="calculator-rate"
          type="number"
          min="0"
          max="100"
          step="0.1"
          inputmode="decimal"
          :class="inputClass"
        >
      </label>
      <label class="flex flex-col gap-1 text-sm">
        <span>{{ t('fi.calculator.yearsLabel') }}</span>
        <input
          v-model.number="yearsModel"
          data-testid="calculator-years"
          type="number"
          min="1"
          :max="MAX_YEARS"
          step="1"
          inputmode="numeric"
          :class="inputClass"
        >
      </label>
    </div>

    <div
      v-if="hasDebtPlan"
      class="flex flex-col gap-1"
    >
      <label class="flex min-h-[44px] items-center gap-3 text-sm">
        <input
          v-model="includeDebts"
          data-testid="calculator-include-debts"
          type="checkbox"
          class="h-5 w-5"
        >
        <span>{{ t('fi.calculator.includeDebts') }}</span>
      </label>
      <p
        v-if="includeDebts"
        data-testid="calculator-debts-hint"
        class="text-xs text-slate-500 dark:text-slate-400"
      >
        {{ debtsHint }}
      </p>
    </div>

    <div>
      <p class="text-sm text-slate-600 dark:text-slate-400">
        {{ t('fi.calculator.result', { years }, years) }}
      </p>
      <p
        data-testid="calculator-final"
        :data-value="Math.round(finalValue)"
        class="text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100"
      >
        {{ fmtx.currency(finalValue) }}
      </p>
      <p
        v-if="inflationPercent > 0"
        data-testid="calculator-final-today"
        :data-value="Math.round(finalToday)"
        class="text-sm text-slate-600 dark:text-slate-400"
      >
        {{
          t('fi.calculator.todayMoney', {
            amount: fmtx.currency(finalToday),
            rate: fmtx.percent(inflationPercent, 2),
          })
        }}
      </p>
      <dl class="mt-2 grid grid-cols-2 gap-2 text-sm">
        <div>
          <dt class="text-slate-500 dark:text-slate-400">
            {{ t('fi.calculator.contributed') }}
          </dt>
          <dd
            data-testid="calculator-contributed"
            class="font-semibold"
          >
            {{ fmtx.currency(contributed) }}
          </dd>
        </div>
        <div>
          <dt class="text-slate-500 dark:text-slate-400">
            {{ t('fi.calculator.earned') }}
          </dt>
          <dd
            data-testid="calculator-earned"
            class="font-semibold text-emerald-700 dark:text-emerald-400"
          >
            {{ fmtx.currency(earned) }}
          </dd>
        </div>
      </dl>
    </div>

    <p
      v-if="annualRatePercent <= 0"
      data-testid="calculator-need-rate"
      class="text-sm text-slate-500 dark:text-slate-400"
    >
      {{ t('fi.calculator.needRate') }}
    </p>

    <div class="relative h-56">
      <Line
        :data="chartData"
        :options="chartOptions"
      />
    </div>

    <p class="text-xs text-slate-500 dark:text-slate-400">
      {{ t('fi.calculator.assumptions') }}
    </p>
  </section>
</template>
