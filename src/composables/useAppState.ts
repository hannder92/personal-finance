import {
  AppStateSchemaV8,
  DEFAULT_PREPAYMENT_SETTINGS,
  type AppStateV8,
} from '@/lib/storage/schema'
import { useAllocationStore } from '@/stores/allocationStore'
import { useAssetsStore } from '@/stores/assetsStore'
import { useCardsStore, type Debt } from '@/stores/cardsStore'
import { useExpensesStore } from '@/stores/expensesStore'
import { useGoalsStore } from '@/stores/goalsStore'
import { useIncomeStore } from '@/stores/incomeStore'
import { useSettingsStore } from '@/stores/settingsStore'
import { useSnapshotsStore } from '@/stores/snapshotsStore'
import { useVariableExpensesStore } from '@/stores/variableExpensesStore'

function toPersistedCards(items: Debt[]): AppStateV8['cards'] {
  return items.map((item) => {
    const installments = (item.installments ?? []).map(
      ({ id, name, total, installments, paid }) => ({
        id,
        name,
        total,
        installments,
        paid,
      })
    )
    if (item.type === 'card') {
      return {
        id: item.id,
        type: 'card',
        name: item.name,
        balance: item.balance,
        limit: item.limit,
        apr: item.apr,
        minPayment: item.minPayment,
        dueDate: item.dueDate,
        installments,
      }
    }
    return {
      id: item.id,
      type: 'loan',
      name: item.name,
      balance: item.balance,
      apr: item.apr,
      minPayment: item.minPayment,
      remainingInstallments: item.remainingInstallments,
      payrollDeducted: item.payrollDeducted ?? false,
      firstPaymentDate: item.firstPaymentDate,
      installments,
    }
  })
}

function toStoreDebts(items: AppStateV8['cards']): Debt[] {
  return items.map((item) => {
    if (item.type === 'card') {
      return {
        id: item.id,
        type: 'card',
        name: item.name,
        balance: item.balance,
        limit: item.limit ?? 0,
        apr: item.apr,
        minPayment: item.minPayment,
        dueDate: item.dueDate,
        installments: item.installments,
      }
    }
    return {
      id: item.id,
      type: 'loan',
      name: item.name,
      balance: item.balance,
      apr: item.apr,
      minPayment: item.minPayment,
      remainingInstallments: item.remainingInstallments,
      payrollDeducted: item.payrollDeducted,
      firstPaymentDate: item.firstPaymentDate,
      installments: item.installments,
    }
  })
}

// Single bridge between the persisted AppStateV8 shape and the Pinia stores. Boot
// hydration, the persist watcher, and backup export/import all go through here so
// the three paths cannot drift apart (the old export wrote a partial v2 payload and
// the old import restored only settings + gross salary).
export function useAppState() {
  const settings = useSettingsStore()
  const income = useIncomeStore()
  const expenses = useExpensesStore()
  const cards = useCardsStore()
  const goals = useGoalsStore()
  const assets = useAssetsStore()
  const variable = useVariableExpensesStore()
  const snapshots = useSnapshotsStore()
  const allocation = useAllocationStore()

  function buildAppState(): AppStateV8 {
    return {
      schemaVersion: 8,
      settings: {
        lang: settings.state.lang,
        currency: settings.state.currency,
        theme: settings.state.theme,
        payoffMethod: settings.state.payoffMethod,
        lastMonthSeen: settings.state.lastMonthSeen,
        onboarding: { done: true, currentStep: 0 },
        projectionAnnualRatePercent: settings.state.projectionAnnualRatePercent,
        userName: settings.state.userName,
        deductRetencion: settings.state.deductRetencion,
        prepayment: { ...settings.state.prepayment },
        inflationPercent: settings.state.inflationPercent,
        withdrawalRatePercent: settings.state.withdrawalRatePercent,
        fiDesiredYears: settings.state.fiDesiredYears,
      },
      income: {
        grossSalary: income.state.grossSalary,
        deductions: income.state.deductions,
        otherStreams: income.state.otherStreams,
        nonSalaryBenefits: income.state.nonSalaryBenefits,
      },
      expenses: expenses.state.items,
      cards: toPersistedCards(cards.state.items),
      goals: goals.state.items,
      assets: assets.state.items,
      variableExpenses: variable.state.items,
      snapshots: snapshots.state.items,
      allocation: {
        needs: allocation.state.needs,
        wants: allocation.state.wants,
        savings: allocation.state.savings,
      },
    }
  }

  // Replaces every store's content with `state`. Callers pass a payload already
  // validated against AppStateSchemaV8.
  function applyAppState(state: AppStateV8): void {
    settings.setLang(state.settings.lang)
    settings.setCurrency(state.settings.currency)
    settings.setTheme(state.settings.theme)
    settings.setPayoffMethod(state.settings.payoffMethod)
    settings.setProjectionAnnualRatePercent(state.settings.projectionAnnualRatePercent ?? 0)
    settings.setDeductRetencion(state.settings.deductRetencion ?? true)
    settings.setLastMonthSeen(state.settings.lastMonthSeen ?? null)
    settings.setUserName(state.settings.userName ?? '')
    settings.setPrepayment(state.settings.prepayment ?? DEFAULT_PREPAYMENT_SETTINGS)
    settings.setInflationPercent(state.settings.inflationPercent)
    settings.setWithdrawalRatePercent(state.settings.withdrawalRatePercent)
    settings.setFiDesiredYears(state.settings.fiDesiredYears)

    income.setGrossSalary(state.income.grossSalary)
    income.state.deductions.splice(0, Infinity, ...state.income.deductions)
    income.state.otherStreams.splice(0, Infinity, ...state.income.otherStreams)
    income.state.nonSalaryBenefits.splice(0, Infinity, ...state.income.nonSalaryBenefits)

    expenses.state.items.splice(0, Infinity, ...state.expenses)
    cards.state.items.splice(0, Infinity, ...toStoreDebts(state.cards))
    goals.state.items.splice(0, Infinity, ...state.goals)
    assets.state.items.splice(0, Infinity, ...state.assets)
    variable.state.items.splice(0, Infinity, ...state.variableExpenses)
    snapshots.setAll(state.snapshots)
    allocation.setAllocation(state.allocation.needs, state.allocation.wants)
  }

  // Empties every domain store. Language and theme are display preferences, not
  // financial data, so they survive (leaving the demo should not flip the UI to
  // Spanish for an English visitor).
  function resetAppState(): void {
    const empty = AppStateSchemaV8.parse({
      schemaVersion: 8,
      settings: { lang: settings.state.lang, theme: settings.state.theme },
      income: {},
      allocation: {},
    })
    applyAppState(empty)
  }

  return { buildAppState, applyAppState, resetAppState }
}
