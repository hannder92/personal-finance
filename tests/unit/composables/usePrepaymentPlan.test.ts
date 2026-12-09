import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { ref } from 'vue'
import { usePrepaymentPlan } from '@/composables/usePrepaymentPlan'
import type { PrepaymentMode } from '@/lib/calculations/prepayment'
import { useCardsStore } from '@/stores/cardsStore'

const NOW = new Date(2026, 11, 9) // December 9, 2026

function plan() {
  return usePrepaymentPlan(
    {
      extraMonthly: ref(0),
      primaAbono: ref(0),
      cesantiasInterestAbono: ref(0),
      mode: ref<PrepaymentMode>('term'),
    },
    NOW
  )
}

function addLoan(firstPaymentDate?: string) {
  useCardsStore().addLoan({
    type: 'loan',
    name: 'Crédito',
    balance: 40_000_000,
    apr: 20,
    minPayment: 1_000_000,
    remainingInstallments: 0,
    ...(firstPaymentDate ? { firstPaymentDate } : {}),
  })
}

describe('composables/usePrepaymentPlan — firstPaymentDate', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('a loan whose first cuota is two months out is not charged this month', () => {
    addLoan('2027-02-02')
    const { cuotaNow, comparison } = plan()
    expect(cuotaNow.value).toBe(0)
    expect(comparison.value.plan.cuotaByMonth[2]).toBe(1_000_000)
  })

  it('the first cuota falls in February 2027 and the payoff date shifts by exactly two months', () => {
    addLoan()
    const today = plan()
    const todayMonths = today.comparison.value.baseline.months
    const todayDate = today.baselineDate.value!

    setActivePinia(createPinia())
    addLoan('2027-02-02')
    const later = plan()
    // Same number of cuotas, counted from the first one.
    expect(later.comparison.value.baseline.months - 2).toBe(todayMonths)
    expect(later.baselineDate.value).toEqual(
      new Date(todayDate.getFullYear(), todayDate.getMonth() + 2, 1)
    )
  })

  it('a first payment date in the past or this month changes nothing', () => {
    addLoan()
    const base = plan().comparison.value
    for (const date of ['2026-12-20', '2025-03-01']) {
      setActivePinia(createPinia())
      addLoan(date)
      const other = plan().comparison.value
      expect(other.plan.cuotaByMonth).toEqual(base.plan.cuotaByMonth)
      expect(other.baseline.months).toBe(base.baseline.months)
      expect(other.plan.totalInterest).toBe(base.plan.totalInterest)
    }
  })
})
