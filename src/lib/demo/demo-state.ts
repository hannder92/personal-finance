import { AppStateSchemaV8, type AppStateV8 } from '@/lib/storage/schema'
import { applyColombiaPresets } from '@/lib/tax/colombia/presets'
import { formatYearMonth } from '@/lib/date/month'

// A fictional Colombian profile so a first-time visitor can see every screen with
// numbers before typing their own. Pure data: dates are relative to `now` so the
// demo never looks stale (closed months, a card due in two days, goal horizons).

type Lang = 'es' | 'en'

const LABELS = {
  es: {
    userName: 'Laura',
    freelance: 'Proyectos freelance',
    dividends: 'Dividendos',
    prima: 'Prima de servicios',
    food: 'Bono de alimentación',
    rent: 'Arriendo',
    utilities: 'Servicios públicos',
    phone: 'Internet y celular',
    health: 'Plan complementario de salud',
    streaming: 'Streaming',
    gym: 'Gimnasio',
    card: 'Tarjeta Visa',
    laptop: 'Portátil',
    loan: 'Crédito libre inversión',
    payroll: 'Crédito de libranza',
    emergency: 'Fondo de emergencia',
    trip: 'Viaje a Japón',
    savings: 'Cuenta de ahorros',
    cdt: 'CDT',
    fund: 'Fondo de inversión',
    motorbike: 'Moto',
    groceries: 'Mercado',
    transport: 'Transporte',
    dining: 'Restaurantes',
    leisure: 'Ocio',
  },
  en: {
    userName: 'Laura',
    freelance: 'Freelance projects',
    dividends: 'Dividends',
    prima: 'Prima de servicios',
    food: 'Meal allowance',
    rent: 'Rent',
    utilities: 'Utilities',
    phone: 'Internet and phone',
    health: 'Private health plan',
    streaming: 'Streaming',
    gym: 'Gym',
    card: 'Visa card',
    laptop: 'Laptop',
    loan: 'Personal loan',
    payroll: 'Payroll-deducted loan',
    emergency: 'Emergency fund',
    trip: 'Trip to Japan',
    savings: 'Savings account',
    cdt: 'Term deposit (CDT)',
    fund: 'Investment fund',
    motorbike: 'Motorbike',
    groceries: 'Groceries',
    transport: 'Transport',
    dining: 'Dining out',
    leisure: 'Leisure',
  },
} as const satisfies Record<Lang, Record<string, string>>

const GROSS_SALARY = 6_500_000

// Fixed ids keep the demo reproducible across loads and tests.
function demoId(n: number): string {
  return `de000000-0000-4000-8000-${String(n).padStart(12, '0')}`
}

function isoDate(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function addDays(now: Date, days: number): Date {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + days)
}

function addMonths(now: Date, months: number, day = 1): Date {
  return new Date(now.getFullYear(), now.getMonth() + months, day)
}

// Closed months, oldest first: a slow, believable improvement in debt and net worth.
const HISTORY = [
  {
    netWorth: 3_900_000,
    totalDebt: 28_900_000,
    income: 6_620_000,
    variable: 1_820_000,
    health: 74,
  },
  {
    netWorth: 4_600_000,
    totalDebt: 28_100_000,
    income: 6_910_000,
    variable: 1_640_000,
    health: 78,
  },
  {
    netWorth: 5_100_000,
    totalDebt: 27_400_000,
    income: 6_700_000,
    variable: 1_710_000,
    health: 80,
  },
  {
    netWorth: 5_600_000,
    totalDebt: 26_800_000,
    income: 7_050_000,
    variable: 1_580_000,
    health: 83,
  },
] as const

// Spending follows the calendar so the pace badge reads "on track" whatever day the
// demo is opened; dining runs a bit hot to show an amber/red budget.
const PACE = [0.85, 0.75, 1.2, 0.4] as const

function spentSoFar(budget: number, pace: number, now: Date): number {
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate()
  const elapsed = now.getDate() / daysInMonth
  return Math.floor(Math.min(budget * 1.05, budget * elapsed * pace) / 10_000) * 10_000
}

export function buildDemoState(now: Date = new Date(), lang: Lang = 'es'): AppStateV8 {
  const l = LABELS[lang]
  const fixed = 2_355_000
  const cashDebt = 1_085_000

  const deductions = applyColombiaPresets([], GROSS_SALARY, now).map((d, i) => ({
    ...d,
    id: demoId(100 + i),
  }))

  const snapshots = HISTORY.map((h, i) => {
    const monthDate = addMonths(now, i - HISTORY.length)
    const closedAt = addMonths(now, i - HISTORY.length + 1)
    const netIncome = h.income
    const savings = netIncome - fixed - h.variable - cashDebt
    return {
      id: demoId(900 + i),
      month: formatYearMonth(monthDate),
      capturedAt: closedAt.toISOString(),
      netIncome,
      totalFixedExpenses: fixed,
      totalVariableSpent: h.variable,
      totalDebt: h.totalDebt,
      debtPayments: cashDebt,
      dti: Math.round(((cashDebt + 290_000) / netIncome) * 1000) / 10,
      savingsRate: Math.round((savings / netIncome) * 1000) / 10,
      netWorth: h.netWorth,
      healthScore: h.health,
    }
  })

  const state: AppStateV8 = {
    schemaVersion: 8,
    settings: {
      lang,
      currency: 'COP',
      theme: 'system',
      payoffMethod: 'avalanche',
      onboarding: { done: true, currentStep: 0 },
      lastMonthSeen: formatYearMonth(now),
      projectionAnnualRatePercent: 9,
      inflationPercent: 5,
      withdrawalRatePercent: 4,
      fiDesiredYears: 20,
      deductRetencion: true,
      userName: l.userName,
      prepayment: { extraMonthly: 200_000, primaAbono: 0, cesantiasInterestAbono: 0, mode: 'term' },
    },
    income: {
      grossSalary: GROSS_SALARY,
      deductions,
      otherStreams: [
        {
          id: demoId(200),
          label: l.freelance,
          amount: 800_000,
          frequency: 'monthly',
          incomeClass: 'residual',
        },
        {
          id: demoId(201),
          label: l.dividends,
          amount: 450_000,
          frequency: 'quarterly',
          incomeClass: 'passive',
        },
        {
          id: '__prima__',
          isPrima: true,
          label: l.prima,
          amount: GROSS_SALARY / 2,
          frequency: 'semiannual',
          incomeClass: 'linear',
        },
      ],
      nonSalaryBenefits: [{ id: demoId(210), label: l.food, amount: 250_000 }],
    },
    expenses: [
      { id: demoId(300), name: l.rent, amount: 1_600_000, category: 'housing' },
      { id: demoId(301), name: l.utilities, amount: 260_000, category: 'utilities' },
      { id: demoId(302), name: l.phone, amount: 150_000, category: 'utilities' },
      { id: demoId(303), name: l.health, amount: 180_000, category: 'health' },
      { id: demoId(304), name: l.streaming, amount: 45_000, category: 'subscriptions' },
      { id: demoId(305), name: l.gym, amount: 120_000, category: 'other' },
    ],
    cards: [
      {
        id: demoId(400),
        type: 'card',
        name: l.card,
        limit: 8_000_000,
        balance: 2_400_000,
        minPayment: 180_000,
        apr: 28,
        dueDate: isoDate(addDays(now, 2)),
        installments: [
          { id: demoId(410), name: l.laptop, total: 3_600_000, installments: 12, paid: 4 },
        ],
      },
      {
        id: demoId(401),
        type: 'loan',
        name: l.loan,
        balance: 18_000_000,
        minPayment: 605_000,
        apr: 19.5,
        remainingInstallments: 40,
        payrollDeducted: false,
        firstPaymentDate: isoDate(addMonths(now, -20, 5)),
        installments: [],
      },
      {
        id: demoId(402),
        type: 'loan',
        name: l.payroll,
        balance: 6_000_000,
        minPayment: 290_000,
        apr: 14,
        remainingInstallments: 24,
        payrollDeducted: true,
        installments: [],
      },
    ],
    goals: [
      {
        id: demoId(500),
        name: l.emergency,
        target: 15_000_000,
        saved: 6_200_000,
        monthlyContrib: 500_000,
        targetDate: isoDate(addMonths(now, 18)),
        priority: 0,
        invested: false,
      },
      {
        id: demoId(501),
        name: l.trip,
        target: 12_000_000,
        saved: 2_500_000,
        monthlyContrib: 400_000,
        targetDate: isoDate(addMonths(now, 24)),
        priority: 1,
        invested: true,
      },
    ],
    assets: [
      { id: demoId(600), name: l.savings, value: 4_500_000, type: 'savings', annualRatePercent: 8 },
      { id: demoId(601), name: l.cdt, value: 6_200_000, type: 'investment', annualRatePercent: 10 },
      {
        id: demoId(602),
        name: l.fund,
        value: 14_000_000,
        type: 'investment',
        annualRatePercent: 11,
      },
      {
        id: demoId(603),
        name: l.motorbike,
        value: 7_500_000,
        type: 'vehicle',
        annualRatePercent: 0,
      },
    ],
    variableExpenses: [
      { id: demoId(700), name: l.groceries, icon: 'shopping-cart', budget: 900_000, spent: 0 },
      { id: demoId(701), name: l.transport, icon: 'wallet', budget: 300_000, spent: 0 },
      { id: demoId(702), name: l.dining, icon: 'wallet', budget: 350_000, spent: 0 },
      { id: demoId(703), name: l.leisure, icon: 'wallet', budget: 200_000, spent: 0 },
    ].map((v, i) => ({ ...v, spent: spentSoFar(v.budget, PACE[i] ?? 1, now) })),
    snapshots,
    allocation: { needs: 50, wants: 30, savings: 20 },
  }

  // Parsing fills schema defaults and fails loudly in tests if the demo drifts
  // from the persisted shape.
  return AppStateSchemaV8.parse(state)
}
