// Feature: 20261002-proyecciones-reales · T-012
import { expect, SEED_ONCE_INIT_SCRIPT, seedStorageOnce, test } from './fixtures'

const goal = {
  id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  name: 'Casa',
  target: 100_000_000,
  saved: 20_000_000,
  monthlyContrib: 1_500_000,
  targetDate: '2031-10-15',
  priority: 0,
}

test.describe('proyecciones reales', () => {
  test.beforeEach(async ({ page }) => {
    await page.context().addInitScript(
      SEED_ONCE_INIT_SCRIPT,
      seedStorageOnce({
        expenses: [
          {
            id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
            name: 'Arriendo',
            amount: 2_000_000,
            category: 'vivienda',
          },
        ],
        assets: [
          {
            id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
            name: 'Ahorros',
            value: 10_000_000,
            type: 'savings',
            annualRatePercent: 0,
          },
        ],
        goals: [goal],
      })
    )
  })

  test('TC-E-001 (AC-1.2, AC-1.6): reference values apply and persist', async ({ page }) => {
    await page.goto('/settings')
    await expect(page.getByTestId('assumptions-suggestion')).toBeVisible()
    await page.getByTestId('assumptions-use-reference').click()
    await expect(page.getByTestId('assumptions-source')).toContainText('DANE')
    await page.reload()
    await expect(page.getByTestId('assumption-inflation')).toHaveValue('5')
    await expect(page.getByTestId('assumption-return')).toHaveValue('9')
    await expect(page.getByTestId('assumption-withdrawal')).toHaveValue('4')
  })

  test('TC-E-002 (AC-2.3, AC-2.7): FI hero and required monthly visible on mobile', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/settings')
    await page.getByTestId('assumptions-use-reference').click()
    await page.goto('/financial-freedom')
    await expect(page.getByTestId('fi-horizon')).toBeInViewport()
    await expect(page.getByTestId('fi-required')).toBeInViewport()
    await page.getByTestId('fi-desired-years').fill('10')
    await page.reload()
    await expect(page.getByTestId('fi-desired-years')).toHaveValue('10')
    await expect(page.getByTestId('fi-required')).toContainText('10 años')
  })

  test('TC-E-003 (AC-3.1, AC-3.5, AC-3.7): invest toggle changes status and persists', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/settings')
    await page.getByTestId('assumptions-use-reference').click()
    await page.goto('/goals')
    const toggle = page.getByTestId('goal-invested-toggle')
    await expect(toggle).not.toBeChecked()
    await expect(page.getByTestId('goal-estimated')).toBeInViewport()
    await expect(page.getByTestId('goal-required')).toBeInViewport()
    await toggle.check()
    await expect(page.getByTestId('goal-benefit')).toBeVisible()
    await page.reload()
    await expect(page.getByTestId('goal-invested-toggle')).toBeChecked()
  })
})

// A V7 user (prepayment plan already saved) opening the first V8 build.
test('upgrading from V7 keeps the prepayment plan and persists the assumptions', async ({
  page,
}) => {
  const v7 = {
    schemaVersion: 7,
    settings: {
      lang: 'es',
      currency: 'COP',
      theme: 'system',
      payoffMethod: 'avalanche',
      onboarding: { done: true, currentStep: 0 },
      lastMonthSeen: null,
      projectionAnnualRatePercent: 8,
      deductRetencion: true,
      userName: 'Ana',
      prepayment: {
        extraMonthly: 400_000,
        primaAbono: 0,
        cesantiasInterestAbono: 0,
        mode: 'payment',
      },
    },
    income: { grossSalary: 9_000_000, deductions: [], otherStreams: [], nonSalaryBenefits: [] },
    expenses: [],
    cards: [
      {
        id: '11111111-1111-4111-8111-111111111111',
        type: 'loan',
        name: 'Libranza Banco',
        balance: 30_000_000,
        apr: 18,
        minPayment: 1_000_000,
        remainingInstallments: 40,
        installments: [],
        payrollDeducted: false,
        firstPaymentDate: '2027-02-02',
      },
    ],
    goals: [goal],
    assets: [],
    variableExpenses: [],
    snapshots: [],
    allocation: { needs: 50, wants: 30, savings: 20 },
  }
  await page.addInitScript((payload) => {
    if (!localStorage.getItem('finance_app_data')) {
      localStorage.setItem('finance_app_data', payload)
    }
  }, JSON.stringify(v7))

  await page.goto('/settings')
  await expect(page.getByTestId('assumption-return')).toHaveValue('8')
  await expect(page.getByTestId('assumption-inflation')).toHaveValue('0')
  await page.getByTestId('assumption-inflation').fill('5')

  const read = () => page.evaluate(() => JSON.parse(localStorage.getItem('finance_app_data')!))
  await expect.poll(async () => (await read()).schemaVersion).toBe(8)
  const stored = await read()
  expect(stored.settings.prepayment).toEqual(v7.settings.prepayment)
  expect(stored.settings.inflationPercent).toBe(5)
  expect(stored.cards[0].firstPaymentDate).toBe('2027-02-02')
  expect(stored.goals[0].invested).toBe(false)

  // Both screens edit the same expected return.
  await page.goto('/financial-freedom')
  await expect(page.getByTestId('savings-calculator')).toBeVisible()
  await expect(page.getByTestId('fi-assumptions')).toContainText('inflación 5%')
})
