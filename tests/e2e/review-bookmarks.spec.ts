import { expect, test } from '@playwright/test';
import { buildResultFixtureData } from '../support/result-fixture';
import { resultPath } from '../../src/config/routes';

test('guest can filter review flags and retain or remove local bookmarks after reload', async ({ page }) => {
  const { paper, result } = buildResultFixtureData();
  const first = result.solutions[0];
  if (!first) throw new Error('Missing solution');
  first.markedForReview = true;
  await page.route('**/api/mocks/*/paper**', route => route.fulfill({ json: { ok: true, data: paper } }));
  await page.addInitScript(value => localStorage.setItem('omt:result:' + value.testSlug, JSON.stringify(value)), result);
  await page.goto(resultPath(result.testSlug));
  const cards = page.locator('#question-review-list article');
  await page.locator('[data-qfilter="marked"]').click();
  await expect(cards).toHaveCount(1);
  await cards.getByRole('button', { name: 'Bookmark', exact: true }).click();
  await expect(cards.getByRole('button', { name: 'Remove bookmark' })).toBeVisible();
  await page.reload();
  await page.locator('[data-qfilter="bookmarked"]').click();
  await expect(cards).toHaveCount(1);
  await cards.getByRole('button', { name: 'Remove bookmark' }).click();
  await expect(cards).toHaveCount(0);
  await expect(page.locator('[data-qfilter="bookmarked"]')).toContainText('(0)');
});
