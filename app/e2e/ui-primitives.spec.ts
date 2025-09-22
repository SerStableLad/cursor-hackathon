import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('/?e2e=1');
});

test('Button focus ring and hover luminance change', async ({ page }) => {
  const btn = page.getByTestId('btn-primary');
  await btn.focus();
  const outlineWidth = await btn.evaluate((el) => getComputedStyle(el).outlineWidth);
  expect(outlineWidth).not.toBe('0px');

  const bgBefore = await btn.evaluate((el) => getComputedStyle(el).backgroundColor);
  await btn.hover();
  const bgAfter = await btn.evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(bgAfter).not.toBe(bgBefore);
});

test('Input displays focus ring using tokens', async ({ page }) => {
  const input = page.locator('#e2e-input');
  await input.focus();
  const outlineWidth = await input.evaluate((el) => getComputedStyle(el).outlineWidth);
  expect(outlineWidth).not.toBe('0px');
});

test('Card surface has token background, shadow, radius', async ({ page }) => {
  const card = page.getByTestId('e2e-card');
  const bg = await card.evaluate((el) => getComputedStyle(el).backgroundColor);
  const shadow = await card.evaluate((el) => getComputedStyle(el).boxShadow);
  const radius = await card.evaluate((el) => getComputedStyle(el).borderTopLeftRadius);
  // agedParchment #F5F1E9 → rgb(245, 241, 233)
  expect(bg).toBe('rgb(245, 241, 233)');
  expect(shadow).toContain('0px 4px 12px');
  expect(radius).toBe('4px');
});

test('Select is keyboard navigable', async ({ page }) => {
  const sel = page.locator('select#sel');
  await sel.focus();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(sel).toHaveValue('b');
});

test('Modal traps focus and closes on ESC', async ({ page }) => {
  await page.getByTestId('open-modal').click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Tab');
  // Focus should remain inside (button inside has autofocus); after Tab, still inside content
  const activeTag = await page.evaluate(() => (document.activeElement as HTMLElement)?.tagName);
  expect(activeTag).toBe('BUTTON');
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
});

test('Tabs arrow navigation updates tabpanel', async ({ page }) => {
  const currentTab = page.getByRole('tab', { selected: true });
  await currentTab.press('ArrowRight');
  await expect(page.getByRole('tabpanel')).toHaveText('P2');
});
