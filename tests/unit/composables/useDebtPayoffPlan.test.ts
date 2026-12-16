import { mount } from '@vue/test-utils'
import { createTestingPinia } from '@pinia/testing'
import { defineComponent } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import { toAmortDebt, useDebtPayoffPlan } from '@/composables/useDebtPayoffPlan'

function runPlan(initialState: Parameters<typeof createTestingPinia>[0]['initialState']) {
  let plan!: ReturnType<typeof useDebtPayoffPlan>
  mount(
    defineComponent({
      setup() {
        plan = useDebtPayoffPlan()
        return () => null
      },
    }),
    {
      global: {
        plugins: [
          createTestingPinia({
            createSpy: vi.fn,
            stubActions: false,
            initialState,
          }),
        ],
      },
    }
  )
  return plan
}

describe('composables/useDebtPayoffPlan', () => {
  it('TC-U-007 (AC-4.1, AC-4.4): debt-free date and sorted ids for two debts', () => {
    const plan = runPlan({
      settings: {
        state: {
          lang: 'es',
          currency: 'COP',
          theme: 'system',
          payoffMethod: 'avalanche',
          lastMonthSeen: null,
          onboarding: { done: true, currentStep: 0, totalSteps: 3 },
        },
      },
      cards: {
        state: {
          items: [
            {
              id: 'low-apr',
              name: 'Loan',
              type: 'card',
              balance: 2_000_000,
              apr: 15,
              minPayment: 150_000,
              installments: [],
            },
            {
              id: 'high-apr',
              name: 'Card',
              type: 'card',
              balance: 1_000_000,
              apr: 30,
              minPayment: 100_000,
              installments: [],
            },
          ],
        },
      },
    })
    expect(plan.debtFreeDate.value).toBeInstanceOf(Date)
    expect(plan.sortedDebtIds.value[0]).toBe('high-apr')
  })

  it('carries a future first payment date into the loan timeline', () => {
    const now = new Date(2026, 11, 9)
    const loan = {
      id: 'l',
      name: 'Libranza',
      type: 'loan' as const,
      balance: 94_806_436,
      apr: 18.57,
      minPayment: 1_970_000,
      remainingInstallments: 82,
      firstPaymentDate: '2027-02-02',
    }
    expect(toAmortDebt(loan, now)).toMatchObject({ deferredMonths: 2 })
    const { firstPaymentDate: _omit, ...withoutDate } = loan
    expect(toAmortDebt(withoutDate, now)).toMatchObject({ deferredMonths: 0 })
  })
})
