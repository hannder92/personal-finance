import { fireEvent, render, screen, waitFor } from '@testing-library/vue'
import { createTestingPinia } from '@pinia/testing'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import DemoBanner from '@/components/demo/DemoBanner.vue'
import DemoInvite from '@/components/demo/DemoInvite.vue'
import { useAppState } from '@/composables/useAppState'
import { useDemoData } from '@/composables/useDemoData'
import { i18n } from '@/i18n'
import { DEMO_FLAG_KEY } from '@/lib/storage/keys'
import { useCardsStore } from '@/stores/cardsStore'
import { useIncomeStore } from '@/stores/incomeStore'
import { useSettingsStore } from '@/stores/settingsStore'
import { useSnapshotsStore } from '@/stores/snapshotsStore'

const router = createRouter({
  history: createMemoryHistory(),
  routes: [{ path: '/', name: 'dashboard', component: { template: '<div />' } }],
})

function plugins() {
  return [
    i18n,
    router,
    createTestingPinia({
      createSpy: vi.fn,
      stubActions: false,
      initialState: { settings: { state: { lang: 'es', theme: 'dark', currency: 'COP' } } },
    }),
  ]
}

describe('Demo data', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('loads the sample profile from the dashboard invite and shows the banner', async () => {
    render(
      {
        components: { DemoInvite, DemoBanner },
        template: '<div><DemoBanner /><DemoInvite /></div>',
      },
      { global: { plugins: plugins() } }
    )
    expect(screen.queryByTestId('demo-banner')).toBeNull()

    await fireEvent.click(screen.getByTestId('demo-load'))

    await waitFor(() => expect(screen.getByTestId('demo-banner')).toBeTruthy())
    expect(useIncomeStore().state.grossSalary).toBeGreaterThan(0)
    expect(useCardsStore().state.items.length).toBe(3)
    // The visitor's theme choice is not overwritten by the demo.
    expect(useSettingsStore().state.theme).toBe('dark')
    expect(localStorage.getItem(DEMO_FLAG_KEY)).toBe('1')
  })

  it('"start with my own data" empties every store, clears lastMonthSeen, and hides the banner', async () => {
    render(DemoBanner, { global: { plugins: plugins() } })
    const { loadDemo } = useDemoData()
    await loadDemo()
    await waitFor(() => expect(screen.getByTestId('demo-banner')).toBeTruthy())
    expect(useSettingsStore().state.lastMonthSeen).toMatch(/^\d{4}-\d{2}$/)

    await fireEvent.click(screen.getByTestId('demo-exit'))

    await waitFor(() => expect(screen.queryByTestId('demo-banner')).toBeNull())
    expect(useIncomeStore().state.grossSalary).toBe(0)
    expect(useCardsStore().state.items).toHaveLength(0)
    expect(useSettingsStore().state.lang).toBe('es')
    expect(useSettingsStore().state.lastMonthSeen).toBeNull()
    expect(localStorage.getItem(DEMO_FLAG_KEY)).toBeNull()
  })

  it('hides the demo banner when all stores are empty even if the demo flag is set', async () => {
    render(DemoBanner, { global: { plugins: plugins() } })
    const { loadDemo, isDemo, forgetDemo } = useDemoData()
    await loadDemo()
    expect(isDemo.value).toBe(true)

    // Simulate clearing financial data while leaving DEMO_FLAG_KEY behind.
    useAppState().resetAppState()

    await waitFor(() => expect(screen.queryByTestId('demo-banner')).toBeNull())
    expect(isDemo.value).toBe(false)
    forgetDemo()
  })

  it('treats snapshots and non-salary benefits as existing data in hasAnyData', () => {
    render(DemoBanner, { global: { plugins: plugins() } })
    const { hasAnyData, forgetDemo } = useDemoData()
    forgetDemo()
    expect(hasAnyData.value).toBe(false)

    useIncomeStore().addBenefit({ label: 'Meal voucher', amount: 200_000 })
    expect(hasAnyData.value).toBe(true)

    useIncomeStore().state.nonSalaryBenefits.splice(0)
    expect(hasAnyData.value).toBe(false)

    useSnapshotsStore().setAll([
      {
        id: '11111111-1111-4111-8111-111111111111',
        month: '2026-11',
        capturedAt: '2026-12-01T00:00:00.000Z',
        netIncome: 5_000_000,
        totalFixedExpenses: 2_000_000,
        totalVariableSpent: 1_000_000,
        totalDebt: 0,
        debtPayments: 0,
        dti: 0,
        savingsRate: 40,
        netWorth: 10_000_000,
        healthScore: 80,
      },
    ])
    expect(hasAnyData.value).toBe(true)
  })
})
