<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import { Landmark } from 'lucide-vue-next'
import { useDebtStatus } from '@/composables/useDebtStatus'
import { useFormat } from '@/composables/useFormat'

const { t } = useI18n()
const fmt = useFormat()
const {
  hasDebts,
  totalDebt,
  cuotaThisMonth,
  debtFreeDate,
  neverEnds,
  changeSinceLastClose,
  lastCloseMonth,
} = useDebtStatus()

const trend = computed(() => {
  const change = changeSinceLastClose.value
  if (change === null || change === 0 || !lastCloseMonth.value) return null
  const [year, month] = lastCloseMonth.value.split('-').map(Number)
  const since = fmt.monthYear(new Date(year!, month! - 1, 1))
  return change < 0
    ? { down: true, text: t('dashboard.debt.trendDown', { amount: fmt.currency(-change), since }) }
    : { down: false, text: t('dashboard.debt.trendUp', { amount: fmt.currency(change), since }) }
})
</script>

<template>
  <section
    v-if="hasDebts"
    data-testid="debt-status-card"
    class="card"
    :aria-label="t('dashboard.debt.title')"
  >
    <div class="flex items-center justify-between gap-2">
      <h2 class="card-title flex items-center gap-2">
        <Landmark
          class="h-4 w-4 text-blue-600 dark:text-blue-400"
          aria-hidden="true"
        />
        {{ t('dashboard.debt.title') }}
      </h2>
      <RouterLink
        data-testid="debt-status-link"
        to="/debts"
        class="-my-2 inline-flex min-h-[44px] items-center text-sm font-medium text-blue-600 hover:underline dark:text-blue-400"
      >
        {{ t('dashboard.debt.viewPlan') }}
      </RouterLink>
    </div>

    <p
      v-if="neverEnds"
      data-testid="debt-status-never"
      class="mt-1 text-base font-semibold text-rose-700 dark:text-rose-400"
    >
      {{ t('dashboard.debt.never') }}
    </p>
    <div
      v-else-if="debtFreeDate"
      data-testid="debt-status-free-date"
    >
      <p class="text-xs text-slate-500 dark:text-slate-400">
        {{ t('dashboard.debt.freeOnLabel') }}
      </p>
      <p class="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
        {{ fmt.monthYear(debtFreeDate) }}
      </p>
    </div>

    <dl
      data-testid="debt-status-summary"
      class="mt-2 grid grid-cols-2 gap-3 text-sm"
    >
      <div>
        <dt class="text-xs text-slate-500 dark:text-slate-400">
          {{ t('dashboard.debt.totalLabel') }}
        </dt>
        <dd class="font-semibold tabular-nums text-slate-900 dark:text-slate-50">
          {{ fmt.currency(totalDebt) }}
        </dd>
      </div>
      <div>
        <dt class="text-xs text-slate-500 dark:text-slate-400">
          {{ t('dashboard.debt.cuotaLabel') }}
        </dt>
        <dd class="font-semibold tabular-nums text-slate-900 dark:text-slate-50">
          {{ fmt.currency(cuotaThisMonth) }}
        </dd>
      </div>
    </dl>
    <p
      v-if="trend"
      data-testid="debt-status-trend"
      :data-direction="trend.down ? 'down' : 'up'"
      class="mt-1 text-xs font-medium"
      :class="
        trend.down
          ? 'text-emerald-700 dark:text-emerald-400'
          : 'text-rose-700 dark:text-rose-400'
      "
    >
      {{ trend.text }}
    </p>
  </section>
</template>
