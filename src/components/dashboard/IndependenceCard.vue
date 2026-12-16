<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import { Sprout } from 'lucide-vue-next'
import { useFinancialFreedom } from '@/composables/useFinancialFreedom'
import { useFinancialRunway } from '@/composables/useFinancialRunway'
import { useIncomeMix } from '@/composables/useIncomeMix'
import { useLiquidMetrics } from '@/composables/useLiquidMetrics'
import { usePassiveCoverage } from '@/composables/usePassiveCoverage'

// Replaces three separate cards (freedom, runway, passive coverage) that all read
// 0 for someone with no liquid assets and no passive income (20261209).
const { t } = useI18n()
const { progressPercent, targetReached } = useFinancialFreedom()
const { runway } = useFinancialRunway()
const { coverage } = usePassiveCoverage()
const { liquidAssets } = useLiquidMetrics()
const { mix } = useIncomeMix()

const visible = computed(() => liquidAssets.value > 0 || mix.value.passive > 0)
</script>

<template>
  <section
    v-if="visible"
    data-testid="independence-card"
    class="card"
    :aria-label="t('fi.compact.title')"
  >
    <div class="flex items-center justify-between gap-2">
      <h2 class="card-title flex items-center gap-2">
        <Sprout
          class="h-4 w-4 text-emerald-600 dark:text-emerald-400"
          aria-hidden="true"
        />
        {{ t('fi.compact.title') }}
      </h2>
      <RouterLink
        data-testid="independence-detail-link"
        to="/financial-freedom"
        class="-my-2 inline-flex min-h-[44px] items-center text-sm font-medium text-blue-600 hover:underline dark:text-blue-400"
      >
        {{ t('fi.compact.viewDetail') }}
      </RouterLink>
    </div>
    <p
      data-testid="independence-fi-progress"
      class="mt-1 text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-50"
    >
      {{
        targetReached
          ? t('fi.detail.targetReached')
          : t('fi.compact.progress', { percent: Math.round(progressPercent) })
      }}
    </p>
    <dl class="mt-3 grid gap-2 text-sm">
      <div class="flex justify-between gap-3">
        <dt class="text-slate-600 dark:text-slate-400">
          {{ t('runway.title') }}
        </dt>
        <dd
          data-testid="independence-runway"
          class="text-right font-medium tabular-nums"
        >
          {{
            runway.kind === 'months'
              ? t('runway.months', { count: runway.value })
              : t(`runway.unavailable.${runway.reason}`)
          }}
        </dd>
      </div>
      <div class="flex justify-between gap-3">
        <dt class="text-slate-600 dark:text-slate-400">
          {{ t('flowCoverage.title') }}
        </dt>
        <dd
          data-testid="independence-passive"
          class="font-medium tabular-nums"
        >
          {{ t('flowCoverage.percent', { percent: coverage.coveragePercent }) }}
        </dd>
      </div>
    </dl>
  </section>
</template>
