// Bridges variable-expense categories to their spending status for the dashboard:
// "am I within my budgets?" per category, worst first.

import { computed, type ComputedRef } from 'vue'
import { calcSpendingStatus, type SpendingStatus } from '@/lib/calculations/variable-expenses'
import { useVariableExpensesStore } from '@/stores/variableExpensesStore'

export interface VariableBudgetRow {
  id: string
  name: string
  budget: number
  spent: number
  /** Spent as a share of the budget, capped at 100 for the bar width. */
  barPercent: number
  /** Budget minus spent; negative when over budget. */
  remaining: number
  status: SpendingStatus
}

export interface UseVariableBudgets {
  /** Categories with a budget, the most consumed first. */
  rows: ComputedRef<VariableBudgetRow[]>
  totalBudget: ComputedRef<number>
  totalSpent: ComputedRef<number>
}

export function useVariableBudgets(): UseVariableBudgets {
  const variable = useVariableExpensesStore()

  const rows = computed<VariableBudgetRow[]>(() =>
    variable.state.items
      .filter((c) => c.budget > 0)
      .map((c) => ({
        id: c.id,
        name: c.name,
        budget: c.budget,
        spent: c.spent,
        barPercent: Math.min(100, Math.round((c.spent / c.budget) * 100)),
        remaining: c.budget - c.spent,
        status: calcSpendingStatus(c),
      }))
      .sort((a, b) => b.spent / b.budget - a.spent / a.budget || a.name.localeCompare(b.name))
  )

  const totalBudget = computed(() => rows.value.reduce((acc, r) => acc + r.budget, 0))
  const totalSpent = computed(() => rows.value.reduce((acc, r) => acc + r.spent, 0))

  return { rows, totalBudget, totalSpent }
}
