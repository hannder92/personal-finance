<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import ConfirmDialog from '@/components/common/ConfirmDialog.vue'
import { useSettingsStore } from '@/stores/settingsStore'

const { t } = useI18n()

const emit = defineEmits<{
  (e: 'export'): void
  (e: 'import', file: File): void
  (e: 'reset'): void
  (e: 'demo'): void
}>()

const props = defineProps<{ hasData?: boolean }>()

const settings = useSettingsStore()
const confirmOpen = ref(false)

function onExport() {
  emit('export')
}

function onFileChange(event: Event) {
  const target = event.target as HTMLInputElement
  const file = target.files?.[0]
  if (file) emit('import', file)
  target.value = ''
}

function askReset() {
  confirmOpen.value = true
}
function confirmReset() {
  emit('reset')
  confirmOpen.value = false
}
function cancelReset() {
  confirmOpen.value = false
}

// Loading the demo over real data replaces it, so ask first; on an empty app it
// replaces nothing and goes straight through.
const demoConfirmOpen = ref(false)
function askDemo() {
  if (props.hasData) demoConfirmOpen.value = true
  else emit('demo')
}
function confirmDemo() {
  emit('demo')
  demoConfirmOpen.value = false
}
</script>

<template>
  <section class="flex flex-col gap-6">
    <fieldset class="card flex flex-col gap-2">
      <legend class="float-left mb-2 w-full text-sm font-semibold">
        {{ t('settings.language') }}
      </legend>
      <select
        :value="settings.state.lang"
        :aria-label="t('settings.language')"
        class="rounded border border-slate-300 px-2 py-1 dark:border-slate-700 dark:bg-slate-900"
        @change="settings.setLang(($event.target as HTMLSelectElement).value as 'es' | 'en')"
      >
        <option value="es">
          Español
        </option>
        <option value="en">
          English
        </option>
      </select>
    </fieldset>

    <fieldset class="card flex flex-col gap-2">
      <legend class="float-left mb-2 w-full text-sm font-semibold">
        {{ t('settings.actions.title') }}
      </legend>
      <div class="flex flex-wrap gap-2">
        <button
          type="button"
          class="rounded bg-blue-600 px-3 py-1.5 text-sm font-medium text-white"
          @click="onExport"
        >
          {{ t('settings.actions.export') }}
        </button>
        <label
          class="cursor-pointer rounded bg-slate-200 px-3 py-1.5 text-sm font-medium dark:bg-slate-800"
        >
          {{ t('settings.actions.import') }}
          <input
            type="file"
            accept=".json,application/json"
            class="sr-only"
            :aria-label="t('settings.actions.import')"
            @change="onFileChange"
          >
        </label>
        <button
          type="button"
          class="rounded bg-red-600 px-3 py-1.5 text-sm font-medium text-white"
          @click="askReset"
        >
          {{ t('settings.actions.reset') }}
        </button>
        <button
          type="button"
          data-testid="settings-load-demo"
          class="rounded border border-slate-300 px-3 py-1.5 text-sm font-medium dark:border-slate-600"
          @click="askDemo"
        >
          {{ t('settings.actions.demo') }}
        </button>
      </div>
    </fieldset>

    <fieldset class="card flex flex-col gap-2">
      <legend class="float-left mb-2 w-full text-sm font-semibold">
        {{ t('debts.payoff.strategy.label') }}
      </legend>
      <label class="flex items-center gap-2 text-sm">
        <input
          type="radio"
          name="payoffMethod"
          value="avalanche"
          :checked="settings.state.payoffMethod === 'avalanche'"
          @change="settings.setPayoffMethod('avalanche')"
        >
        {{ t('debts.payoff.strategy.avalanche') }}
      </label>
      <label class="flex items-center gap-2 text-sm">
        <input
          type="radio"
          name="payoffMethod"
          value="snowball"
          :checked="settings.state.payoffMethod === 'snowball'"
          @change="settings.setPayoffMethod('snowball')"
        >
        {{ t('debts.payoff.strategy.snowball') }}
      </label>
    </fieldset>

    <ConfirmDialog
      v-model:open="confirmOpen"
      :title="t('settings.reset.title')"
      :message="t('settings.reset.message')"
      :confirm-label="t('settings.reset.confirm')"
      :cancel-label="t('settings.reset.cancel')"
      @confirm="confirmReset"
      @cancel="cancelReset"
    />
    <ConfirmDialog
      v-model:open="demoConfirmOpen"
      :title="t('settings.demoConfirm.title')"
      :message="t('settings.demoConfirm.message')"
      :confirm-label="t('settings.reset.confirm')"
      :cancel-label="t('settings.reset.cancel')"
      @confirm="confirmDemo"
      @cancel="demoConfirmOpen = false"
    />
  </section>
</template>
