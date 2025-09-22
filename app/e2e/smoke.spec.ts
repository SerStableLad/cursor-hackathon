import { test, expect } from '@playwright/test';

test('home renders header', async ({ page }) => {
  await page.goto('/');
  // Header banner contains product name "Sage"
  const banner = page.getByRole('banner')
  await expect(banner.getByText('Sage').first()).toBeVisible();
});
