<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import ComparisonBadge from '@/components/dashboard/ComparisonBadge.vue'
import HealthScore from '@/components/dashboard/HealthScore.vue'
import SpendingPaceBadge from '@/components/dashboard/SpendingPaceBadge.vue'
import { formatCurrency } from '@/lib/currency/format'
import { useHealthScore } from '@/composables/useHealthScore'
import { useNetIncome } from '@/composables/useNetIncome'
import { useSpendingPace } from '@/composables/useSpendingPace'
import { useIncomeStore } from '@/stores/incomeStore'
import { useSettingsStore } from '@/stores/settingsStore'
import { useSnapshotsStore } from '@/stores/snapshotsStore'

const { t } = useI18n()
const settings = useSettingsStore()
const income = useIncomeStore()
const snapshots = useSnapshotsStore()
const { freeForAllocation } = useNetIncome()
const { result: healthScoreResult, labelKey } = useHealthScore()
const { pace } = useSpendingPace()

const hasIncome = computed(
  () => income.state.grossSalary > 0 || income.state.otherStreams.some((s) => s.amount > 0)
)

const sortedSnapshots = computed(() =>
  [...snapshots.state.items].sort((a, b) => b.month.localeCompare(a.month))
)
const latestScore = computed(() => healthScoreResult.value.score)
const previousScore = computed(() => sortedSnapshots.value[0]?.healthScore ?? null)

const healthLabel = computed(() => t(labelKey.value))

const showAllocationCta = computed(() => hasIncome.value && freeForAllocation.value > 0)
</script>

<template>
  <header
    data-testid="data-dashboard-hero"
    class="flex flex-col gap-4 rounded-xl border border-slate-200 bg-slate-50/80 p-4 dark:border-slate-700 dark:bg-slate-900/50"
  >
    <!-- Stacked on phones: beside the hero number the score badges squeezed it into
         a one-word-per-line column once a previous month existed. -->
    <div class="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
      <div class="min-w-0 sm:flex-1">
        <p class="text-xs font-medium uppercase tracking-wide text-slate-500">
          {{ t('dashboard.hero.availableLabel') }}
        </p>
        <template v-if="hasIncome">
          <p
            data-testid="hero-available"
            class="text-3xl font-bold tabular-nums tracking-tight text-slate-900 dark:text-slate-50 sm:text-4xl"
          >
            {{ formatCurrency(freeForAllocation, settings.state.currency) }}
          </p>
          <SpendingPaceBadge
            class="mt-1.5"
            :status="pace.status"
            :spent-pct="pace.spentPct"
            :elapsed-pct="pace.elapsedPct"
          />
          <p
            data-testid="hero-available-hint"
            class="mt-1 text-xs text-slate-500 dark:text-slate-400"
          >
            {{ t('dashboard.hero.availableHint') }}
          </p>
        </template>
        <template v-else>
          <p class="mt-1 text-sm text-slate-600 dark:text-slate-300">
            {{ t('dashboard.hero.emptyIncome') }}
          </p>
          <RouterLink
            to="/income"
            class="mt-2 inline-block text-sm font-medium text-blue-600 hover:underline dark:text-blue-400"
          >
            {{ t('dashboard.hero.emptyIncomeCta') }}
          </RouterLink>
        </template>
        <RouterLink
          v-if="showAllocationCta"
          data-testid="cta-allocation"
          to="/allocation"
          class="mt-2 inline-flex min-h-[44px] items-center rounded-lg bg-blue-600 px-3 text-sm font-medium text-white hover:bg-blue-700"
        >
          {{ t('dashboard.hero.ctaAllocation') }}
        </RouterLink>
      </div>

      <div
        v-if="hasIncome"
        class="flex items-center justify-between gap-2 border-t border-slate-200 pt-3 sm:block sm:shrink-0 sm:border-0 sm:pt-0 sm:text-right dark:border-slate-700"
        data-testid="hero-health-score"
      >
        <p class="text-xs text-slate-500">
          {{ t('dashboard.hero.healthLabel') }}
        </p>
        <div class="flex flex-wrap items-center justify-end gap-2 sm:mt-1">
          <HealthScore
            variant="compact"
            :score="latestScore"
            :label="healthLabel"
            :breakdown="healthScoreResult.components"
          />
          <ComparisonBadge
            :current="latestScore"
            :previous="previousScore"
            :label="t('dashboard.hero.vsPrevious')"
          />
        </div>
      </div>
    </div>
  </header>
</template>
