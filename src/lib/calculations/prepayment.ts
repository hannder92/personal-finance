// Multi-debt prepayment simulator (abonos a capital). Pure month-by-month simulation:
// every debt accrues interest at its TEA-equivalent monthly rate, pays its cuota, and
// the extra money (monthly extra + recurring lump sums) goes to one target debt at a
// time in avalanche or snowball order.

import { holdsSchedule } from './amortization'
import { sortByAvalanche, sortBySnowball } from './payoff-strategy'

export type PrepaymentMode = 'term' | 'payment'
export type PayoffOrder = 'avalanche' | 'snowball'

export interface PrepaymentDebt {
  id: string
  balance: number
  /** TEA as percent (Superfinanciera convention). */
  apr: number
  /** Monthly cuota (card: minimum + active deferred installments). */
  payment: number
  /** Remaining installments for loans; 0/undefined when the term is open (cards). */
  remainingInstallments?: number
  /**
   * Simulation month (1-based) of the first cuota; undefined/≤1 = due from month 1.
   * Until then the debt is dormant: no cuota, no abonos and no interest. Interest a
   * bank accrues between disbursement and the first cuota is deliberately ignored,
   * so a loan with a later first payment amortizes exactly like one starting today,
   * just shifted in time.
   */
  firstPaymentMonth?: number
}

export interface LumpSum {
  /** 0 = January … 11 = December; repeats every year. */
  calendarMonth: number
  amount: number
}

export interface PrepaymentPlanInput {
  debts: ReadonlyArray<PrepaymentDebt>
  extraMonthly: number
  lumpSums: ReadonlyArray<LumpSum>
  order: PayoffOrder
  /**
   * term: keep the cuota and shorten the loan; a finished debt's cuota rolls over to the
   * next target. payment: keep the term and recalculate the cuota after each abono; the
   * freed cuota stays with the user.
   */
  mode: PrepaymentMode
  /** Calendar month (0–11) of simulation month 1. */
  startCalendarMonth: number
}

export interface DebtPayoff {
  id: string
  /** Simulation month (1-based) of the last payment; Infinity when it never ends. */
  months: number
  interest: number
}

export interface PrepaymentScenario {
  /** Month of the last payment across all debts; Infinity when one never ends. */
  months: number
  totalInterest: number
  perDebt: DebtPayoff[]
  /** Sum of scheduled cuotas due in each simulated month (index 0 = month 1). */
  cuotaByMonth: number[]
}

export interface PrepaymentComparison {
  baseline: PrepaymentScenario
  plan: PrepaymentScenario
  monthsSaved: number
  interestSaved: number
  /** Debt ids in the order the extra money is applied. */
  order: string[]
}

// 50 years: past this the cuota does not cover the interest and the debt never ends.
export const MAX_SIMULATION_MONTHS = 600

function monthlyRate(aprPercent: number): number {
  // TEA → monthly effective rate, (1 + TEA)^(1/12) − 1 (Superfinanciera; see ADR-1).
  return Math.pow(1 + aprPercent / 100, 1 / 12) - 1
}

// French amortization cuota for `n` remaining months.
function annuity(balance: number, rate: number, n: number): number {
  if (n <= 0) return balance
  if (rate === 0) return balance / n
  return (balance * rate) / (1 - Math.pow(1 + rate, -n))
}

interface DebtState {
  id: string
  balance: number
  rate: number
  /** Capital + interest paid each month. */
  cuota: number
  originalCuota: number
  /** Part of the user's cuota above the loan annuity (insurance, fees): never capital. */
  charges: number
  termLeft: number
  interest: number
  doneMonth: number
  startMonth: number
}

function sanitize(value: number): number {
  return Number.isFinite(value) && value > 0 ? value : 0
}

export function sortDebtIds(debts: ReadonlyArray<PrepaymentDebt>, order: PayoffOrder): string[] {
  const sortable = debts
    .filter((d) => d.balance > 0)
    .map((d) => ({ id: d.id, apr: d.apr, balance: d.balance }))
  const sorted = order === 'snowball' ? sortBySnowball(sortable) : sortByAvalanche(sortable)
  return sorted.map((d) => d.id)
}

export function simulatePrepaymentPlan(input: PrepaymentPlanInput): PrepaymentScenario {
  const order = sortDebtIds(input.debts, input.order)
  const states: DebtState[] = input.debts
    .filter((d) => d.balance > 0)
    .map((d) => {
      const rate = monthlyRate(sanitize(d.apr))
      const payment = sanitize(d.payment)
      const termLeft = Math.max(0, Math.floor(d.remainingInstallments ?? 0))
      // Same rule as calcDebtTimeline: with a bank schedule, only the annuity amortizes;
      // the rest of the cuota is a charge that stops when the loan ends.
      const annuityCuota = termLeft > 0 ? annuity(d.balance, rate, termLeft) : payment
      const cuota = termLeft > 0 && holdsSchedule(payment, annuityCuota) ? annuityCuota : payment
      return {
        id: d.id,
        balance: d.balance,
        rate,
        cuota,
        originalCuota: cuota,
        charges: Math.max(0, payment - cuota),
        termLeft,
        interest: 0,
        doneMonth: 0,
        startMonth: Math.max(1, Math.floor(d.firstPaymentMonth ?? 1)),
      }
    })
  const byId = new Map(states.map((s) => [s.id, s]))
  const extraMonthly = sanitize(input.extraMonthly)
  const rollover = input.mode === 'term'
  const cuotaByMonth: number[] = []

  for (let month = 1; month <= MAX_SIMULATION_MONTHS; month++) {
    if (states.every((s) => s.doneMonth > 0)) break
    const active = states.filter((s) => s.doneMonth === 0 && s.startMonth <= month)
    const started = states.filter((s) => s.startMonth <= month)
    // Only debts already charging a cuota commit budget that can roll over.
    const totalOriginalCuota = started.reduce((acc, s) => acc + s.originalCuota, 0)

    const calendarMonth = (input.startCalendarMonth + month - 1) % 12
    const lump = input.lumpSums
      .filter((l) => l.calendarMonth === calendarMonth)
      .reduce((acc, l) => acc + sanitize(l.amount), 0)

    cuotaByMonth.push(active.reduce((acc, s) => acc + s.cuota + s.charges, 0))

    let scheduledPaid = 0
    for (const s of active) {
      const interest = s.balance * s.rate
      s.interest += interest
      s.balance += interest
      const pay = Math.min(s.cuota, s.balance)
      s.balance -= pay
      scheduledPaid += pay
      if (s.termLeft > 0) s.termLeft -= 1
    }

    // In term mode the whole original cuota budget stays committed to debt, so a
    // finished (or partially paid) debt's cuota rolls over to the next target.
    let pool = extraMonthly + lump + (rollover ? totalOriginalCuota - scheduledPaid : 0)
    for (const id of order) {
      if (pool <= 0) break
      const s = byId.get(id)
      if (!s || s.balance <= 0 || s.startMonth > month) continue
      const pay = Math.min(pool, s.balance)
      s.balance -= pay
      pool -= pay
      if (!rollover && s.balance > 0 && s.termLeft > 0) {
        s.cuota = annuity(s.balance, s.rate, s.termLeft)
      }
    }

    for (const s of active) {
      // Sub-peso residue from floating point is treated as paid.
      if (s.balance < 0.5) {
        s.balance = 0
        s.doneMonth = month
      }
    }
  }

  const perDebt: DebtPayoff[] = states.map((s) => ({
    id: s.id,
    months: s.doneMonth > 0 ? s.doneMonth : Number.POSITIVE_INFINITY,
    interest: s.doneMonth > 0 ? Math.round(s.interest) : Number.POSITIVE_INFINITY,
  }))
  const months = perDebt.reduce((acc, d) => Math.max(acc, d.months), 0)
  const totalInterest = perDebt.reduce((acc, d) => acc + d.interest, 0)
  return { months, totalInterest, perDebt, cuotaByMonth }
}

// Plan vs paying only the cuotas (no extra, no lump sums, no rollover).
export function comparePrepaymentPlan(input: PrepaymentPlanInput): PrepaymentComparison {
  const baseline = simulatePrepaymentPlan({
    ...input,
    extraMonthly: 0,
    lumpSums: [],
    mode: 'payment',
  })
  const plan = simulatePrepaymentPlan(input)
  const finite = Number.isFinite(baseline.months) && Number.isFinite(plan.months)
  return {
    baseline,
    plan,
    monthsSaved: finite ? Math.max(0, baseline.months - plan.months) : 0,
    interestSaved:
      Number.isFinite(baseline.totalInterest) && Number.isFinite(plan.totalInterest)
        ? Math.max(0, baseline.totalInterest - plan.totalInterest)
        : 0,
    order: sortDebtIds(input.debts, input.order),
  }
}
