import { test, expect } from '@playwright/test'

test('Landing shows brand and CTA is keyboard navigable', async ({ page }) => {
  await page.goto('/')
  // Brand in banner
  const banner = page.getByRole('banner')
  await expect(banner.getByText('Sage').first()).toBeVisible()
  // CTA present
  const cta = page.getByRole('button', { name: 'Begin Onboarding' })
  await expect(cta).toBeVisible()
  // Keyboard focus shows tokenized focus ring
  await cta.focus()
  const outlineWidth = await cta.evaluate((el) => getComputedStyle(el).outlineWidth)
  expect(outlineWidth).not.toBe('0px')
  // Enter activates and navigates
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/onboarding$/)
})

