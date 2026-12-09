<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import { Wallet } from 'lucide-vue-next'
import { useFormat } from '@/composables/useFormat'
import { useVariableBudgets, type VariableBudgetRow } from '@/composables/useVariableBudgets'

const { t } = useI18n()
const fmt = useFormat()
const { rows, totalBudget, totalSpent } = useVariableBudgets()

const MAX_ROWS = 4
const visibleRows = computed(() => rows.value.slice(0, MAX_ROWS))
const hiddenCount = computed(() => Math.max(0, rows.value.length - MAX_ROWS))

const BAR_CLASS: Record<VariableBudgetRow['status'], string> = {
  green: 'bg-emerald-500',
  amber: 'bg-amber-500',
  red: 'bg-rose-500',
}
const TEXT_CLASS: Record<VariableBudgetRow['status'], string> = {
  green: 'text-emerald-700 dark:text-emerald-400',
  amber: 'text-amber-700 dark:text-amber-400',
  red: 'text-rose-700 dark:text-rose-400',
}

function statusText(row: VariableBudgetRow): string {
  return row.remaining < 0
    ? t('dashboard.budgets.over', { amount: fmt.currency(-row.remaining) })
    : t('dashboard.budgets.remaining', { amount: fmt.currency(row.remaining) })
}
</script>

<template>
  <section
    data-testid="variable-budgets-card"
    class="card"
    :aria-label="t('dashboard.budgets.title')"
  >
    <div class="flex items-center justify-between gap-2">
      <h2 class="card-title flex items-center gap-2">
        <Wallet
          class="h-4 w-4 text-blue-600 dark:text-blue-400"
          aria-hidden="true"
        />
        {{ t('dashboard.budgets.title') }}
      </h2>
      <RouterLink
        data-testid="budgets-view-all"
        to="/variable"
        class="-my-2 inline-flex min-h-[44px] items-center text-sm font-medium text-blue-600 hover:underline dark:text-blue-400"
      >
        {{ rows.length > 0 ? t('dashboard.budgets.viewAll') : t('dashboard.budgets.emptyCta') }}
      </RouterLink>
    </div>

    <template v-if="rows.length > 0">
      <p
        data-testid="budgets-total"
        class="text-xs text-slate-500 dark:text-slate-400"
      >
        {{
          t('dashboard.budgets.total', {
            spent: fmt.currency(totalSpent),
            budget: fmt.currency(totalBudget),
          })
        }}
      </p>
      <ul class="mt-3 flex flex-col gap-3">
        <li
          v-for="row in visibleRows"
          :key="row.id"
          data-testid="budget-row"
          :data-status="row.status"
        >
          <div class="flex items-baseline justify-between gap-3 text-sm">
            <span class="truncate text-slate-700 dark:text-slate-200">{{ row.name }}</span>
            <span
              class="shrink-0 text-xs font-medium tabular-nums"
              :class="TEXT_CLASS[row.status]"
            >
              {{ statusText(row) }}
            </span>
          </div>
          <div
            class="mt-1 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"
            role="progressbar"
            :aria-label="row.name"
            :aria-valuenow="row.barPercent"
            aria-valuemin="0"
            aria-valuemax="100"
          >
            <div
              class="h-full rounded-full"
              :class="BAR_CLASS[row.status]"
              :style="{ width: `${row.barPercent}%` }"
            />
          </div>
        </li>
      </ul>
      <p
        v-if="hiddenCount > 0"
        class="mt-2 text-xs text-slate-500 dark:text-slate-400"
      >
        {{ t('dashboard.budgets.more', { count: hiddenCount }) }}
      </p>
    </template>
    <p
      v-else
      data-testid="budgets-empty"
      class="mt-1 text-sm text-slate-500 dark:text-slate-400"
    >
      {{ t('dashboard.budgets.empty') }}
    </p>
  </section>
</template>
