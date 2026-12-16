// Feature: 20261002-proyecciones-reales · T-005
import { beforeEach, describe, expect, it } from 'vitest'
import { migrate, migrations } from '@/lib/storage/migrate'
import { loadAppState } from '@/lib/storage/useAppStorage'
import { AppStateSchemaV7, AppStateSchemaV8 } from '@/lib/storage/schema'
import { STORAGE_KEY } from '@/lib/storage/keys'

function v7Payload() {
  return {
    schemaVersion: 7,
    settings: {
      lang: 'es',
      currency: 'COP',
      theme: 'system',
      payoffMethod: 'avalanche',
      onboarding: { done: true, currentStep: 0 },
      lastMonthSeen: '2026-09',
      projectionAnnualRatePercent: 6,
      deductRetencion: true,
      userName: '',
      prepayment: {
        extraMonthly: 500_000,
        primaAbono: 0,
        cesantiasInterestAbono: 0,
        mode: 'payment',
      },
    },
    income: { grossSalary: 8_000_000, deductions: [], otherStreams: [], nonSalaryBenefits: [] },
    expenses: [],
    cards: [],
    goals: [
      {
        id: '33333333-3333-4333-8333-333333333333',
        name: 'Viaje',
        target: 10_000_000,
        saved: 1_000_000,
        monthlyContrib: 500_000,
        targetDate: null,
        priority: 0,
      },
    ],
    assets: [],
    variableExpenses: [],
    allocation: { needs: 50, wants: 30, savings: 20 },
    snapshots: [],
  }
}

describe('migrate V7 → V8 (proyecciones reales)', () => {
  it('TC-U-020 (AC-1.1): adds neutral assumptions, keeps the return rate, goals not invested', () => {
    const out = migrations[8]!(v7Payload()) as ReturnType<typeof v7Payload> & {
      settings: Record<string, unknown>
      goals: Array<Record<string, unknown>>
    }
    expect(out.schemaVersion).toBe(8)
    expect(out.settings).toMatchObject({
      inflationPercent: 0,
      withdrawalRatePercent: 4,
      fiDesiredYears: 20,
      projectionAnnualRatePercent: 6,
      prepayment: { extraMonthly: 500_000, mode: 'payment' },
    })
    expect(out.goals[0]!.invested).toBe(false)
    expect(AppStateSchemaV8.safeParse(out).success).toBe(true)
  })

  it('TC-U-021 (AC-1.6): idempotent and keeps existing values', () => {
    const once = migrate(v7Payload()) as {
      settings: Record<string, unknown>
      goals: Array<Record<string, unknown>>
    }
    once.settings.inflationPercent = 5
    once.goals[0]!.invested = true
    const again = migrate(once) as typeof once
    expect(again.settings.inflationPercent).toBe(5)
    expect(again.goals[0]!.invested).toBe(true)
  })

  it('TC-U-022 (AC-1.3): V8 schema rejects out-of-range assumptions; V7 rejects V8', () => {
    const v8 = migrate(v7Payload()) as { settings: Record<string, unknown> }
    expect(AppStateSchemaV7.safeParse(v8).success).toBe(false)
    for (const [key, bad] of [
      ['inflationPercent', 31],
      ['withdrawalRatePercent', 0.5],
      ['withdrawalRatePercent', 11],
      ['fiDesiredYears', 4],
      ['fiDesiredYears', 20.5],
    ] as const) {
      const copy = structuredClone(v8)
      copy.settings[key] = bad
      expect(AppStateSchemaV8.safeParse(copy).success).toBe(false)
    }
  })
})

describe('storage boundary V8', () => {
  beforeEach(() => localStorage.clear())

  it('loadAppState migrates a stored V6 payload', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(v7Payload()))
    const { state, migrated, parseError } = loadAppState()
    expect(parseError).toBeNull()
    expect(migrated).toBe(true)
    expect(state?.schemaVersion).toBe(8)
    expect(state?.settings.withdrawalRatePercent).toBe(4)
    expect(state?.goals[0]?.invested).toBe(false)
  })
})
