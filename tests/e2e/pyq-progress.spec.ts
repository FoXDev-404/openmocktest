import { expect, test } from '@playwright/test';

test('a real local guest result opens again from its Graduate PYQ card', async ({ page, baseURL }) => {
  test.skip(
    !baseURL ||
      new URL(baseURL).hostname !== '127.0.0.1' ||
      !process.env.TEST_DATABASE_URL ||
      process.env.TEST_DATABASE_URL !== process.env.DATABASE_URL ||
      new URL(process.env.TEST_DATABASE_URL).hostname !== '127.0.0.1',
    'Requires a disposable local catalog',
  );
  test.slow();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/rrb-ntpc-graduate/pyq/cbt-1-16-march-2026-shift-1/attempt/?lang=en');
  await page.locator('[data-launch-cbt]').first().click();
  await expect(page.locator('#cbt-report-btn')).toHaveAttribute('href', /qid=.*source=/);
  await page.locator('#cbt-options button[role="radio"]').first().click();
  await page.locator('#cbt-save-next').click();
  await page.locator('#cbt-open-submit').click();
  await page.locator('#confirm-submit-btn').click();
  await expect(page.locator('#kpi-score-val')).toHaveText('1.00');

  await page.goto('/rrb-ntpc-graduate/pyq/');
  await page.getByPlaceholder(/Search by date/i).fill('16 March Shift 1');
  const card = page.locator('article.grad-paper-row');
  await expect(card).toHaveCount(1);
  await expect(card).toContainText('16 March 2026');
  await expect(card).toContainText('1.00/100');
  await card.scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'design/diffs/guest-proof.png' });
  await card.locator('a[href*="/result/"]').click();
  await expect(page.locator('#kpi-score-val')).toHaveText('1.00');
});

test('mobile PYQs preserve filters and keep progress separate for each language', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    const slug = 'rrb-ntpc-graduate-2026-03-16-shift-1';
    localStorage.setItem(
      'omt:attempt:' + slug + '-en',
      JSON.stringify({
        version: 0,
        state: {
          clientAttemptUid: crypto.randomUUID(),
          startedAt: Date.now() - 5000,
          currentIndex: 1,
          paperHash: 'paper',
          stage: 'runner',
          lang: 'en',
          responses: {},
          visited: {},
          partD: null,
        },
      }),
    );
    localStorage.setItem(
      'omt:result:' + slug + '-hi',
      JSON.stringify({
        testSlug: slug + '-hi',
        score: 73,
        totalMarks: 100,
        chapters: [],
        solutions: [{}],
        savedAt: new Date(Date.now() - 30000).toISOString(),
      }),
    );
  });

  await page.goto('/rrb-ntpc-graduate/pyq/');
  await page.locator('select[aria-label="All Shifts"]').selectOption('1');
  await page.locator('select[aria-label="All Status"]').selectOption('in_progress');
  const cards = page.locator('article.grad-paper-row');
  await expect(cards).toHaveCount(1);
  await expect(cards).toContainText('Resume');

  await page.locator('select[aria-label="All Status"]').selectOption('completed');
  await expect(cards).toHaveCount(1);
  const hiBtn = cards.getByRole('button', { name: 'हिन्दी' });
  await hiBtn.click();
  await expect(cards).toContainText('73/100');
  await expect(cards.locator('a[href*="/result/"]')).toHaveAttribute('href', /shift-1-hi\/$/);

  await page.getByRole('button', { name: 'Reset Filters' }).click();
  await expect(cards.first()).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
