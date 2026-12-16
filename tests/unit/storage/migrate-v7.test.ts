import { beforeEach, describe, expect, it } from 'vitest'
import { migrate, migrations } from '@/lib/storage/migrate'
import { loadAppState, saveAppState } from '@/lib/storage/useAppStorage'
import { AppStateSchemaV6, AppStateSchemaV7, AppStateSchemaV8 } from '@/lib/storage/schema'
import { STORAGE_KEY } from '@/lib/storage/keys'

function v6Payload() {
  return {
    schemaVersion: 6,
    settings: {
      lang: 'es',
      currency: 'COP',
      theme: 'system',
      payoffMethod: 'snowball',
      onboarding: { done: true, currentStep: 0 },
      lastMonthSeen: '2026-11',
      projectionAnnualRatePercent: 8,
      deductRetencion: true,
      userName: 'Johann',
    },
    income: { grossSalary: 8_000_000, deductions: [], otherStreams: [], nonSalaryBenefits: [] },
    expenses: [],
    cards: [
      {
        id: '11111111-1111-4111-8111-111111111111',
        type: 'loan',
        name: 'Crédito libre inversión',
        balance: 30_000_000,
        apr: 18,
        minPayment: 1_000_000,
        remainingInstallments: 40,
        payrollDeducted: true,
        installments: [],
      },
      {
        id: '22222222-2222-4222-8222-222222222222',
        type: 'card',
        name: 'Visa',
        balance: 2_000_000,
        limit: 5_000_000,
        apr: 28,
        minPayment: 150_000,
        dueDate: '2026-12-15',
        installments: [],
      },
    ],
    goals: [],
    assets: [],
    variableExpenses: [],
    allocation: { needs: 50, wants: 30, savings: 20 },
    snapshots: [],
  }
}

describe('migrate V6 → V7 (persisted prepayment plan, loan first payment date)', () => {
  it('adds an empty prepayment plan, keeps every V6 field and bumps the version', () => {
    const input = v6Payload()
    expect(AppStateSchemaV6.safeParse(input).success).toBe(true)
    const out = migrations[7]!(input) as ReturnType<typeof v6Payload> & {
      settings: { prepayment: unknown }
    }
    expect(out.schemaVersion).toBe(7)
    expect(out.settings.prepayment).toEqual({
      extraMonthly: 0,
      primaAbono: 0,
      cesantiasInterestAbono: 0,
      mode: 'term',
    })
    expect(out.settings.userName).toBe('Johann')
    expect(out.settings.projectionAnnualRatePercent).toBe(8)
    expect(out.cards).toEqual(input.cards)
    expect('firstPaymentDate' in out.cards[0]!).toBe(false)
    expect(AppStateSchemaV7.safeParse(out).success).toBe(true)
  })

  it('V6 schema rejects a V7 payload (rollback safety)', () => {
    expect(AppStateSchemaV6.safeParse(migrate(v6Payload())).success).toBe(false)
  })

  it('V7 accepts a loan firstPaymentDate and rejects a malformed one', () => {
    const v7 = migrations[7]!(v6Payload()) as { cards: Array<Record<string, unknown>> }
    v7.cards[0]!.firstPaymentDate = '2027-02-02'
    expect(AppStateSchemaV7.safeParse(v7).success).toBe(true)
    v7.cards[0]!.firstPaymentDate = '02/02/2027'
    expect(AppStateSchemaV7.safeParse(v7).success).toBe(false)
  })

  it('rejects a negative prepayment amount or unknown mode', () => {
    const v7 = migrations[7]!(v6Payload()) as { settings: { prepayment: Record<string, unknown> } }
    v7.settings.prepayment.extraMonthly = -1
    expect(AppStateSchemaV7.safeParse(v7).success).toBe(false)
    v7.settings.prepayment.extraMonthly = 0
    v7.settings.prepayment.mode = 'faster'
    expect(AppStateSchemaV7.safeParse(v7).success).toBe(false)
  })
})

describe('storage boundary (prepayment plan survives the latest schema)', () => {
  beforeEach(() => localStorage.clear())

  it('loadAppState migrates a stored V6 payload', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(v6Payload()))
    const { state, migrated, parseError } = loadAppState()
    expect(parseError).toBeNull()
    expect(migrated).toBe(true)
    expect(state?.schemaVersion).toBe(8)
    expect(state?.settings.prepayment.mode).toBe('term')
  })

  it('round-trips the prepayment plan and a loan firstPaymentDate', () => {
    const latest = AppStateSchemaV8.parse(migrate(v6Payload()))
    latest.settings.prepayment = {
      extraMonthly: 500_000,
      primaAbono: 1_000_000,
      cesantiasInterestAbono: 200_000,
      mode: 'payment',
    }
    const loan = latest.cards[0]!
    if (loan.type === 'loan') loan.firstPaymentDate = '2027-02-02'
    expect(saveAppState(latest)).toEqual({ ok: true })
    const { state } = loadAppState()
    expect(state?.settings.prepayment).toEqual(latest.settings.prepayment)
    const reloaded = state?.cards[0]
    expect(reloaded?.type === 'loan' && reloaded.firstPaymentDate).toBe('2027-02-02')
  })
})
