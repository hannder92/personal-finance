// Dashboard summary of the debts: how much is owed, what is charged this month and,
// with the persisted abonos plan (schema V7), when the user becomes debt-free.

import { computed, toRef, type ComputedRef } from 'vue'
import { usePrepaymentPlan } from '@/composables/usePrepaymentPlan'
import { useCardsStore } from '@/stores/cardsStore'
import { useSettingsStore } from '@/stores/settingsStore'
import { useSnapshotsStore } from '@/stores/snapshotsStore'

export interface UseDebtStatus {
  hasDebts: ComputedRef<boolean>
  totalDebt: ComputedRef<number>
  /** Cuotas charged this month under the plan (libranzas included). */
  cuotaThisMonth: ComputedRef<number>
  /** Month of the last payment; null when there are no debts or one never ends. */
  debtFreeDate: ComputedRef<Date | null>
  /** True when at least one debt never ends with its current cuota. */
  neverEnds: ComputedRef<boolean>
  /** Total debt minus the last closed month's; null without a closed month. */
  changeSinceLastClose: ComputedRef<number | null>
  lastCloseMonth: ComputedRef<string | null>
}

export function useDebtStatus(now: Date = new Date()): UseDebtStatus {
  const cards = useCardsStore()
  const settings = useSettingsStore()
  const snapshots = useSnapshotsStore()
  const prepayment = settings.state.prepayment

  const plan = usePrepaymentPlan(
    {
      extraMonthly: toRef(prepayment, 'extraMonthly'),
      primaAbono: toRef(prepayment, 'primaAbono'),
      cesantiasInterestAbono: toRef(prepayment, 'cesantiasInterestAbono'),
      mode: toRef(prepayment, 'mode'),
    },
    now
  )

  const totalDebt = computed(() => cards.state.items.reduce((acc, d) => acc + d.balance, 0))
  const neverEnds = computed(
    () => plan.hasDebts.value && !Number.isFinite(plan.comparison.value.plan.months)
  )

  const lastClose = computed(
    () => [...snapshots.state.items].sort((a, b) => b.month.localeCompare(a.month))[0] ?? null
  )

  return {
    hasDebts: plan.hasDebts,
    totalDebt,
    cuotaThisMonth: plan.cuotaNow,
    debtFreeDate: computed(() => (plan.hasDebts.value ? plan.planDate.value : null)),
    neverEnds,
    changeSinceLastClose: computed(() =>
      lastClose.value ? totalDebt.value - lastClose.value.totalDebt : null
    ),
    lastCloseMonth: computed(() => lastClose.value?.month ?? null),
  }
}
