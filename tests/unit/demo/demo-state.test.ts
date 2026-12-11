import { describe, expect, it } from 'vitest'
import { buildDemoState } from '@/lib/demo/demo-state'
import { AppStateSchemaV7 } from '@/lib/storage/schema'

const NOW = new Date(2026, 11, 11, 10, 0, 0)

describe('buildDemoState', () => {
  it('produces a payload that passes the latest storage schema', () => {
    const state = buildDemoState(NOW, 'es')
    expect(AppStateSchemaV7.safeParse(state).success).toBe(true)
  })

  it('is anchored to the current month so the app does not run a month close on it', () => {
    const state = buildDemoState(NOW, 'es')
    expect(state.settings.lastMonthSeen).toBe('2026-12')
    expect(state.snapshots.map((s) => s.month)).toEqual([
      '2026-08',
      '2026-09',
      '2026-10',
      '2026-11',
    ])
  })

  it('puts the card due date two days ahead so the day overview has something to show', () => {
    const card = buildDemoState(NOW, 'es').cards.find((c) => c.type === 'card')
    expect(card && card.type === 'card' ? card.dueDate : null).toBe('2026-12-13')
  })

  it('covers the features a visitor should see: libranza, deferred installments, passive income', () => {
    const state = buildDemoState(NOW, 'es')
    expect(state.cards.some((c) => c.type === 'loan' && c.payrollDeducted)).toBe(true)
    expect(state.cards.some((c) => c.installments.length > 0)).toBe(true)
    expect(state.income.otherStreams.some((s) => s.incomeClass === 'passive')).toBe(true)
    expect(state.income.deductions.map((d) => d.label)).toEqual(
      expect.arrayContaining(['Salud', 'Pensión'])
    )
  })

  it('keeps variable spending on pace with the calendar and within 105% of each budget', () => {
    const early = buildDemoState(new Date(2026, 11, 3), 'es').variableExpenses
    const late = buildDemoState(new Date(2026, 11, 28), 'es').variableExpenses
    for (const [i, v] of late.entries()) {
      expect(v.spent).toBeLessThanOrEqual(v.budget * 1.05)
      expect(v.spent).toBeGreaterThanOrEqual(early[i]!.spent)
    }
  })

  it('translates names for English visitors and keeps ids stable', () => {
    const es = buildDemoState(NOW, 'es')
    const en = buildDemoState(NOW, 'en')
    expect(en.settings.lang).toBe('en')
    expect(en.expenses[0]!.name).toBe('Rent')
    expect(es.expenses[0]!.name).toBe('Arriendo')
    expect(en.expenses.map((e) => e.id)).toEqual(es.expenses.map((e) => e.id))
  })
})
