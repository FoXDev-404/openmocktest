import { expect, test } from '@playwright/test';

test('a real local guest result opens again from its Graduate PYQ row', async ({ page, baseURL }) => {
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
  const row = page.locator('tr.grad-pyq-row');
  await expect(row).toHaveCount(1);
  await expect(row).toContainText('16 Mar 2026');
  await expect(row).toContainText('1.00/100');
  await row.scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'design/diffs/guest-proof.png' });
  await row.locator('a[href*="/result/"]').click();
  await expect(page.locator('#kpi-score-val')).toHaveText('1.00');
});

test('mobile PYQ table preserves filters and keeps progress separate for each language', async ({ page }) => {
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
  await page.getByPlaceholder(/Search by date/i).fill('16 March');
  const rows = page.locator('tr.grad-pyq-row');
  await expect(rows).toHaveCount(3);

  const firstShift = page.locator('tr.grad-pyq-row[data-paper-slug="cbt-1-16-march-2026-shift-1"]');
  await expect(firstShift).toContainText('In Progress');
  await expect(firstShift).toContainText('Resume');
  await expect(firstShift).not.toContainText('73/100');

  await firstShift.getByRole('button', { name: 'हिन्दी' }).click();
  await expect(firstShift).toContainText('73/100');
  await expect(firstShift.locator('a[href*="/result/"]')).toHaveAttribute('href', /shift-1-hi\/$/);

  await firstShift.getByRole('button', { name: 'English' }).click();
  await expect(firstShift).toContainText('In Progress');
  await expect(firstShift).not.toContainText('73/100');

  // Item-level status treats a paper completed in either language as Completed.
  await page.locator('select[aria-label="Status"]').selectOption('completed');
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText('16 Mar 2026');

  await page.locator('select[aria-label="Status"]').selectOption('in_progress');
  await expect(rows).toHaveCount(0);
  await expect(page.locator('main')).toContainText('No PYQ papers match these filters.');

  await page.getByRole('button', { name: 'Reset Filters' }).first().click();
  await expect(rows).toHaveCount(6);
  await expect(page.locator('main')).toContainText('Showing 1–6 of 24 PYQs');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
