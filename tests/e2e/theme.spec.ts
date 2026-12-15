import { expect, test } from '@playwright/test';
import { ROUTES } from '../../src/config/routes';
import { seedPractice } from '../support/home-fixture';
import { seedResultRouteMocks } from '../support/result-fixture';

test('theme switcher supports system, light, and dark persistence without overflow', async ({ page }) => {
  await seedPractice(page);
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto(ROUTES.home);
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('html')).toHaveAttribute('data-preference', 'system');
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe('rgb(10, 19, 33)');

  // Explicitly select Light, reload, then Dark, reload
  await page.locator('#theme-switch').selectOption('light');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(page.locator('html')).toHaveAttribute('data-preference', 'light');

  await page.locator('#theme-switch').selectOption('dark');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('#theme-switch')).toHaveValue('dark');

  // Verify dark mode across key student pages + narrow 320px/360px mobile viewports
  await seedResultRouteMocks(page);
  for (const [route, width] of [
    [ROUTES.home, 320],
    [ROUTES.rrbNtpcGraduatePyq, 360],
    [ROUTES.dailyQuiz, 360],
    [ROUTES.typingTool, 360],
    [ROUTES.revision, 360],
    ['/result/ssc-gd-full-practice-set-1/', 390],
  ] as const) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto(route);
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      `horizontal overflow on ${route} at ${width}px`,
    ).toBe(true);
  }
});
