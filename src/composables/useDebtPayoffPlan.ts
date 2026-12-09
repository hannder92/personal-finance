import { computed, type ComputedRef } from 'vue'
import type { Debt as AmortDebt } from '@/lib/calculations/amortization'
import { calcDebtFreeOutlook, type DebtFreeOutlook } from '@/lib/calculations/dti'
import { calcDebtTimeline, monthsUntilFirstPayment } from '@/lib/calculations/amortization'
import { calcCardObligation } from '@/lib/calculations/installments'
import { sortByAvalanche, sortBySnowball } from '@/lib/calculations/payoff-strategy'
import { useCardsStore, type Debt } from '@/stores/cardsStore'
import { useSettingsStore } from '@/stores/settingsStore'

export interface UseDebtPayoffPlan {
  debtFreeDate: ComputedRef<Date | null>
  debtFreeOutlook: ComputedRef<DebtFreeOutlook>
  totalBalance: ComputedRef<number>
  /** Interest still to pay at the current payments; Infinity when a debt never ends. */
  totalInterest: ComputedRef<number>
  sortedDebtIds: ComputedRef<string[]>
}

// Cards pay their minimum plus the active deferred-purchase cuotas, the same payment the
// prepayment simulator, DTI and "disponible" use, so every debt figure on the page agrees.
// A loan whose first cuota is still ahead ends that many months later, as in the simulator.
export function toAmortDebt(debt: Debt, now: Date = new Date()): AmortDebt {
  if (debt.type === 'loan') {
    return {
      type: 'loan',
      balance: debt.balance,
      apr: debt.apr,
      minPayment: debt.minPayment,
      remainingInstallments: debt.remainingInstallments,
      deferredMonths: monthsUntilFirstPayment(debt.firstPaymentDate, now),
    }
  }
  return {
    type: 'card',
    balance: debt.balance,
    apr: debt.apr,
    minPayment: calcCardObligation({
      minPayment: debt.minPayment,
      installmentsList: debt.installments,
    }),
  }
}

export function debtMonthsToPayoff(debt: Debt): number {
  return calcDebtTimeline(toAmortDebt(debt)).months
}

export function useDebtPayoffPlan(): UseDebtPayoffPlan {
  const cards = useCardsStore()
  const settings = useSettingsStore()

  const sortable = computed(() =>
    cards.state.items.map((d) => ({ id: d.id, apr: d.apr, balance: d.balance }))
  )

  const sortedDebtIds = computed(() => {
    const sorted =
      settings.state.payoffMethod === 'snowball'
        ? sortBySnowball(sortable.value)
        : sortByAvalanche(sortable.value)
    return sorted.map((d) => d.id)
  })

  const debtFreeOutlook = computed(() =>
    calcDebtFreeOutlook(cards.state.items.map((d) => toAmortDebt(d)))
  )
  const debtFreeDate = computed(() =>
    debtFreeOutlook.value.kind === 'date' ? debtFreeOutlook.value.date : null
  )
  const totalBalance = computed(() => cards.state.items.reduce((acc, d) => acc + d.balance, 0))
  const totalInterest = computed(() =>
    cards.state.items.reduce((acc, d) => acc + calcDebtTimeline(toAmortDebt(d)).totalInterest, 0)
  )

  return {
    debtFreeDate,
    debtFreeOutlook,
    totalBalance,
    totalInterest,
    sortedDebtIds,
  }
}
