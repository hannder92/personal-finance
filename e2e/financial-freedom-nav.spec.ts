import { expect, minimalState, test } from './fixtures'

const STORAGE_KEY = 'finance_app_data'

test.describe('Financial freedom navigation (TC-E-013)', () => {
  test.use({ viewport: { width: 390, height: 844 } })

  test('independence card links to detail view', async ({ page }) => {
    // The card only appears with liquid assets or passive income (20261209).
    await page.context().addInitScript(
      (args: { key: string; state: string }) => {
        localStorage.setItem(args.key, args.state)
      },
      {
        key: STORAGE_KEY,
        state: minimalState({
          assets: [
            {
              id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
              name: 'Ahorros',
              value: 10_000_000,
              type: 'savings',
              annualRatePercent: 0,
            },
          ],
        }),
      }
    )
    await page.goto('/')
    // Tier-2 is collapsed by default on mobile (20260604-dashboard-progressive-disclosure).
    await page.getByTestId('dashboard-tier2-toggle').click()
    await expect(page.getByTestId('independence-card')).toBeVisible()
    await page.getByTestId('independence-detail-link').click()
    await expect(page).toHaveURL(/\/financial-freedom/)
    await expect(page.getByTestId('fi-living-expense')).toBeVisible()
  })

  test('savings calculator compounds a typed saving (20261209)', async ({ page }) => {
    await page.context().addInitScript(
      (args: { key: string; state: string }) => {
        localStorage.setItem(args.key, args.state)
      },
      { key: STORAGE_KEY, state: minimalState({}) }
    )
    await page.goto('/financial-freedom')
    await expect(page.getByTestId('savings-calculator')).toBeVisible()
    await page.getByTestId('calculator-monthly').fill('600000')
    await page.getByTestId('calculator-rate').fill('10')
    await page.getByTestId('calculator-years').fill('10')
    await expect(page.getByTestId('calculator-final')).toHaveAttribute('data-value', '119918314')
    await expect(page.getByTestId('calculator-earned')).toContainText('47.918.314')
  })
})
