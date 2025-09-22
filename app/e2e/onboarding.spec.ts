import { test, expect } from '@playwright/test'

test('Onboarding fills and shows snapshot preview with partial accuracy', async ({ page }) => {
  await page.goto('/onboarding?noauth=1')
  await page.locator('input[name="cnSurname"]').fill('王')
  await page.locator('input[name="cnGiven"]').fill('安')
  await page.locator('input[name="birthDate"]').fill('1990-01-02')
  // Auto-compute occurs; show badge and preview
  await expect(page.getByText(/Accuracy:\s*partial/i)).toBeVisible()
  await expect(page.getByText('Snapshot Preview')).toBeVisible()
})

