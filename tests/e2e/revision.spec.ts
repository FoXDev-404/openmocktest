import { expect, test } from '@playwright/test';
import { API_ROUTES, ROUTES } from '../../src/config/routes';

const q1Id = '00000000-0000-4000-8000-000000000101';
const q2Id = '00000000-0000-4000-8000-000000000102';
const q3Id = '00000000-0000-4000-8000-000000000103';

test('guest revision filters, bookmark removal, mark-revised, and live practice session', async ({ page }) => {
  await page.route('**' + API_ROUTES.revision, async route => {
    const body = route.request().postDataJSON() as { id: string; selected?: number };
    const prompt = {
      titleEn: 'RRB NTPC Graduate 2026-03-16 Shift 1',
      titleHi: 'आरआरबी एनटीपीसी स्नातक 2026-03-16 शिफ्ट 1',
      textEn: 'What is 25% of 160?',
      textHi: '160 का 25% क्या है?',
      optionsEn: ['30', '40', '45', '50'],
      optionsHi: ['30', '40', '45', '50'],
      passageEn: null,
      passageHi: null,
      imageUrl: null,
    };
    if (body.selected === undefined) {
      return route.fulfill({ json: { ok: true, data: { prompt } } });
    }
    return route.fulfill({
      json: {
        ok: true,
        data: {
          prompt,
          answer: {
            correct: body.selected === 1,
            correctIndex: 1,
            explanationEn: '25% of 160 is one quarter, which equals 40.',
            explanationHi: '160 का 25% एक चौथाई यानी 40 होता है।',
          },
        },
      },
    });
  });

  await page.addInitScript(({ q1, q2, q3 }) => {
    localStorage.setItem('omt:result:rrb-ntpc-graduate-2026-03-16-shift-1-en', JSON.stringify({
      testSlug: 'rrb-ntpc-graduate-2026-03-16-shift-1-en',
      lang: 'en',
      partD: null,
      savedAt: new Date(Date.now() - 3600_000).toISOString(),
      solutions: [
        {
          id: q1,
          sectionCode: 'C',
          selectedIndex: 0,
          correctIndex: 1,
          markedForReview: false,
          chapterSlug: 'percentages',
          chapterNameEn: 'Percentages',
          chapterNameHi: 'प्रतिशत',
        },
        {
          id: q2,
          sectionCode: 'A',
          selectedIndex: null,
          correctIndex: 2,
          markedForReview: true,
          chapterSlug: 'coding-decoding',
          chapterNameEn: 'Coding Decoding',
          chapterNameHi: 'कूटलेखन',
        },
        {
          id: q3,
          sectionCode: 'B',
          selectedIndex: 3,
          correctIndex: 3,
          markedForReview: false,
          chapterSlug: 'indian-polity',
          chapterNameEn: 'Indian Polity',
          chapterNameHi: 'भारतीय राजव्यवस्था',
        },
      ],
    }));
    localStorage.setItem('omt:bookmark:v1:' + q3, '1');
  }, { q1: q1Id, q2: q2Id, q3: q3Id });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(ROUTES.revision);
  await expect(page.locator('h1')).toHaveText('Revision notebook');
  await expect(page.locator('.rev-row')).toHaveCount(3);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

  // Switch to Hindi and check html[lang] + localized copy
  await page.locator('#lang-btn-hi').click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'hi');
  await expect(page.locator('h1')).toHaveText('रिवीज़न नोटबुक');
  await page.locator('#lang-btn-en').click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');

  // Remove bookmark from Indian Polity row
  const polityRow = page.locator('.rev-row', { hasText: 'Indian Polity' });
  await polityRow.getByRole('button', { name: 'Remove bookmark' }).click();
  await expect(page.locator('.rev-row')).toHaveCount(2);

  // Mark Coding Decoding as revised
  const codingRow = page.locator('.rev-row', { hasText: 'Coding Decoding' });
  await codingRow.getByRole('button', { name: 'Mark revised' }).click();
  await expect(page.locator('.rev-row')).toHaveCount(1);

  // Practice the remaining Percentages mistake
  await page.getByRole('button', { name: /Start revision/ }).click();
  await expect(page.locator('.rev-question')).toContainText('25% of 160');
  await page.locator('.rev-options button').nth(1).click();
  await page.getByRole('button', { name: 'Check answer' }).click();
  await expect(page.locator('.rev-feedback')).toContainText('Correct');
  await expect(page.locator('.rev-feedback')).toContainText('equals 40');
  await page.getByRole('button', { name: 'Finish' }).click();
  await expect(page.locator('h1')).toHaveText('Session complete');
  await page.getByRole('button', { name: 'Back to notebook' }).click();
  await expect(page.locator('.rev-row')).toHaveCount(1);
  // Item is now scheduled for tomorrow rather than due right now
  await expect(page.locator('.rev-stats')).toContainText('0Due now');

  // Unmount reset restores html[lang="en"]
  await page.locator('#lang-btn-hi').click();
  await page.locator('header a[href="/"]').first().click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
});

test('revision empty state works cleanly at 320px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto(ROUTES.revision);
  await expect(page.getByText('Complete a paper to start your notebook.')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
