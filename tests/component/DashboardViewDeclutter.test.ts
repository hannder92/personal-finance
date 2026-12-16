// Feature: 20261209-dashboard-declutter
import { render, screen } from '@testing-library/vue'
import { createTestingPinia } from '@pinia/testing'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createRouter, createMemoryHistory } from 'vue-router'
import DashboardView from '@/views/DashboardView.vue'
import { i18n } from '@/i18n'
import { mockIsDesktop } from '../helpers/mockMediaQuery'

vi.mock('@vueuse/core', () => ({
  useMediaQuery: () => mockIsDesktop,
}))

const router = createRouter({
  history: createMemoryHistory(),
  routes: [
    '/',
    '/allocation',
    '/income',
    '/networth',
    '/debts',
    '/variable',
    '/financial-freedom',
  ].map((path) => ({ path, component: { template: '<div />' } })),
})

type State = Record<string, { state: Record<string, unknown> }>

function mountDashboard(overrides: State = {}) {
  vi.stubGlobal('sessionStorage', {
    getItem: () => null,
    setItem: () => undefined,
    removeItem: () => undefined,
    clear: () => undefined,
    key: () => null,
    length: 0,
  } as Storage)
  return render(DashboardView, {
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
                theme: 'system',
                payoffMethod: 'avalanche',
                lastMonthSeen: '2026-12',
                projectionAnnualRatePercent: 0,
                deductRetencion: false,
                userName: '',
              },
            },
            income: {
              state: {
                grossSalary: 10_000_000,
                deductions: [],
                otherStreams: [],
                nonSalaryBenefits: [],
              },
            },
            expenses: { state: { items: [] } },
            cards: { state: { items: [] } },
            goals: { state: { items: [] } },
            assets: { state: { items: [] } },
            variableExpenses: { state: { items: [] } },
            allocation: { state: { needs: 50, wants: 30, savings: 20 } },
            snapshots: { state: { items: [] } },
            ...overrides,
          },
        }),
      ],
      stubs: {
        SavingsProjectionChart: { template: '<div data-testid="savings-projection-chart" />' },
        CashFlowChart: { template: '<div data-testid="cashflow-chart-stub" />' },
      },
    },
  })
}

describe('DashboardView — declutter (20261209)', () => {
  beforeEach(() => {
    // Desktop shows the analysis tier without the toggle.
    mockIsDesktop.value = true
  })

  it('viable savings rule: shows the 50/30/20 donut and hides the savings gap card', () => {
    mountDashboard()
    expect(screen.getByTestId('dashboard-donut')).toBeTruthy()
    expect(screen.queryByTestId('dashboard-savings-gap')).toBeNull()
  })

  it('non-viable savings rule: shows only the savings gap alert, never the donut', () => {
    mountDashboard({
      expenses: {
        state: {
          items: [{ id: 'e1', name: 'Arriendo', amount: 9_000_000, category: 'vivienda' }],
        },
      },
    })
    expect(screen.getByTestId('dashboard-savings-gap')).toBeTruthy()
    expect(screen.queryByTestId('dashboard-donut')).toBeNull()
    expect(screen.queryByTestId('donut-insight')).toBeNull()
  })

  it('keeps a single projection chart', () => {
    mountDashboard()
    expect(screen.getAllByTestId('savings-projection-chart')).toHaveLength(1)
    expect(screen.queryByTestId('projection-chart')).toBeNull()
  })

  it('merges freedom, runway and passive coverage into one card, hidden without assets', () => {
    mountDashboard()
    expect(screen.queryByTestId('independence-card')).toBeNull()
    expect(screen.queryByTestId('runway-card')).toBeNull()
    expect(screen.queryByTestId('passive-coverage-compact')).toBeNull()
    expect(screen.queryByTestId('financial-freedom-compact')).toBeNull()
  })

  it('shows the independence card once there are liquid assets', () => {
    mountDashboard({
      assets: {
        state: {
          items: [
            { id: 'a1', name: 'Ahorros', value: 5_000_000, type: 'savings', annualRatePercent: 0 },
          ],
        },
      },
    })
    expect(screen.getByTestId('independence-card')).toBeTruthy()
  })

  it('collapses the empty cash flow chart to a single line', () => {
    mountDashboard()
    expect(screen.getByTestId('dashboard-flow-empty').textContent).toMatch(/dos meses/)
    expect(screen.queryByTestId('cashflow-chart-stub')).toBeNull()
  })

  it('renders the cash flow chart once two months are closed', () => {
    const snap = (month: string) => ({
      id: `s-${month}`,
      month,
      capturedAt: `${month}-28T00:00:00.000Z`,
      netIncome: 8_000_000,
      totalFixedExpenses: 3_000_000,
      totalVariableSpent: 1_000_000,
      totalDebt: 0,
      dti: 0,
      savingsRate: 0,
      netWorth: 0,
      healthScore: null,
      debtPayments: 0,
    })
    mountDashboard({ snapshots: { state: { items: [snap('2026-10'), snap('2026-11')] } } })
    expect(screen.getByTestId('cashflow-chart-stub')).toBeTruthy()
    expect(screen.queryByTestId('dashboard-flow-empty')).toBeNull()
  })
})
