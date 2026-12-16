import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { useCardsStore } from '@/stores/cardsStore'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

describe('cardsStore (T-045)', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('addCard appends a card with UUID id and discriminator type="card"', () => {
    const s = useCardsStore()
    s.addCard({
      type: 'card',
      name: 'Visa Oro',
      balance: 2_000_000,
      limit: 5_000_000,
      apr: 24,
      minPayment: 100_000,
      dueDate: null,
      installments: [],
    })
    expect(s.state.items.length).toBe(1)
    expect(s.state.items[0]!.id).toMatch(UUID)
    expect(s.state.items[0]!.type).toBe('card')
  })

  it('addLoan appends a loan with UUID id and discriminator type="loan"', () => {
    const s = useCardsStore()
    s.addLoan({
      type: 'loan',
      name: 'Crédito vehículo',
      balance: 8_000_000,
      apr: 18,
      minPayment: 500_000,
      remainingInstallments: 18,
    })
    expect(s.state.items.length).toBe(1)
    expect(s.state.items[0]!.type).toBe('loan')
  })

  it('addCard rejects negative balance', () => {
    const s = useCardsStore()
    s.addCard({
      type: 'card',
      name: 'X',
      balance: -1,
      limit: 100,
      apr: 12,
      minPayment: 10,
      dueDate: null,
      installments: [],
    })
    expect(s.state.items.length).toBe(0)
  })

  it('remove deletes by id', () => {
    const s = useCardsStore()
    s.addCard({
      type: 'card',
      name: 'A',
      balance: 0,
      limit: 100,
      apr: 0,
      minPayment: 0,
      dueDate: null,
      installments: [],
    })
    const id = s.state.items[0]!.id
    s.remove(id)
    expect(s.state.items.length).toBe(0)
  })

  it('addInstallment appends to card.installments with UUID', () => {
    const s = useCardsStore()
    s.addCard({
      type: 'card',
      name: 'A',
      balance: 0,
      limit: 100,
      apr: 0,
      minPayment: 0,
      dueDate: null,
      installments: [],
    })
    const cardId = s.state.items[0]!.id
    s.addInstallment(cardId, { name: 'TV', total: 1_200_000, installments: 12, paid: 0 })
    const card = s.state.items[0]!
    expect(card.type === 'card' && card.installments.length === 1).toBe(true)
    if (card.type === 'card') expect(card.installments[0]!.id).toMatch(UUID)
  })

  it('incrementPaid increases paid count, never above total', () => {
    const s = useCardsStore()
    s.addCard({
      type: 'card',
      name: 'A',
      balance: 0,
      limit: 100,
      apr: 0,
      minPayment: 0,
      dueDate: null,
      installments: [],
    })
    const cardId = s.state.items[0]!.id
    s.addInstallment(cardId, { name: 'TV', total: 1_200_000, installments: 3, paid: 0 })
    const card = s.state.items[0]!
    if (card.type !== 'card') throw new Error('expected card')
    const instId = card.installments[0]!.id

    s.incrementPaid(cardId, instId)
    expect(card.installments[0]!.paid).toBe(1)
    s.incrementPaid(cardId, instId)
    s.incrementPaid(cardId, instId)
    s.incrementPaid(cardId, instId) // beyond total
    expect(card.installments[0]!.paid).toBeLessThanOrEqual(card.installments[0]!.installments)
  })

  it('removeInstallment removes from card.installments', () => {
    const s = useCardsStore()
    s.addCard({
      type: 'card',
      name: 'A',
      balance: 0,
      limit: 100,
      apr: 0,
      minPayment: 0,
      dueDate: null,
      installments: [],
    })
    const cardId = s.state.items[0]!.id
    s.addInstallment(cardId, { name: 'TV', total: 1_200_000, installments: 12, paid: 0 })
    const card = s.state.items[0]!
    if (card.type !== 'card') throw new Error('expected card')
    const instId = card.installments[0]!.id

    s.removeInstallment(cardId, instId)
    expect(card.installments.length).toBe(0)
  })

  it('updateInstallment patches existing installment fields', () => {
    const s = useCardsStore()
    s.addCard({
      type: 'card',
      name: 'A',
      balance: 0,
      limit: 100,
      apr: 0,
      minPayment: 0,
      dueDate: null,
      installments: [],
    })
    const cardId = s.state.items[0]!.id
    s.addInstallment(cardId, { name: 'TV', total: 1_200_000, installments: 12, paid: 0 })
    const card = s.state.items[0]!
    if (card.type !== 'card') throw new Error('expected card')
    const instId = card.installments[0]!.id

    s.updateInstallment(cardId, instId, { paid: 5 })
    expect(card.installments[0]!.paid).toBe(5)
  })

  it('addLoan defaults payrollDeducted to false and keeps an explicit libranza flag', () => {
    const s = useCardsStore()
    const base = {
      type: 'loan' as const,
      name: 'Crédito',
      balance: 10_000_000,
      apr: 17,
      minPayment: 500_000,
      remainingInstallments: 24,
    }
    s.addLoan(base)
    s.addLoan({ ...base, payrollDeducted: true })
    const loans = s.state.items.filter((d) => d.type === 'loan')
    expect(loans.map((l) => l.payrollDeducted)).toEqual([false, true])
  })

  it('update toggles payrollDeducted on loans but never on cards', () => {
    const s = useCardsStore()
    s.addLoan({
      type: 'loan',
      name: 'Libranza',
      balance: 10_000_000,
      apr: 17,
      minPayment: 500_000,
      remainingInstallments: 24,
    })
    s.addCard({
      type: 'card',
      name: 'Visa',
      balance: 1_000_000,
      limit: 2_000_000,
      apr: 28,
      minPayment: 100_000,
      dueDate: null,
      installments: [],
    })
    const [loan, card] = s.state.items
    s.update(loan!.id, { payrollDeducted: true })
    expect(loan!.type === 'loan' && loan!.payrollDeducted).toBe(true)
    s.update(card!.id, { payrollDeducted: true } as never)
    expect('payrollDeducted' in card!).toBe(false)
  })

  it('firstPaymentDate: set on add/update for loans, rejected when malformed or on cards', () => {
    const s = useCardsStore()
    const base = {
      type: 'loan' as const,
      name: 'Crédito',
      balance: 10_000_000,
      apr: 17,
      minPayment: 500_000,
      remainingInstallments: 24,
    }
    s.addLoan({ ...base, firstPaymentDate: '02/02/2027' })
    expect(s.state.items).toHaveLength(0)
    s.addLoan({ ...base, firstPaymentDate: '2027-02-02' })
    s.addCard({
      type: 'card',
      name: 'Visa',
      balance: 1_000_000,
      limit: 2_000_000,
      apr: 28,
      minPayment: 100_000,
      dueDate: null,
      installments: [],
    })
    const [loan, card] = s.state.items
    expect(loan!.type === 'loan' && loan!.firstPaymentDate).toBe('2027-02-02')

    s.update(loan!.id, { firstPaymentDate: '2027-03-02' })
    expect(loan!.type === 'loan' && loan!.firstPaymentDate).toBe('2027-03-02')
    s.update(loan!.id, { firstPaymentDate: 'mañana' })
    expect(loan!.type === 'loan' && loan!.firstPaymentDate).toBe('2027-03-02')
    s.update(loan!.id, { firstPaymentDate: undefined })
    expect('firstPaymentDate' in loan!).toBe(false)

    s.update(card!.id, { firstPaymentDate: '2027-02-02' } as never)
    expect('firstPaymentDate' in card!).toBe(false)
  })
})
