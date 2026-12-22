import { test, expect } from '@playwright/test';
import { seedPractice } from '../support/home-fixture';
import { API_ROUTES, ROUTES } from '../../src/config/routes';

test('typing duration, paste protection, corrections and restart', async ({ page }) => {
  await seedPractice(page);
  await page.clock.install();
  await page.goto(ROUTES.typingTool);
  const input = page.locator('#typingInputArea');
  const duration = page.locator('#typingDuration');
  await duration.selectOption('60');
  await input.dispatchEvent('paste', { cancelable: true });
  await expect(page.locator('#typingStatusMsg')).toContainText('Pasting');
  await expect(page.locator('#typingTimer')).toHaveText('60');
  await input.fill('Consistent!');
  await input.press('Backspace');
  await expect(duration).toBeDisabled();
  await page.clock.fastForward(31000);
  await expect(input).toBeEnabled();
  await page.clock.fastForward(30000);
  await expect(input).toBeDisabled();
  await expect(page.locator('#typingWpm')).toHaveText('2');
  await expect(page.locator('#typingAccuracy')).toHaveText('100');
  await expect(page.locator('dt').filter({ hasText: 'Backspaces' }).locator('..')).toHaveText('Backspaces1');
  await page.locator('#typingRestartBtn').click();
  await expect(duration).toBeEnabled();
  await expect(page.locator('#typingTimer')).toHaveText('60');
});

test('a guest can complete Hindi and switch back to English after restarting', async ({ page }) => {
  const text = 'सरल अभ्यास';
  await page.route('**' + API_ROUTES.practice, route => route.fulfill({
    json: { ok: true, data: { counts: {}, passage: { id: 'en', text: 'Practice today.' }, passageHi: { id: 'hi', text } } },
  }));
  await page.setViewportSize({ width: 360, height: 820 });
  await page.goto(ROUTES.typingTool);
  const select = page.locator('#typingLanguage');
  const input = page.locator('#typingInputArea');
  await select.selectOption('hi');
  await expect(page.locator('#typingPassageDisplay')).toHaveText(text);
  await input.fill('सरल');
  await expect(select).toBeDisabled();
  await input.fill(text);
  await expect(input).toBeDisabled();
  await expect(page.locator('#typingAccuracy')).toHaveText('100');
  await page.locator('#typingRestartBtn').click();
  await select.selectOption('en');
  await expect(page.locator('#typingPassageDisplay')).toHaveText('Practice today.');
  await expect(input).toHaveValue('');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});
