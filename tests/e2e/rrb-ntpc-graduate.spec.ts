import { expect, test } from '@playwright/test';
import {
  ROUTES,
  ntpcTrackPyqDetailPath,
} from '../../src/config/routes';

test.describe('RRB NTPC Graduate & Undergraduate hubs, canonical routes, direct CBT launch & redirects', () => {
  test('renders Graduate hub, equal columns, Hindi direct /attempt/?start=1 launch, canonical SEO details, and dark mode mobile fit', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(ROUTES.rrbNtpcGraduate);

    await expect(page.locator('h1')).toHaveText('RRB NTPC Graduate');
    await expect(page.locator('#exam-pattern')).toContainText('General Awareness');
    await expect(page.locator('#exam-pattern')).toContainText('120');
    await expect(page.locator('#selection-process')).toContainText('Document Verification');
    await expect(page.locator('#preparation-strategy')).toContainText('Revision Notebook');

    // JSON-LD contains WebPage, BreadcrumbList, and FAQPage
    const schemaJson = await page.locator('script[type="application/ld+json"]').first().textContent();
    expect(schemaJson).toBeTruthy();
    const graphTypes = (
      JSON.parse(schemaJson ?? '{}')['@graph'] as Array<{ '@type': string }>
    ).map((node) => node['@type']);
    expect(graphTypes).toEqual(['WebPage', 'BreadcrumbList', 'FAQPage']);

    // Verify 2 equal-width columns in practice section on desktop
    const boxes = await page.locator('.grad-practice-grid > section').evaluateAll((els) =>
      els.map((el) => {
        const rect = el.getBoundingClientRect();
        return { width: Math.round(rect.width), top: Math.round(rect.top) };
      }),
    );
    expect(boxes).toHaveLength(2);
    expect(Math.abs((boxes[0]?.width ?? 0) - (boxes[1]?.width ?? 0))).toBeLessThanOrEqual(2);
    expect(Math.abs((boxes[0]?.top ?? 0) - (boxes[1]?.top ?? 0))).toBeLessThanOrEqual(2);

    // Syllabus accordion links to /rrb-ntpc-graduate/chapter/...
    await page.getByRole('button', { name: /General Awareness/i }).click();
    await expect(page.locator('#syllabus')).toContainText('Current Events');
    await expect(page.locator('#syllabus a[href^="/rrb-ntpc-graduate/chapter/"]').first()).toBeVisible();

    // Switch PYQ column to CBT 2 (empty honest state) and back to CBT 1
    const pyqSection = page.locator('section[aria-labelledby="hub-pyq-heading"]');
    await pyqSection.getByRole('button', { name: /CBT 2/ }).click();
    await expect(pyqSection).toContainText('have not been released');
    await pyqSection.getByRole('button', { name: 'Switch to CBT 1 Papers' }).click();

    // Test Dark Mode & mobile 360px zero overflow
    await page.getByRole('combobox', { name: /Theme/i }).selectOption('dark');
    await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark');
    await page.setViewportSize({ width: 360, height: 800 });
    await page.waitForTimeout(100);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);

    // Direct language selection -> CBT launch (?lang=hi&start=1) on /attempt/
    await page.setViewportSize({ width: 1440, height: 900 });
    const firstRow = pyqSection.locator('article.grad-paper-row').first();
    await firstRow.getByRole('button', { name: 'हिन्दी' }).click();
    const attemptLink = firstRow.locator('a.grad-launch-btn');
    const attemptHref = await attemptLink.getAttribute('href');
    expect(attemptHref).toMatch(
      /^\/rrb-ntpc-graduate\/pyq\/cbt-1-\d+-[a-z]+-2026-shift-\d+\/attempt\/\?lang=hi&start=1$/,
    );
    await attemptLink.click();

    // Lands directly in live timed CBT runner in Hindi and remains in Hindi across reload
    await expect(page.locator('#cbt-overlay')).toBeVisible({ timeout: 20_000 });
    await expect(page.locator('html')).toHaveAttribute('lang', 'hi');
    await expect(page).toHaveURL(/\/attempt\/\?lang=hi$/);
    await page.reload();
    await expect(page.locator('#cbt-overlay')).toBeVisible({ timeout: 20_000 });
    await expect(page.locator('html')).toHaveAttribute('lang', 'hi');

    // Canonical SEO detail URL /rrb-ntpc-graduate/pyq/cbt-1-27-march-2026-shift-2/ hides answer keys
    const canonicalGradPath = ntpcTrackPyqDetailPath('graduate', 'cbt-1-27-march-2026-shift-2');
    const detailRes = await page.goto(canonicalGradPath);
    expect(detailRes?.status()).toBe(200);
    await expect(page.locator('h1')).toContainText('27 March 2026');
    await expect(page.locator('#detail-questions-heading')).toContainText('(100)');
    const bodyHtml = await page.content();
    expect(bodyHtml).not.toContain('correctIndex');
    expect(bodyHtml).not.toContain('explanationEn');
    expect(bodyHtml).not.toContain('explanationHi');

    // Listing /pyq/ shows the panel-7 heading, six rows per page, filters and search
    await page.goto(ROUTES.rrbNtpcGraduatePyq);
    await expect(page.locator('h1')).toHaveText('Previous Year Questions (PYQs)');
    await expect(page.locator('main')).toContainText(
      'Practise real RRB NTPC questions from past years and get exam-ready.',
    );
    await expect(page.locator('tr.grad-pyq-row')).toHaveCount(6);
    await expect(page.locator('main')).toContainText('Showing 1–6 of 24 PYQs');
    await page.getByPlaceholder(/Search by date/i).fill('16 March');
    await expect(page.locator('tr.grad-pyq-row')).toHaveCount(3);
    await expect(page.locator('main')).toContainText('Showing 1–3 of 3 PYQs');
    await expect(page.locator('main')).toContainText('16 Mar 2026');

    // Listing /mock-test/ shows honest empty state + live chapter drills with EN/HI toggle
    await page.goto(ROUTES.rrbNtpcGraduateMockTest);
    await expect(page.locator('h1')).toContainText('RRB NTPC Graduate Mock Tests');
    await expect(page.locator('article.grad-paper-row').first()).toBeVisible();
  });

  test('renders symmetric Undergraduate hub, listings, canonical detail page, and direct CBT launch', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(ROUTES.rrbNtpcUndergraduate);

    await expect(page.locator('h1')).toHaveText('RRB NTPC Undergraduate');
    await expect(page.locator('main')).toContainText('CEN 06/2024');
    await expect(page.locator('#selection-process')).toContainText('Typing Skill Test');

    const pyqSection = page.locator('section[aria-labelledby="hub-pyq-heading"]');
    const firstRow = pyqSection.locator('article.grad-paper-row').first();
    const attemptHref = await firstRow.locator('a.grad-launch-btn').getAttribute('href');
    expect(attemptHref).toMatch(
      /^\/rrb-ntpc-undergraduate\/pyq\/cbt-1-\d+-[a-z]+-2025-shift-\d+\/attempt\/\?lang=en&start=1$/,
    );

    const ugDetailPath = ntpcTrackPyqDetailPath('undergraduate', 'cbt-1-7-august-2025-shift-1');
    const detailRes = await page.goto(ugDetailPath);
    expect(detailRes?.status()).toBe(200);
    await expect(page.locator('h1')).toContainText('7 August 2025');
    await expect(page.locator('#detail-questions-heading')).toContainText('(100)');

    await page.goto(ROUTES.rrbNtpcUndergraduatePyq);
    const ugRows = page.locator('tr.grad-pyq-row');
    await expect(ugRows).toHaveCount(6);
    await expect(ugRows.first()).toContainText('RRB NTPC Undergraduate – PYQ (2025)');
    await expect(page.locator('main')).toContainText('Showing 1–6 of 57 PYQs');
    await page.goto(ROUTES.rrbNtpcUndergraduateMockTest);
    await expect(page.locator('h1')).toContainText('RRB NTPC UG Mock Tests');
  });

  test('permanently redirects legacy /rrb-ntpc/ and /previous-year-question-papers/ URLs and keeps sitemap clean', async ({
    request,
  }) => {
    expect((await request.get('/rrb-ntpc-graduate/pyq/no-such-shift/')).status()).toBe(404);
    expect((await request.get('/rrb-ntpc-undergraduate/pyq/no-such-shift/')).status()).toBe(404);
    expect((await request.get('/rrb-ntpc-graduate/mock-test/no-such-mock/')).status()).toBe(404);

    for (const [legacy, expected] of [
      ['/rrb-ntpc/', '/rrb-ntpc-graduate/'],
      ['/previous-year-question-papers/', '/rrb-ntpc-graduate/pyq/'],
      ['/rrb-ntpc/mock-test/', '/rrb-ntpc-graduate/mock-test/'],
      ['/rrb-ntpc/previous-year-question-papers/', '/rrb-ntpc-graduate/pyq/'],
      [
        '/rrb-ntpc/previous-year-question-papers/graduate-2026-03-16-shift-1-hi/',
        '/rrb-ntpc-graduate/pyq/cbt-1-16-march-2026-shift-1/attempt/?lang=hi',
      ],
      [
        '/rrb-ntpc/previous-year-question-papers/chapter/vedic-society/',
        '/rrb-ntpc-graduate/chapter/vedic-society/',
      ],
      ['/ssc-gd/previous-year-question-papers/', '/ssc-gd/pyq/'],
    ] as const) {
      const res = await request.get(legacy, { maxRedirects: 0 });
      expect(res.status(), legacy).toBe(308);
      expect(res.headers()['location'], legacy).toBe(expected);
    }

    const sitemap = await (await request.get('/sitemap.xml')).text();
    expect(sitemap).toContain('/rrb-ntpc-graduate/');
    expect(sitemap).toContain('/rrb-ntpc-graduate/pyq/');
    expect(sitemap).toContain('/rrb-ntpc-graduate/pyq/cbt-1-27-march-2026-shift-2/');
    expect(sitemap).toContain('/rrb-ntpc-undergraduate/');
    expect(sitemap).toContain('/rrb-ntpc-undergraduate/pyq/');
    expect(sitemap).toContain('/rrb-ntpc-undergraduate/pyq/cbt-1-7-august-2025-shift-1/');
    expect(sitemap).not.toContain('<loc>https://openmocktest.rajpal010304.workers.dev/rrb-ntpc/</loc>');
    expect(sitemap).not.toContain('/previous-year-question-papers/');
    expect(sitemap).not.toContain('/attempt/');
  });
});
