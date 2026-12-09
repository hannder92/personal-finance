// "How much would my saving become?" — liquid assets plus a monthly saving compounding at
// the projection rate. With debts, the abono plan saved in Deudas (schema V7) shapes the
// saving: the extra abono comes out of it while paying, and the cuotas freed once the
// debts end are saved too.

import { computed, toRef, type ComputedRef, type Ref } from 'vue'
import { calcCardObligation } from '@/lib/calculations/installments'
import {
  afterDebtsSaving,
  calcContributionGrowth,
  type ContributionGrowthPoint,
} from '@/lib/calculations/savings-projection'
import { useLiquidMetrics } from '@/composables/useLiquidMetrics'
import { usePrepaymentPlan } from '@/composables/usePrepaymentPlan'
import { useSavingsFeasibility } from '@/composables/useSavingsFeasibility'
import { useCardsStore } from '@/stores/cardsStore'
import { useSettingsStore } from '@/stores/settingsStore'

export interface SavingsCalculatorInputs {
  monthlySaving: Ref<number>
  years: Ref<number>
  /** Apply the debts plan (abono out of the saving, freed cuotas into it). */
  includeDebts: Ref<boolean>
}

export interface UseSavingsCalculator {
  /** Today's feasible monthly saving, the calculator's starting value. */
  suggestedSaving: ComputedRef<number>
  startingBalance: ComputedRef<number>
  annualRatePercent: ComputedRef<number>
  /** One point per year: contributions alone and with returns. */
  yearly: ComputedRef<ContributionGrowthPoint[]>
  finalValue: ComputedRef<number>
  contributed: ComputedRef<number>
  earned: ComputedRef<number>
  /** True when there are debts with an end date, so the debts plan can shape the saving. */
  hasDebtPlan: ComputedRef<boolean>
  debtFreeDate: ComputedRef<Date | null>
  savingWhilePaying: ComputedRef<number>
  savingAfterDebts: ComputedRef<number>
}

export function useSavingsCalculator(
  inputs: SavingsCalculatorInputs,
  now: Date = new Date()
): UseSavingsCalculator {
  const settings = useSettingsStore()
  const cards = useCardsStore()
  const { liquidAssets } = useLiquidMetrics()
  const { feasible } = useSavingsFeasibility()
  const prepayment = settings.state.prepayment
  const plan = usePrepaymentPlan(
    {
      extraMonthly: toRef(prepayment, 'extraMonthly'),
      primaAbono: toRef(prepayment, 'primaAbono'),
      cesantiasInterestAbono: toRef(prepayment, 'cesantiasInterestAbono'),
      mode: toRef(prepayment, 'mode'),
    },
    now
  )

  const months = computed(() => Math.round(Math.max(0, inputs.years.value)) * 12)
  const annualRatePercent = computed(() => settings.state.projectionAnnualRatePercent)
  const startingBalance = computed(() => Math.max(0, liquidAssets.value))

  const debtFreeDate = computed(() => (plan.hasDebts.value ? plan.planDate.value : null))
  const hasDebtPlan = computed(() => debtFreeDate.value !== null)

  const savingAt = computed(() => {
    const saving = Math.max(0, inputs.monthlySaving.value)
    if (!inputs.includeDebts.value || !hasDebtPlan.value) return () => saving
    const perDebt = plan.comparison.value.plan.perDebt
    return afterDebtsSaving({
      monthlySaving: saving,
      extraMonthly: prepayment.extraMonthly,
      rollover: prepayment.mode === 'term',
      debts: cards.state.items
        .filter((d) => d.balance > 0)
        .map((d) => ({
          cuota:
            d.type === 'loan'
              ? d.minPayment
              : calcCardObligation({ minPayment: d.minPayment, installmentsList: d.installments }),
          lastMonth: perDebt.find((p) => p.id === d.id)?.months ?? 0,
        })),
    })
  })

  const series = computed(() =>
    calcContributionGrowth({
      startingBalance: startingBalance.value,
      monthlyContribution: savingAt.value,
      annualRatePercent: annualRatePercent.value,
      monthsAhead: months.value,
    })
  )
  const last = computed(() => series.value[series.value.length - 1])
  const finalValue = computed(() => last.value?.withReturns ?? startingBalance.value)
  const contributed = computed(() => last.value?.contributed ?? startingBalance.value)

  const debtMonths = computed(() => plan.comparison.value.plan.months)

  return {
    suggestedSaving: computed(() => Math.max(0, Math.round(feasible.value))),
    startingBalance,
    annualRatePercent,
    yearly: computed(() => series.value.filter((p) => (p.month + 1) % 12 === 0)),
    finalValue,
    contributed,
    earned: computed(() => Math.max(0, finalValue.value - contributed.value)),
    hasDebtPlan,
    debtFreeDate,
    savingWhilePaying: computed(() => savingAt.value(1)),
    savingAfterDebts: computed(() => savingAt.value(debtMonths.value + 1)),
  }
}
