import { render, screen } from '@testing-library/vue'
import { createTestingPinia } from '@pinia/testing'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createRouter, createMemoryHistory } from 'vue-router'
import DebtStatusCard from '@/components/dashboard/DebtStatusCard.vue'
import { i18n } from '@/i18n'

const router = createRouter({
  history: createMemoryHistory(),
  routes: [
    { path: '/', component: { template: '<div />' } },
    { path: '/debts', component: { template: '<div />' } },
  ],
})

const loan = {
  id: 'l1',
  type: 'loan',
  name: 'Crédito',
  balance: 10_000_000,
  apr: 0,
  minPayment: 1_000_000,
  remainingInstallments: 10,
  payrollDeducted: false,
}

function mount(opts: { items?: unknown[]; snapshots?: unknown[]; extraMonthly?: number } = {}) {
  return render(DebtStatusCard, {
    global: {
      plugins: [
        i18n,
        router,
        createTestingPinia({
          createSpy: vi.fn,
          stubActions: false,
          initialState: {
            settings: {
              state: {
                lang: 'es',
                currency: 'COP',
                payoffMethod: 'avalanche',
                prepayment: {
                  extraMonthly: opts.extraMonthly ?? 0,
                  primaAbono: 0,
                  cesantiasInterestAbono: 0,
                  mode: 'term',
                },
              },
            },
            cards: { state: { items: opts.items ?? [loan] } },
            income: {
              state: { grossSalary: 0, deductions: [], otherStreams: [], nonSalaryBenefits: [] },
            },
            snapshots: { state: { items: opts.snapshots ?? [] } },
          },
        }),
      ],
    },
  })
}

describe('DebtStatusCard', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 11, 9))
  })
  afterEach(() => vi.useRealTimers())

  it('shows the debt-free date as hero, plus total debt and this month cuota', () => {
    mount()
    // 10 cuotas of 1M at 0% from December 2026 → last one in September 2027.
    expect(screen.getByTestId('debt-status-free-date').textContent).toMatch(/septiembre.*2027/i)
    expect(screen.getByTestId('debt-status-free-date').textContent).toMatch(/Libre de deudas en/)
    expect(screen.getByTestId('debt-status-summary').textContent).toMatch(
      /Debes.*10\.000\.000.*Cuotas de este mes.*1\.000\.000/
    )
  })

  it('uses the persisted abonos plan for the date', () => {
    mount({ extraMonthly: 1_000_000 })
    // 2M per month → 5 months: April 2027.
    expect(screen.getByTestId('debt-status-free-date').textContent).toMatch(/abril.*2027/i)
  })

  it('flags a debt that never ends in red', () => {
    mount({
      items: [
        {
          id: 'c1',
          type: 'card',
          name: 'Visa',
          balance: 5_000_000,
          limit: 6_000_000,
          apr: 30,
          minPayment: 10_000,
          dueDate: null,
          installments: [],
        },
      ],
    })
    expect(screen.getByTestId('debt-status-never')).toBeTruthy()
    expect(screen.queryByTestId('debt-status-free-date')).toBeNull()
  })

  it('shows the trend against the last closed month', () => {
    mount({
      snapshots: [
        { month: '2026-10', totalDebt: 12_000_000 },
        { month: '2026-11', totalDebt: 11_000_000 },
      ],
    })
    const trend = screen.getByTestId('debt-status-trend')
    expect(trend.dataset.direction).toBe('down')
    expect(trend.textContent).toMatch(/1\.000\.000 menos.*noviembre/i)
  })

  it('is hidden without debts', () => {
    mount({ items: [] })
    expect(screen.queryByTestId('debt-status-card')).toBeNull()
  })
})
