// Feature: 20261209-dashboard-declutter
import { expect, minimalState, test } from './fixtures'

const STORAGE_KEY = 'finance_app_data'

test.describe('Dashboard declutter — first screen at 390×844', () => {
  test.use({ viewport: { width: 390, height: 844 } })

  test('available, debt status and variable budgets are above the fold', async ({ page }) => {
    await page.context().addInitScript(
      (args: { key: string; state: string }) => {
        localStorage.setItem(args.key, args.state)
      },
      {
        key: STORAGE_KEY,
        state: minimalState({
          income: {
            grossSalary: 7_000_000,
            deductions: [],
            otherStreams: [],
            nonSalaryBenefits: [],
          },
          cards: [
            {
              id: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
              name: 'Crédito libre inversión',
              type: 'loan',
              balance: 38_000_000,
              apr: 21,
              minPayment: 1_150_000,
              remainingInstallments: 60,
              installments: [],
            },
          ],
          variableExpenses: [
            {
              id: 'dddddddd-dddd-4ddd-8ddd-000000000001',
              name: 'Mercado',
              icon: 'cart',
              budget: 900_000,
              spent: 520_000,
            },
            {
              id: 'dddddddd-dddd-4ddd-8ddd-000000000002',
              name: 'Transporte',
              icon: 'bus',
              budget: 300_000,
              spent: 310_000,
            },
            {
              id: 'dddddddd-dddd-4ddd-8ddd-000000000003',
              name: 'Restaurantes',
              icon: 'food',
              budget: 250_000,
              spent: 90_000,
            },
          ],
        }),
      }
    )
    await page.goto('/')
    // Nothing due in the next three days: the day overview stays out of the way.
    await expect(page.getByTestId('data-day-overview')).toHaveCount(0)
    for (const id of ['hero-available', 'debt-status-card', 'variable-budgets-card']) {
      const box = await page.getByTestId(id).boundingBox()
      expect(box, `${id} has no bounding box`).not.toBeNull()
      expect(box!.y + box!.height, `${id} below the fold`).toBeLessThanOrEqual(844)
    }
    await expect(page.getByTestId('budget-row').first()).toHaveAttribute('data-status', 'red')
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    )
    expect(overflow).toBe(false)
  })
})
