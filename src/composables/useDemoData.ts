import { computed, ref } from 'vue'
import { DEMO_FLAG_KEY } from '@/lib/storage/keys'
import { useAssetsStore } from '@/stores/assetsStore'
import { useCardsStore } from '@/stores/cardsStore'
import { useExpensesStore } from '@/stores/expensesStore'
import { useGoalsStore } from '@/stores/goalsStore'
import { useIncomeStore } from '@/stores/incomeStore'
import { useSettingsStore } from '@/stores/settingsStore'
import { useSnapshotsStore } from '@/stores/snapshotsStore'
import { useVariableExpensesStore } from '@/stores/variableExpensesStore'
import { useAppState } from './useAppState'

function readFlag(): boolean {
  try {
    return localStorage.getItem(DEMO_FLAG_KEY) === '1'
  } catch {
    return false
  }
}

function writeFlag(on: boolean): void {
  try {
    if (on) localStorage.setItem(DEMO_FLAG_KEY, '1')
    else localStorage.removeItem(DEMO_FLAG_KEY)
  } catch {
    // Best-effort: without storage the banner only lasts for this tab.
  }
}

// The flag lives outside the persisted AppState on purpose: it is UI state about
// where the data came from, so it needs no schema version or migration.
const isDemoFlag = ref(readFlag())

export function useDemoData() {
  const { applyAppState, resetAppState } = useAppState()
  const settings = useSettingsStore()
  const income = useIncomeStore()
  const expenses = useExpensesStore()
  const cards = useCardsStore()
  const goals = useGoalsStore()
  const assets = useAssetsStore()
  const variable = useVariableExpensesStore()
  const snapshots = useSnapshotsStore()

  const hasAnyData = computed(
    () =>
      income.state.grossSalary > 0 ||
      income.state.otherStreams.length > 0 ||
      income.state.nonSalaryBenefits.length > 0 ||
      expenses.state.items.length > 0 ||
      cards.state.items.length > 0 ||
      goals.state.items.length > 0 ||
      assets.state.items.length > 0 ||
      variable.state.items.length > 0 ||
      snapshots.state.items.length > 0
  )

  // Never show the demo banner over an empty app (e.g., if storage was cleared
  // externally or the user deleted every record manually).
  const isDemo = computed(() => isDemoFlag.value && hasAnyData.value)

  // Lazy so the demo profile (and its labels) stays out of the initial bundle.
  async function loadDemo(now: Date = new Date()): Promise<void> {
    const { buildDemoState } = await import('@/lib/demo/demo-state')
    const demo = buildDemoState(now, settings.state.lang)
    applyAppState({ ...demo, settings: { ...demo.settings, theme: settings.state.theme } })
    isDemoFlag.value = true
    writeFlag(true)
  }

  function exitDemo(): void {
    resetAppState()
    isDemoFlag.value = false
    writeFlag(false)
  }

  // Importing a backup or wiping data means the content is no longer the demo.
  function forgetDemo(): void {
    isDemoFlag.value = false
    writeFlag(false)
  }

  return { isDemo, hasAnyData, loadDemo, exitDemo, forgetDemo }
}
