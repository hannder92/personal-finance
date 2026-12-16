<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { Sparkles } from 'lucide-vue-next'
import { useDemoData } from '@/composables/useDemoData'

const { t } = useI18n()
const { loadDemo } = useDemoData()
</script>

<template>
  <section
    data-testid="demo-invite"
    class="card flex flex-col gap-3 border-blue-200 bg-blue-50/60 sm:flex-row sm:items-center dark:border-blue-900 dark:bg-blue-950/40"
  >
    <Sparkles
      class="h-6 w-6 shrink-0 text-blue-600 dark:text-blue-400"
      aria-hidden="true"
    />
    <div class="flex-1">
      <h2 class="card-title">
        {{ t('demo.invite.title') }}
      </h2>
      <p class="mt-1 text-sm text-slate-600 dark:text-slate-300">
        {{ t('demo.invite.body') }}
      </p>
    </div>
    <button
      type="button"
      data-testid="demo-load"
      class="min-h-11 shrink-0 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
      @click="loadDemo()"
    >
      {{ t('demo.invite.cta') }}
    </button>
  </section>
</template>
