import { mount } from '@vue/test-utils'
import { createTestingPinia } from '@pinia/testing'
import { describe, expect, it, vi } from 'vitest'
import SavingsCalculator from '@/components/fi/SavingsCalculator.vue'
import { i18n } from '@/i18n'

const LOAN = {
  id: 'l1',
  name: 'Libranza',
  type: 'loan',
  balance: 20_000_000,
  apr: 18,
  minPayment: 1_000_000,
  remainingInstallments: 24,
}

function mountCalculator(
  opts: { rate?: number; inflation?: number; extraMonthly?: number; loans?: unknown[] } = {}
) {
  return mount(SavingsCalculator, {
    global: {
      plugins: [
        i18n,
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
                lastMonthSeen: null,
                projectionAnnualRatePercent: opts.rate ?? 0,
                inflationPercent: opts.inflation ?? 0,
                userName: '',
                deductRetencion: true,
                prepayment: {
                  extraMonthly: opts.extraMonthly ?? 0,
                  primaAbono: 0,
                  cesantiasInterestAbono: 0,
                  mode: 'term',
                },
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
            cards: { state: { items: opts.loans ?? [] } },
            assets: { state: { items: [] } },
            allocation: { state: { needs: 50, wants: 30, savings: 20 } },
          },
        }),
      ],
      stubs: { Line: { template: '<div />' } },
    },
  })
}

const value = (w: ReturnType<typeof mountCalculator>, id: string) =>
  Number(w.get(`[data-testid="${id}"]`).attributes('data-value'))

describe('SavingsCalculator', () => {
  it('starts from the feasible saving and asks for a rate when it is 0', () => {
    const w = mountCalculator()
    const monthly = Number(
      (w.get('[data-testid="calculator-monthly"]').element as HTMLInputElement).value
    )
    expect(monthly).toBeGreaterThan(0)
    expect(w.find('[data-testid="calculator-need-rate"]').exists()).toBe(true)
    expect(value(w, 'calculator-final')).toBe(Math.round(monthly * 120))
    expect(w.find('[data-testid="calculator-include-debts"]').exists()).toBe(false)
  })

  it("shows the total in today's money only when there is inflation", async () => {
    expect(
      mountCalculator({ rate: 9 }).find('[data-testid="calculator-final-today"]').exists()
    ).toBe(false)
    const w = mountCalculator({ rate: 9, inflation: 5 })
    await w.get('[data-testid="calculator-years"]').setValue('10')
    const ratio = value(w, 'calculator-final') / value(w, 'calculator-final-today')
    expect(ratio).toBeCloseTo(1.05 ** 10, 4)
  })

  it('compounds a typed saving at the rate for the chosen years', async () => {
    const w = mountCalculator({ rate: 10 })
    await w.get('[data-testid="calculator-monthly"]').setValue('600000')
    await w.get('[data-testid="calculator-years"]').setValue('10')
    expect(value(w, 'calculator-final')).toBe(119_918_314)
    expect(w.get('[data-testid="calculator-contributed"]').text()).toContain('72.000.000')
    expect(w.find('[data-testid="calculator-need-rate"]').exists()).toBe(false)
  })

  it('applies the debt plan: abono out of the saving, freed cuotas saved after payoff', async () => {
    const w = mountCalculator({ rate: 10, extraMonthly: 300_000, loans: [LOAN] })
    await w.get('[data-testid="calculator-monthly"]').setValue('600000')
    expect(w.get('[data-testid="calculator-debts-hint"]').text()).toContain('300.000')
    expect(w.get('[data-testid="calculator-debts-hint"]').text()).toContain('1.600.000')
    const withDebts = value(w, 'calculator-final')
    await w.get('[data-testid="calculator-include-debts"]').setValue(false)
    expect(w.find('[data-testid="calculator-debts-hint"]').exists()).toBe(false)
    expect(value(w, 'calculator-final')).toBe(119_918_314)
    expect(withDebts).toBeGreaterThan(119_918_314)
  })

  it('keeps the years between 1 and 50', async () => {
    const w = mountCalculator()
    await w.get('[data-testid="calculator-years"]').setValue('80')
    expect(w.text()).toContain('En 50 años tendrías')
    await w.get('[data-testid="calculator-years"]').setValue('0')
    expect(w.text()).toContain('En 1 año tendrías')
  })
})
