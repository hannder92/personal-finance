<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { useDemoData } from '@/composables/useDemoData'

const { t } = useI18n()
const router = useRouter()
const { isDemo, exitDemo } = useDemoData()

function onExit() {
  exitDemo()
  router.push('/')
}
</script>

<template>
  <div
    v-if="isDemo"
    data-testid="demo-banner"
    role="status"
    class="border-b border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900 dark:bg-amber-950/60 dark:text-amber-100"
  >
    <div class="mx-auto flex max-w-5xl flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2 text-sm">
      <span>{{ t('demo.banner.text') }}</span>
      <button
        type="button"
        data-testid="demo-exit"
        class="min-h-11 font-medium underline underline-offset-2 sm:min-h-0"
        @click="onExit"
      >
        {{ t('demo.banner.exit') }}
      </button>
    </div>
  </div>
</template>
