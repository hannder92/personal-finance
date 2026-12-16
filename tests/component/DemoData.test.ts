import { fireEvent, render, screen, waitFor } from '@testing-library/vue'
import { createTestingPinia } from '@pinia/testing'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import DemoBanner from '@/components/demo/DemoBanner.vue'
import DemoInvite from '@/components/demo/DemoInvite.vue'
import { useDemoData } from '@/composables/useDemoData'
import { i18n } from '@/i18n'
import { DEMO_FLAG_KEY } from '@/lib/storage/keys'
import { useCardsStore } from '@/stores/cardsStore'
import { useIncomeStore } from '@/stores/incomeStore'
import { useSettingsStore } from '@/stores/settingsStore'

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

  it('"start with my own data" empties every store and hides the banner', async () => {
    render(DemoBanner, { global: { plugins: plugins() } })
    const { loadDemo } = useDemoData()
    await loadDemo()
    await waitFor(() => expect(screen.getByTestId('demo-banner')).toBeTruthy())

    await fireEvent.click(screen.getByTestId('demo-exit'))

    await waitFor(() => expect(screen.queryByTestId('demo-banner')).toBeNull())
    expect(useIncomeStore().state.grossSalary).toBe(0)
    expect(useCardsStore().state.items).toHaveLength(0)
    expect(useSettingsStore().state.lang).toBe('es')
    expect(localStorage.getItem(DEMO_FLAG_KEY)).toBeNull()
  })
})
