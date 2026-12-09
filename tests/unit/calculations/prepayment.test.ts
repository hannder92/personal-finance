import { describe, expect, it } from 'vitest'
import {
  comparePrepaymentPlan,
  simulatePrepaymentPlan,
  sortDebtIds,
  type PrepaymentDebt,
  type PrepaymentPlanInput,
} from '@/lib/calculations/prepayment'
import { calcDebtTimeline } from '@/lib/calculations/amortization'

function monthlyRate(tea: number): number {
  return Math.pow(1 + tea / 100, 1 / 12) - 1
}

function cuota(balance: number, tea: number, n: number): number {
  const r = monthlyRate(tea)
  return (balance * r) / (1 - Math.pow(1 + r, -n))
}

const loan: PrepaymentDebt = {
  id: 'loan',
  balance: 50_000_000,
  apr: 22,
  payment: cuota(50_000_000, 22, 60),
  remainingInstallments: 60,
}

const card: PrepaymentDebt = {
  id: 'card',
  balance: 5_000_000,
  apr: 30,
  payment: 300_000,
}

function input(overrides: Partial<PrepaymentPlanInput> = {}): PrepaymentPlanInput {
  return {
    debts: [loan],
    extraMonthly: 0,
    lumpSums: [],
    order: 'avalanche',
    mode: 'term',
    startCalendarMonth: 0,
    ...overrides,
  }
}

describe('lib/calculations/prepayment', () => {
  it('pays a loan in exactly its remaining installments when the cuota is the annuity', () => {
    const result = simulatePrepaymentPlan(input())
    expect(result.months).toBe(60)
    const expectedInterest = loan.payment * 60 - loan.balance
    expect(Math.abs(result.totalInterest - expectedInterest)).toBeLessThan(5)
  })

  it('term mode: a monthly extra shortens the loan and cuts interest, keeping the cuota', () => {
    const result = comparePrepaymentPlan(input({ extraMonthly: 500_000 }))
    expect(result.baseline.months).toBe(60)
    expect(result.plan.months).toBeLessThan(60)
    expect(result.monthsSaved).toBe(result.baseline.months - result.plan.months)
    expect(result.interestSaved).toBeGreaterThan(0)
    expect(result.plan.cuotaByMonth[10]).toBeCloseTo(loan.payment, 6)
  })

  it('payment mode: an abono keeps the term and lowers the cuota from the next month', () => {
    // Start in October (9); the December (11) lump sum lands in simulation month 3.
    const result = comparePrepaymentPlan(
      input({
        mode: 'payment',
        startCalendarMonth: 9,
        lumpSums: [{ calendarMonth: 11, amount: 1_000_000 }],
      })
    )
    const cuotas = result.plan.cuotaByMonth
    expect(cuotas[2]).toBeCloseTo(loan.payment, 6)
    expect(cuotas[3]!).toBeLessThan(loan.payment)
    expect(result.plan.months).toBe(60)
    expect(result.interestSaved).toBeGreaterThan(0)
  })

  it('lump sums repeat every year in their calendar month', () => {
    const once = simulatePrepaymentPlan(
      input({ mode: 'payment', lumpSums: [{ calendarMonth: 0, amount: 1_000_000 }] })
    )
    // January = months 1, 13, 25…: the cuota steps down right after each one.
    expect(once.cuotaByMonth[1]!).toBeLessThan(once.cuotaByMonth[0]!)
    expect(once.cuotaByMonth[12]).toBeCloseTo(once.cuotaByMonth[11]!, 6)
    expect(once.cuotaByMonth[13]!).toBeLessThan(once.cuotaByMonth[12]!)
  })

  it('avalanche sends the extra to the highest rate; snowball to the smallest balance', () => {
    const big = { id: 'big', balance: 20_000_000, apr: 30, payment: 800_000 }
    const small = { id: 'small', balance: 4_000_000, apr: 15, payment: 200_000 }
    expect(sortDebtIds([small, big], 'avalanche')).toEqual(['big', 'small'])
    expect(sortDebtIds([big, small], 'snowball')).toEqual(['small', 'big'])

    const base = { debts: [big, small], extraMonthly: 1_000_000 }
    const avalanche = simulatePrepaymentPlan(input({ ...base, order: 'avalanche' }))
    const snowball = simulatePrepaymentPlan(input({ ...base, order: 'snowball' }))
    const month = (r: typeof avalanche, id: string) => r.perDebt.find((d) => d.id === id)!.months
    expect(month(snowball, 'small')).toBeLessThan(month(avalanche, 'small'))
    expect(avalanche.totalInterest).toBeLessThan(snowball.totalInterest)
  })

  it('term mode rolls a finished debt cuota into the next one, even with no extra', () => {
    const result = comparePrepaymentPlan(input({ debts: [loan, card] }))
    const cardDone = result.plan.perDebt.find((d) => d.id === 'card')!.months
    expect(cardDone).toBeLessThan(60)
    expect(result.plan.months).toBeLessThan(result.baseline.months)
    expect(result.interestSaved).toBeGreaterThan(0)
  })

  it('payment mode does not roll freed cuotas over', () => {
    const result = comparePrepaymentPlan(input({ debts: [loan, card], mode: 'payment' }))
    expect(result.plan.months).toBe(result.baseline.months)
    expect(result.interestSaved).toBe(0)
  })

  it('reports a debt that never ends when the cuota does not cover the interest', () => {
    const stuck = { id: 'stuck', balance: 10_000_000, apr: 30, payment: 100_000 }
    const result = comparePrepaymentPlan(input({ debts: [stuck] }))
    expect(result.baseline.months).toBe(Number.POSITIVE_INFINITY)
    expect(result.baseline.totalInterest).toBe(Number.POSITIVE_INFINITY)
    expect(result.monthsSaved).toBe(0)
    expect(result.interestSaved).toBe(0)

    const rescued = comparePrepaymentPlan(input({ debts: [stuck], extraMonthly: 500_000 }))
    expect(Number.isFinite(rescued.plan.months)).toBe(true)
  })

  it('handles zero-rate debts and ignores paid-off debts and invalid amounts', () => {
    const zero = { id: 'zero', balance: 1_200_000, apr: 0, payment: 100_000 }
    const paid = { id: 'paid', balance: 0, apr: 25, payment: 100_000 }
    const result = simulatePrepaymentPlan(
      input({
        debts: [zero, paid],
        extraMonthly: -50_000,
        lumpSums: [{ calendarMonth: 0, amount: Number.NaN }],
      })
    )
    expect(result.months).toBe(12)
    expect(result.totalInterest).toBe(0)
    expect(result.perDebt.map((d) => d.id)).toEqual(['zero'])
  })

  it('returns an empty scenario when there are no debts', () => {
    const result = comparePrepaymentPlan(input({ debts: [] }))
    expect(result.plan).toEqual({ months: 0, totalInterest: 0, perDebt: [], cuotaByMonth: [] })
    expect(result.order).toEqual([])
  })

  it('baseline agrees with calcDebtTimeline when the loan cuota includes insurance', () => {
    // 18M at 18% E.A. over 36 cuotas: annuity ≈ $640.000; the bank cuota of $720.000
    // carries ≈ $80.000 of insurance that never amortizes the balance.
    const loan = {
      id: 'loan',
      balance: 18_000_000,
      apr: 18,
      payment: 720_000,
      remainingInstallments: 36,
    }
    const result = comparePrepaymentPlan(input({ debts: [loan] }))
    const timeline = calcDebtTimeline({
      type: 'loan',
      balance: 18_000_000,
      apr: 18,
      minPayment: 720_000,
      remainingInstallments: 36,
    })
    expect(result.baseline.months).toBe(36)
    expect(result.baseline.months).toBe(timeline.months)
    expect(Math.abs(result.baseline.totalInterest - timeline.totalInterest)).toBeLessThanOrEqual(2)
    // The user still pays the whole bank cuota every month.
    expect(result.baseline.cuotaByMonth[0]).toBeCloseTo(720_000, 0)
  })

  describe('firstPaymentMonth (loan disbursed, first cuota later)', () => {
    const later: PrepaymentDebt = { ...loan, firstPaymentMonth: 3 }

    it('places the first cuota in that month and keeps the remaining installments', () => {
      const now = simulatePrepaymentPlan(input())
      const result = simulatePrepaymentPlan(input({ debts: [later] }))
      expect(result.cuotaByMonth[0]).toBe(0)
      expect(result.cuotaByMonth[1]).toBe(0)
      expect(result.cuotaByMonth[2]).toBeCloseTo(loan.payment, 6)
      // 60 cuotas from month 3: last one in month 62, same interest (gap interest ignored).
      expect(result.months).toBe(62)
      expect(Math.abs(result.totalInterest - now.totalInterest)).toBeLessThan(1)
    })

    it('≤ 1 or undefined keeps the current behaviour', () => {
      const base = simulatePrepaymentPlan(input())
      expect(simulatePrepaymentPlan(input({ debts: [{ ...loan, firstPaymentMonth: 1 }] }))).toEqual(
        base
      )
      expect(
        simulatePrepaymentPlan(input({ debts: [{ ...loan, firstPaymentMonth: -4 }] }))
      ).toEqual(base)
    })

    it('a dormant loan neither receives abonos nor frees cuota to roll over', () => {
      // Avalanche targets the loan (22%) before this cheaper card (10%).
      const cheapCard: PrepaymentDebt = { ...card, apr: 10 }
      const run = (debts: PrepaymentDebt[]) =>
        simulatePrepaymentPlan(input({ debts, extraMonthly: 200_000, mode: 'term' }))
      const dormant = run([later, cheapCard])
      const active = run([loan, cheapCard])
      // Months 1–2 only charge the card's cuota: no phantom loan cuota rolls over.
      expect(dormant.cuotaByMonth[0]).toBeCloseTo(cheapCard.payment, 6)
      expect(dormant.cuotaByMonth[1]).toBeCloseTo(cheapCard.payment, 6)
      // The extra of months 1–2 goes to the card while the loan is dormant.
      const cardMonths = (r: typeof dormant) => r.perDebt.find((d) => d.id === 'card')!.months
      expect(cardMonths(dormant)).toBeLessThan(cardMonths(active))
    })

    it('the same loan due from today finishes sooner on the calendar but after as many cuotas', () => {
      const today = comparePrepaymentPlan(input({ extraMonthly: 300_000 }))
      const later2 = comparePrepaymentPlan(input({ debts: [later], extraMonthly: 300_000 }))
      expect(later2.plan.months - today.plan.months).toBe(2)
      expect(later2.monthsSaved).toBe(today.monthsSaved)
    })
  })

  it('a cuota rounded a few pesos under the annuity still follows the bank schedule', () => {
    // Real case: 94.806.436 at 18,57 % TEA, 82 cuotas → annuity ≈ 1.970.665, bank cuota 1.970.000.
    const rounded: PrepaymentDebt = {
      id: 'libranza',
      balance: 94_806_436,
      apr: 18.57,
      payment: 1_970_000,
      remainingInstallments: 82,
    }
    expect(simulatePrepaymentPlan(input({ debts: [rounded] })).months).toBe(82)
    // 0,22 % short (rate rounded on the statement): still the 78-cuota schedule.
    const second: PrepaymentDebt = {
      id: 'libranza2',
      balance: 88_611_995,
      apr: 18.57,
      payment: 1_888_000,
      remainingInstallments: 78,
    }
    expect(simulatePrepaymentPlan(input({ debts: [second] })).months).toBe(78)
    // Clearly short of the annuity (5 %): the schedule cannot hold, the loan runs longer.
    const short: PrepaymentDebt = { ...rounded, payment: 1_870_000 }
    expect(simulatePrepaymentPlan(input({ debts: [short] })).months).toBeGreaterThan(82)
  })
})
