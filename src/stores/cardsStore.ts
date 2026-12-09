// Full impl (T-045). UUID v4 IDs + boundary validation + installment management.

import { defineStore } from 'pinia'
import { reactive } from 'vue'

export interface Installment {
  id: string
  name: string
  total: number
  installments: number
  paid: number
  monthly?: number
}

export interface CardDebt {
  id: string
  type: 'card'
  name: string
  balance: number
  limit: number
  apr: number
  minPayment: number
  dueDate: string | null
  installments: Installment[]
}

export interface LoanDebt {
  id: string
  type: 'loan'
  name: string
  balance: number
  apr: number
  minPayment: number
  remainingInstallments: number
  /** Libranza: the cuota is withheld from the payslip by the employer. */
  payrollDeducted?: boolean
  /** ISO date of the first cuota for a loan not yet charged; unset = due from this month. */
  firstPaymentDate?: string
  installments?: Installment[]
}

export type Debt = CardDebt | LoanDebt

export interface CardsState {
  items: Debt[]
}

function newId(): string {
  return globalThis.crypto.randomUUID()
}

function isValidName(name: string): boolean {
  return typeof name === 'string' && name.length > 0 && name.length <= 60
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

function isValidFirstPaymentDate(value: string | undefined): boolean {
  return value === undefined || (typeof value === 'string' && ISO_DATE.test(value))
}

function isValidAmount(n: number): boolean {
  return Number.isFinite(n) && n >= 0
}

export const useCardsStore = defineStore('cards', () => {
  const state = reactive<CardsState>({ items: [] })

  function addCard(input: Omit<CardDebt, 'id'>): void {
    if (!isValidName(input.name)) return
    if (!isValidAmount(input.balance)) return
    if (!isValidAmount(input.limit)) return
    if (!isValidAmount(input.apr)) return
    if (!isValidAmount(input.minPayment)) return
    state.items.push({ ...input, id: newId() })
  }

  function addLoan(input: Omit<LoanDebt, 'id'>): void {
    if (!isValidName(input.name)) return
    if (!isValidAmount(input.balance)) return
    if (!isValidAmount(input.apr)) return
    if (!isValidAmount(input.minPayment)) return
    if (!Number.isInteger(input.remainingInstallments) || input.remainingInstallments < 0) return
    if (input.payrollDeducted !== undefined && typeof input.payrollDeducted !== 'boolean') return
    if (!isValidFirstPaymentDate(input.firstPaymentDate)) return
    state.items.push({ ...input, payrollDeducted: input.payrollDeducted ?? false, id: newId() })
  }

  // Validates every patched field; the id and the card/loan type cannot change.
  function update(id: string, patch: Partial<Debt>): void {
    const idx = state.items.findIndex((x) => x.id === id)
    if (idx < 0) return
    const { id: _id, type: _type, ...rest } = patch as Partial<CardDebt & LoanDebt>
    if (rest.name !== undefined && !isValidName(rest.name)) return
    for (const key of ['balance', 'limit', 'apr', 'minPayment'] as const) {
      const value = rest[key]
      if (value !== undefined && !isValidAmount(value)) return
    }
    if (
      rest.remainingInstallments !== undefined &&
      (!Number.isInteger(rest.remainingInstallments) || rest.remainingInstallments < 0)
    ) {
      return
    }
    if (rest.payrollDeducted !== undefined) {
      if (typeof rest.payrollDeducted !== 'boolean' || state.items[idx]!.type !== 'loan') return
    }
    if ('firstPaymentDate' in rest) {
      if (!isValidFirstPaymentDate(rest.firstPaymentDate) || state.items[idx]!.type !== 'loan') {
        return
      }
      // Clearing the date removes the key so the persisted loan matches a never-set one.
      if (rest.firstPaymentDate === undefined) {
        delete (state.items[idx] as LoanDebt).firstPaymentDate
        delete rest.firstPaymentDate
      }
    }
    Object.assign(state.items[idx]!, rest)
  }

  function remove(id: string): void {
    const idx = state.items.findIndex((x) => x.id === id)
    if (idx >= 0) state.items.splice(idx, 1)
  }

  function findCard(cardId: string): CardDebt | undefined {
    const item = state.items.find((x) => x.id === cardId)
    return item?.type === 'card' ? item : undefined
  }

  function addInstallment(cardId: string, input: Omit<Installment, 'id'>): void {
    const card = findCard(cardId)
    if (!card) return
    if (!isValidName(input.name)) return
    if (!isValidAmount(input.total)) return
    if (!Number.isInteger(input.installments) || input.installments <= 0) return
    if (!Number.isInteger(input.paid) || input.paid < 0 || input.paid > input.installments) return
    card.installments.push({ ...input, id: newId() })
  }

  function updateInstallment(
    cardId: string,
    id: string,
    patch: Partial<Omit<Installment, 'id'>>
  ): void {
    const card = findCard(cardId)
    if (!card) return
    const item = card.installments.find((x) => x.id === id)
    if (!item) return
    const next = { ...item, ...patch, id: item.id }
    if (!isValidName(next.name)) return
    if (!isValidAmount(next.total)) return
    if (!Number.isInteger(next.installments) || next.installments <= 0) return
    if (!Number.isInteger(next.paid) || next.paid < 0 || next.paid > next.installments) return
    Object.assign(item, next)
  }

  function removeInstallment(cardId: string, id: string): void {
    const card = findCard(cardId)
    if (!card) return
    const idx = card.installments.findIndex((x) => x.id === id)
    if (idx >= 0) card.installments.splice(idx, 1)
  }

  function incrementPaid(cardId: string, id: string): void {
    const card = findCard(cardId)
    if (!card) return
    const item = card.installments.find((x) => x.id === id)
    if (!item) return
    if (item.paid < item.installments) item.paid += 1
  }

  return {
    state,
    addCard,
    addLoan,
    update,
    remove,
    addInstallment,
    updateInstallment,
    removeInstallment,
    incrementPaid,
  }
})
