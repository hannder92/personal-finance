import { render, screen } from '@testing-library/vue'
import { createTestingPinia } from '@pinia/testing'
import { describe, expect, it, vi } from 'vitest'
import { createRouter, createMemoryHistory } from 'vue-router'
import VariableBudgetsCard from '@/components/dashboard/VariableBudgetsCard.vue'
import { i18n } from '@/i18n'

const router = createRouter({
  history: createMemoryHistory(),
  routes: [
    { path: '/', component: { template: '<div />' } },
    { path: '/variable', component: { template: '<div />' } },
  ],
})

type Cat = { name: string; budget: number; spent: number }

function mount(cats: Cat[]) {
  return render(VariableBudgetsCard, {
    global: {
      plugins: [
        i18n,
        router,
        createTestingPinia({
          createSpy: vi.fn,
          stubActions: false,
          initialState: {
            settings: { state: { lang: 'es', currency: 'COP' } },
            variableExpenses: {
              state: {
                items: cats.map((c, i) => ({ id: `v${i}`, icon: 'tag', ...c })),
              },
            },
          },
        }),
      ],
    },
  })
}

describe('VariableBudgetsCard', () => {
  it('shows spent vs budget per category, worst first, with semantic status', () => {
    mount([
      { name: 'Mercado', budget: 900_000, spent: 520_000 },
      { name: 'Transporte', budget: 300_000, spent: 310_000 },
      { name: 'Restaurantes', budget: 250_000, spent: 210_000 },
    ])
    const rows = screen.getAllByTestId('budget-row')
    expect(rows.map((r) => r.dataset.status)).toEqual(['red', 'amber', 'green'])
    expect(rows[0]!.textContent).toMatch(/Transporte.*Te pasaste \$\s?10\.000/)
    expect(rows[2]!.textContent).toMatch(/Mercado.*Quedan \$\s?380\.000/)
    expect(screen.getByTestId('budgets-total').textContent).toMatch(/1\.040\.000.*1\.450\.000/)
  })

  it('shows categories with a budget even when nothing has been spent yet', () => {
    mount([{ name: 'Mercado', budget: 900_000, spent: 0 }])
    expect(screen.getAllByTestId('budget-row')).toHaveLength(1)
    expect(screen.queryByTestId('budgets-empty')).toBeNull()
  })

  it('caps the list at four and says how many are hidden', () => {
    mount(['A', 'B', 'C', 'D', 'E', 'F'].map((name) => ({ name, budget: 100_000, spent: 10_000 })))
    expect(screen.getAllByTestId('budget-row')).toHaveLength(4)
    expect(screen.getByText('+2 categorías más')).toBeTruthy()
  })

  it('without budgets shows a contextual empty state and a create link', () => {
    mount([{ name: 'Sin presupuesto', budget: 0, spent: 50_000 }])
    expect(screen.getByTestId('budgets-empty')).toBeTruthy()
    expect(screen.getByTestId('budgets-view-all').textContent).toMatch(/Crear presupuestos/)
  })
})
