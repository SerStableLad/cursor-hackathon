import { test, expect } from '@playwright/test'

test('Landing CTA navigates to onboarding and forecast overview renders cards', async ({ page }) => {
  await page.goto('/')
  // CTA present
  await expect(page.getByRole('main').getByText('Begin Onboarding')).toBeVisible()

  // Fill onboarding quickly
  await page.getByRole('link', { name: 'Onboarding' }).click()
  await page.locator('input[name="cnSurname"]').fill('王')
  await page.locator('input[name="cnGiven"]').fill('安')
  await page.locator('input[name="birthDate"]').fill('1990-01-02')
  // Snapshot auto-computes; navigate to forecast
  await page.getByRole('link', { name: 'Forecast' }).click()

  // Weekly tab selected by default; overview cards exist (5 categories)
  const overview = page.getByTestId('forecast-overview')
  await expect(overview).toBeVisible()
  const cards = overview.locator('.card-sage')
  await expect(cards).toHaveCount(5)

  // Switch to monthly
  await page.getByRole('tab', { name: 'Monthly' }).click()
  await expect(page.getByRole('tab', { selected: true })).toHaveText('Monthly')
})

