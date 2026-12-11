// Portfolio visitors: a first visit can load a fictional profile and leave it again.
import { expect, test } from './fixtures'

test('sample data fills the app, survives a reload and can be cleared', async ({ page }) => {
  // A new browser context starts with empty storage; `freshPage` would wipe it again
  // on every navigation, which defeats the reload check.
  await page.goto('/')
  await expect(page).toHaveTitle('MisFinanzas')
  await page.getByTestId('demo-load').click()

  await expect(page.getByTestId('demo-banner')).toBeVisible()
  await expect(page.getByTestId('hero-available')).toBeVisible()
  await expect(page.getByTestId('demo-invite')).toHaveCount(0)
  await expect(page.getByTestId('dashboard-flow-section')).toContainText(/flujo de caja/i)

  await page.reload()
  await expect(page.getByTestId('demo-banner')).toBeVisible()

  await page.goto('/debts')
  await expect(page).toHaveTitle('Deudas · MisFinanzas')
  await expect(page.getByTestId('debt-priority-item')).toHaveCount(3)
  await expect(page.getByTestId('demo-banner')).toBeVisible()

  await page.getByTestId('demo-exit').click()
  await expect(page).toHaveURL(/\/$/)
  await expect(page.getByTestId('demo-banner')).toHaveCount(0)
  await expect(page.getByTestId('demo-invite')).toBeVisible()
})
