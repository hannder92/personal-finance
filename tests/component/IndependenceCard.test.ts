import { render, screen } from '@testing-library/vue'
import { createTestingPinia } from '@pinia/testing'
import { describe, expect, it, vi } from 'vitest'
import { createRouter, createMemoryHistory } from 'vue-router'
import IndependenceCard from '@/components/dashboard/IndependenceCard.vue'
import { i18n } from '@/i18n'

const router = createRouter({
  history: createMemoryHistory(),
  routes: ['/', '/financial-freedom'].map((path) => ({ path, component: { template: '<div />' } })),
})

function mount(opts: { assets?: unknown[]; otherStreams?: unknown[]; expenses?: unknown[] } = {}) {
  return render(IndependenceCard, {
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
                deductRetencion: false,
                projectionAnnualRatePercent: 0,
              },
            },
            income: {
              state: {
                grossSalary: 8_000_000,
                deductions: [],
                otherStreams: opts.otherStreams ?? [],
                nonSalaryBenefits: [],
              },
            },
            expenses: {
              state: {
                items: opts.expenses ?? [
                  { id: 'e1', name: 'Vida', amount: 5_000_000, category: 'other' },
                ],
              },
            },
            assets: { state: { items: opts.assets ?? [] } },
            allocation: { state: { needs: 50, wants: 30, savings: 20 } },
          },
        }),
      ],
    },
  })
}

describe('IndependenceCard (20261209 merge of freedom, runway and passive coverage)', () => {
  it('is hidden without liquid assets or passive income', () => {
    mount()
    expect(screen.queryByTestId('independence-card')).toBeNull()
  })

  it('shows freedom progress, runway and passive coverage in one card', () => {
    mount({
      assets: [
        { id: 'a1', name: 'Ahorros', value: 30_000_000, type: 'savings', annualRatePercent: 0 },
      ],
    })
    // Target = 5M × 12 × 25 = 1.5B → 30M is 2%.
    expect(screen.getByTestId('independence-fi-progress').textContent).toMatch(/2% hacia la meta/)
    expect(screen.getByTestId('independence-runway').textContent).toMatch(/6 meses/)
    expect(screen.getByTestId('independence-passive').textContent).toMatch(/0%/)
    expect(screen.getByTestId('independence-detail-link').getAttribute('href')).toBe(
      '/financial-freedom'
    )
  })

  it('appears with passive income alone', () => {
    mount({
      otherStreams: [
        {
          id: 'p1',
          label: 'Arriendo',
          amount: 1_000_000,
          frequency: 'monthly',
          incomeClass: 'passive',
        },
      ],
    })
    expect(screen.getByTestId('independence-card')).toBeTruthy()
    expect(screen.getByTestId('independence-runway').textContent).toMatch(/Sin patrimonio líquido/)
    expect(screen.getByTestId('independence-passive').textContent).toMatch(/20%/)
  })

  it('does not claim "Goal reached!" when liquid assets exist but living expenses are 0', () => {
    mount({
      expenses: [],
      assets: [
        { id: 'a1', name: 'Ahorros', value: 10_000_000, type: 'savings', annualRatePercent: 0 },
      ],
    })
    expect(screen.getByTestId('independence-fi-progress').textContent).not.toMatch(
      /Meta alcanzada|Goal reached/i
    )
    expect(screen.getByTestId('independence-fi-progress').textContent).toMatch(/0%/)
  })
})
