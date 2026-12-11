<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import CardCard from '@/components/debts/CardCard.vue'
import ConfirmDialog from '@/components/common/ConfirmDialog.vue'
import DebtPayoffSummary from '@/components/debts/DebtPayoffSummary.vue'
import DebtPriorityList from '@/components/debts/DebtPriorityList.vue'
import DueDateAlerts from '@/components/debts/DueDateAlerts.vue'
import InstallmentList from '@/components/debts/InstallmentList.vue'
import PrepaymentSimulator from '@/components/debts/PrepaymentSimulator.vue'
import { useBaseMetrics } from '@/composables/useBaseMetrics'
import { useCardsStore } from '@/stores/cardsStore'
import { useSettingsStore } from '@/stores/settingsStore'

const { t } = useI18n()
const cards = useCardsStore()
const settings = useSettingsStore()
const { hasManualLibranza } = useBaseMetrics()

// A libranza typed as a payslip deduction plus an unflagged loan counts the cuota twice.
const showLibranzaHint = computed(
  () =>
    hasManualLibranza.value &&
    cards.state.items.some((d) => d.type === 'loan') &&
    !cards.state.items.some((d) => d.type === 'loan' && d.payrollDeducted === true)
)

function setPayrollDeducted(id: string, value: boolean) {
  cards.update(id, { payrollDeducted: value })
}

function setFirstPaymentDate(id: string, value: string) {
  cards.update(id, { firstPaymentDate: value || undefined })
}

const showForm = ref(false)
const debtType = ref<'card' | 'loan'>('card')

const form = ref({
  name: '',
  balance: '',
  limit: '',
  apr: '',
  minPayment: '',
  dueDate: '',
  remainingInstallments: '',
  payrollDeducted: false,
  firstPaymentDate: '',
})

const confirmOpen = ref(false)
const pendingDeleteId = ref<string | null>(null)

function resetForm() {
  form.value = {
    name: '',
    balance: '',
    limit: '',
    apr: '',
    minPayment: '',
    dueDate: '',
    remainingInstallments: '',
    payrollDeducted: false,
    firstPaymentDate: '',
  }
}

function onSubmit() {
  const name = form.value.name.trim()
  if (!name) return
  const balance = Number(form.value.balance) || 0
  const apr = Number(form.value.apr) || 0
  const minPayment = Number(form.value.minPayment) || 0

  if (debtType.value === 'card') {
    cards.addCard({
      type: 'card',
      name,
      balance,
      limit: Number(form.value.limit) || 0,
      apr,
      minPayment,
      dueDate: form.value.dueDate || null,
      installments: [],
    })
  } else {
    cards.addLoan({
      type: 'loan',
      name,
      balance,
      apr,
      minPayment,
      remainingInstallments: parseInt(form.value.remainingInstallments) || 0,
      payrollDeducted: form.value.payrollDeducted,
      ...(form.value.firstPaymentDate ? { firstPaymentDate: form.value.firstPaymentDate } : {}),
    })
  }

  resetForm()
  showForm.value = false
}

function askDelete(id: string) {
  pendingDeleteId.value = id
  confirmOpen.value = true
}
function confirmDelete() {
  if (pendingDeleteId.value) cards.remove(pendingDeleteId.value)
  pendingDeleteId.value = null
  confirmOpen.value = false
}
function cancelDelete() {
  pendingDeleteId.value = null
  confirmOpen.value = false
}
</script>

<template>
  <section class="mx-auto flex max-w-2xl flex-col gap-6 p-6">
    <header class="flex items-center justify-between">
      <h1 class="text-xl font-semibold">
        {{ t('debtsView.title') }}
      </h1>
      <button
        type="button"
        class="rounded bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700 focus-visible:ring-2 focus-visible:ring-blue-500"
        @click="showForm = !showForm"
      >
        {{ showForm ? t('forms.cancel') : t('forms.add') }}
      </button>
    </header>

    <DebtPayoffSummary />

    <DebtPriorityList v-if="cards.state.items.length > 0" />

    <PrepaymentSimulator v-if="cards.state.items.length > 0" />

    <DueDateAlerts
      :items="cards.state.items"
      :currency="settings.state.currency"
    />

    <p
      v-if="showLibranzaHint"
      data-testid="libranza-double-count-hint"
      class="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-200"
    >
      {{ t('debts.libranza.manualHint') }}
    </p>

    <form
      v-if="showForm"
      class="flex flex-col gap-3 rounded border border-slate-200 p-4 dark:border-slate-700"
      @submit.prevent="onSubmit"
    >
      <div class="flex gap-3">
        <label class="flex items-center gap-1.5 text-sm">
          <input
            v-model="debtType"
            type="radio"
            value="card"
          >
          {{ t('debtsView.card') }}
        </label>
        <label class="flex items-center gap-1.5 text-sm">
          <input
            v-model="debtType"
            type="radio"
            value="loan"
          >
          {{ t('debtsView.loan') }}
        </label>
      </div>

      <label class="flex flex-col gap-1">
        <span class="text-xs text-slate-600 dark:text-slate-300">{{ t('forms.name') }}</span>
        <input
          v-model="form.name"
          type="text"
          :placeholder="t('debtsView.namePlaceholder')"
          class="rounded border border-slate-300 px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900"
          required
        >
      </label>

      <div class="grid grid-cols-2 gap-3">
        <label class="flex flex-col gap-1">
          <span class="text-xs text-slate-600 dark:text-slate-300">{{
            t('debtsView.balance')
          }}</span>
          <input
            v-model="form.balance"
            type="number"
            min="0"
            placeholder="0"
            class="rounded border border-slate-300 px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900"
          >
        </label>

        <label
          v-if="debtType === 'loan'"
          class="flex flex-col gap-1"
        >
          <span class="text-xs text-slate-600 dark:text-slate-300">{{
            t('debtsView.firstPaymentDate')
          }}</span>
          <input
            v-model="form.firstPaymentDate"
            type="date"
            data-testid="loan-first-payment-date"
            class="rounded border border-slate-300 px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900"
          >
        </label>

        <label
          v-if="debtType === 'card'"
          class="flex flex-col gap-1"
        >
          <span class="text-xs text-slate-600 dark:text-slate-300">{{ t('debtsView.limit') }}</span>
          <input
            v-model="form.limit"
            type="number"
            min="0"
            placeholder="0"
            class="rounded border border-slate-300 px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900"
          >
        </label>

        <label
          v-if="debtType === 'loan'"
          class="flex flex-col gap-1"
        >
          <span class="text-xs text-slate-600 dark:text-slate-300">{{
            t('debtsView.remaining')
          }}</span>
          <input
            v-model="form.remainingInstallments"
            type="number"
            min="0"
            placeholder="0"
            class="rounded border border-slate-300 px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900"
          >
        </label>

        <label class="flex flex-col gap-1">
          <span class="text-xs text-slate-600 dark:text-slate-300">{{ t('debtsView.apr') }}</span>
          <input
            v-model="form.apr"
            type="number"
            min="0"
            step="0.01"
            placeholder="0"
            class="rounded border border-slate-300 px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900"
          >
        </label>

        <label class="flex flex-col gap-1">
          <span class="text-xs text-slate-600 dark:text-slate-300">{{
            t('debtsView.minPayment')
          }}</span>
          <input
            v-model="form.minPayment"
            type="number"
            min="0"
            placeholder="0"
            class="rounded border border-slate-300 px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900"
          >
        </label>

        <label
          v-if="debtType === 'card'"
          class="flex flex-col gap-1"
        >
          <span class="text-xs text-slate-600 dark:text-slate-300">{{
            t('debtsView.dueDate')
          }}</span>
          <input
            v-model="form.dueDate"
            type="date"
            class="rounded border border-slate-300 px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900"
          >
        </label>
      </div>

      <label
        v-if="debtType === 'loan'"
        class="flex min-h-[44px] items-start gap-2 text-sm"
      >
        <input
          v-model="form.payrollDeducted"
          type="checkbox"
          data-testid="loan-payroll-deducted"
          class="mt-1"
        >
        <span>
          {{ t('debts.libranza.label') }}
          <span class="block text-xs text-slate-500 dark:text-slate-400">
            {{ t('debts.libranza.hint') }}
          </span>
        </span>
      </label>

      <button
        type="submit"
        class="self-start rounded bg-blue-600 px-4 py-1.5 text-sm font-medium text-white hover:bg-blue-700 focus-visible:ring-2 focus-visible:ring-blue-500"
      >
        {{ t('forms.save') }}
      </button>
    </form>

    <div
      v-if="cards.state.items.length === 0 && !showForm"
      class="rounded border border-dashed border-slate-300 py-10 text-center text-sm text-slate-500 dark:border-slate-700"
    >
      {{ t('debtsView.empty') }}
    </div>

    <div class="flex flex-col gap-4">
      <div
        v-for="item in cards.state.items"
        :key="item.id"
        class="flex flex-col gap-2"
      >
        <CardCard
          :card="item"
          :currency="settings.state.currency"
          show-delete
          @delete="askDelete(item.id)"
        />

        <label
          v-if="item.type === 'loan'"
          class="flex min-h-[44px] items-center gap-2 px-1 text-sm"
        >
          <input
            type="checkbox"
            :checked="item.payrollDeducted === true"
            data-testid="debt-payroll-toggle"
            @change="setPayrollDeducted(item.id, ($event.target as HTMLInputElement).checked)"
          >
          {{ t('debts.libranza.label') }}
        </label>

        <label
          v-if="item.type === 'loan'"
          class="flex min-h-[44px] flex-wrap items-center gap-2 px-1 text-sm"
        >
          {{ t('debtsView.firstPaymentDate') }}
          <input
            type="date"
            :value="item.firstPaymentDate ?? ''"
            data-testid="debt-first-payment-date"
            class="rounded border border-slate-300 px-2 py-1 text-sm dark:border-slate-700 dark:bg-slate-900"
            @change="setFirstPaymentDate(item.id, ($event.target as HTMLInputElement).value)"
          >
        </label>

        <div v-if="item.type === 'card' && item.installments && item.installments.length > 0">
          <h2 class="mb-2 text-sm font-semibold">
            {{ t('debtsView.installmentsOf', { name: item.name }) }}
          </h2>
          <InstallmentList
            :items="item.installments"
            :currency="settings.state.currency"
          />
        </div>
      </div>
    </div>

    <ConfirmDialog
      v-model:open="confirmOpen"
      :title="t('debtsView.confirmTitle')"
      :message="t('debtsView.confirmMessage')"
      :confirm-label="t('forms.confirm')"
      :cancel-label="t('forms.cancel')"
      @confirm="confirmDelete"
      @cancel="cancelDelete"
    />
  </section>
</template>
