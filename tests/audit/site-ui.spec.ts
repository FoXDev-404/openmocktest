import { expect, test } from '@playwright/test';
import { EXAM_HUBS } from '../../src/config/exams';
import {
  ROUTES,
  examHubPath,
  examMockTestsPath,
  examPyqsPath,
  graduatePyqDetailPath,
  mockTestPath,
  pyqPaperPath,
  resultPath,
  chapterPyqPath,
} from '../../src/config/routes';
import { mockAttemptPaperRoute } from '../support/attempt-fixture';
import { seedResultRouteMocks } from '../support/result-fixture';
import { seedPractice } from '../support/home-fixture';

const result = resultPath('ssc-gd-full-practice-set-1');
const mock = mockTestPath('ssc-gd', 'full-practice-set-1');
const pyq = pyqPaperPath('rrb-ntpc', 'graduate-2026-03-16-shift-1-en');
const chapterMissing = chapterPyqPath('rrb-ntpc', 'algebra');
const chapterAlias = chapterPyqPath('rrb-ntpc', 'percentage');
const baseline = process.env.UI_AUDIT_BASELINE === '1';
const routes = [...new Set([
  ROUTES.home,
  ROUTES.login,
  '/signup/',
  ROUTES.mockTests,
  ROUTES.rrbNtpcGraduate,
  ROUTES.rrbNtpcGraduatePyq,
  ROUTES.rrbNtpcGraduateMockTest,
  graduatePyqDetailPath('2026-03-16-shift-1'),
  ROUTES.dailyQuiz,
  ROUTES.revision,
  ROUTES.typingTool,
  ROUTES.about,
  ROUTES.contact,
  ROUTES.privacyPolicy,
  ROUTES.terms,
  ROUTES.disclaimer,
  ROUTES.dashboard,
  ROUTES.dashboardProgress,
  ROUTES.weakChapters,
  ROUTES.bookmarks,
  ROUTES.dashboardProfile,
  ROUTES.settings,
  mock,
  pyq,
  chapterMissing,
  result,
  ...EXAM_HUBS.flatMap(({ id }) => [examHubPath(id), examMockTestsPath(id), examPyqsPath(id)]),
])];

test('site security headers, instagram redirect, and chapter alias', async ({ request }) => {
  const homeRes = await request.get(ROUTES.home);
  expect(homeRes.status()).toBe(200);
  const headers = homeRes.headers();
  expect(headers['x-content-type-options']).toBe('nosniff');
  expect(headers['x-frame-options']).toBe('SAMEORIGIN');
  expect(headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
  expect(headers['permissions-policy']).toContain('camera=()');
  expect(headers['content-security-policy']).toContain("object-src 'none'");

  const igRes = await request.get('/instagram/', { maxRedirects: 0 });
  expect([302, 307, 308]).toContain(igRes.status());
  expect(igRes.headers().location).toContain('utm_source=openmocktest');

  expect((await request.get(chapterAlias)).status()).toBe(200);
  expect((await request.get(chapterMissing)).status()).toBe(404);
});

for (const width of [1440, 390, 360]) {
  for (const route of baseline ? [mock, pyq, result] : routes) {
    test(`site UI ${width} ${route}`, async ({ page }) => {
      const pageErrors: string[] = [];
      page.on('pageerror', (error) => pageErrors.push(error.message));
      page.on('console', (message) => {
        if (message.type() === 'error' && !message.text().startsWith('Failed to load resource')) {
          pageErrors.push(message.text());
        }
      });
      await page.setViewportSize({ width, height: width < 640 ? 844 : 900 });
      if (route === mock || route === pyq) await mockAttemptPaperRoute(page);
      if (route === result) await seedResultRouteMocks(page);
      if (route === ROUTES.home || route === ROUTES.dailyQuiz || route === ROUTES.typingTool) {
        await seedPractice(page);
      }
      const response = await page.goto(route);
      if (route === '/signup/' || route === chapterMissing) expect(response?.status()).toBe(404);
      else expect(response?.status()).toBe(200);
      if (route.startsWith(ROUTES.dashboard)) await expect(page).toHaveURL(/\/login\/\?next=/);
      if (route === mock || route === pyq) await expect(page.locator('#blueprint-overview')).toBeVisible();
      if (route === result) await expect(page.locator('#kpi-score-val')).toBeVisible();
      if (route === ROUTES.dailyQuiz) await expect(page.locator('#dailyQOptions button')).toHaveCount(4);
      if (route === ROUTES.typingTool) await expect(page.locator('#typingInputArea')).toBeVisible();
      if (!baseline) {
        await expect(page.locator('header.site-header')).toHaveCount(1);
        await expect(page.locator('footer.site-footer')).toHaveCount(1);
        await expect(page.locator('footer.site-footer')).toHaveCSS('background-color', 'rgb(15, 37, 68)');
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      }
      if (width === 360) {
        expect(pageErrors).toEqual([]);
        return;
      }
      await page.evaluate(() => document.fonts.ready.then(() => undefined));
      const name =
        route.split('/').filter(Boolean).join('--').replace(/[^a-zA-Z0-9._-]+/g, '-') || 'home';
      const folder = baseline ? 'before-fixture' : 'after';
      await page.screenshot({
        path: `design/diffs/site-audit/${folder}/${name}-${width}.png`,
        animations: 'disabled',
        fullPage: true,
      });
      if (route === mock || route === pyq) {
        await page.locator('[data-launch-cbt]').first().click();
        await expect(page.locator('#cbt-overlay')).toBeVisible();
        await page.screenshot({
          path: `design/diffs/site-audit/${folder}/${name}-runner-${width}.png`,
          animations: 'disabled',
        });
      }
      expect(pageErrors).toEqual([]);
    });
  }
}
