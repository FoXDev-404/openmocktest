import { expect, test } from '@playwright/test';
import { EXAM_HUBS } from '../../src/config/exams';
import {
  ROUTES,
  examHubPath,
  examMockTestsPath,
  examPyqsPath,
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
const chapter = chapterPyqPath('rrb-ntpc', 'algebra');
const baseline = process.env.UI_AUDIT_BASELINE === '1';
const routes = [
  ROUTES.home,
  ROUTES.login,
  '/signup/',
  ROUTES.mockTests,
  ROUTES.previousYearQuestionPapers,
  ROUTES.dailyQuiz,
  ROUTES.typingTool,
  ROUTES.about,
  ROUTES.contact,
  ROUTES.privacyPolicy,
  ROUTES.terms,
  ROUTES.disclaimer,
  ROUTES.dashboard,
  ROUTES.weakChapters,
  ROUTES.bookmarks,
  ROUTES.settings,
  mock,
  pyq,
  chapter,
  result,
  ...EXAM_HUBS.flatMap(({ id }) => [examHubPath(id), examMockTestsPath(id), examPyqsPath(id)]),
];

for (const width of [1440, 390]) {
  for (const route of baseline ? [mock, pyq, result] : routes) {
    test(`site UI ${width} ${route}`, async ({ page }) => {
      const pageErrors: string[] = [];
      page.on('pageerror', (error) => pageErrors.push(error.message));
      page.on('console', (message) => {
        if (message.type() === 'error' && !message.text().startsWith('Failed to load resource')) {
          pageErrors.push(message.text());
        }
      });
      await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
      if (route === mock || route === pyq) await mockAttemptPaperRoute(page);
      if (route === result) await seedResultRouteMocks(page);
      if (route === ROUTES.home || route === ROUTES.dailyQuiz || route === ROUTES.typingTool) {
        await seedPractice(page);
      }
      const response = await page.goto(route);
      if (route === '/signup/' || route === chapter) expect(response?.status()).toBe(404);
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
      await page.evaluate(() => document.fonts.ready.then(() => undefined));
      const name = route.split('/').filter(Boolean).join('--') || 'home';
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
