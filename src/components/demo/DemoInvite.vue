<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { Sparkles } from 'lucide-vue-next'
import { useDemoData } from '@/composables/useDemoData'

const { t } = useI18n()
const { loadDemo } = useDemoData()
const isLoading = ref(false)

async function onLoadDemo() {
  if (isLoading.value) return
  isLoading.value = true
  try {
    await loadDemo()
  } catch {
    // Best-effort: if the lazy chunk fails offline before precache, keep the CTA usable.
  } finally {
    isLoading.value = false
  }
}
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
      :disabled="isLoading"
      class="min-h-11 shrink-0 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:cursor-wait disabled:opacity-60"
      @click="onLoadDemo"
    >
      {{ t('demo.invite.cta') }}
    </button>
  </section>
</template>
