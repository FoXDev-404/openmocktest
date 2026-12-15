import { test, expect } from '@playwright/test';
import { SOCIAL_ROUTES } from '../../src/config/routes';

test('NTPC Graduate hub interactions and metadata', async ({ page }) => {
  await page.goto('/rrb-ntpc-graduate/');
  await expect(page.locator('h1')).toContainText('RRB NTPC Graduate');
  const json = await page.locator('script[type="application/ld+json"]').first().textContent();
  expect(JSON.parse(json ?? '')['@graph'].map((item: { '@type': string }) => item['@type'])).toEqual([
    'WebPage',
    'BreadcrumbList',
    'FAQPage',
  ]);

  // Practice columns: PYQ shows at most 4 rows with a direct attempt launch per language.
  const pyqSection = page.locator('section[aria-labelledby="hub-pyq-heading"]');
  await expect(pyqSection.locator('article.grad-paper-row')).toHaveCount(4);
  const firstRow = pyqSection.locator('article.grad-paper-row').first();
  await expect(firstRow.locator('a.grad-launch-btn')).toHaveAttribute(
    'href',
    /^\/rrb-ntpc-graduate\/pyq\/cbt-1-\d+-[a-z]+-2026-shift-\d+\/attempt\/\?lang=en&start=1$/,
  );
  await firstRow.getByRole('button', { name: 'हिन्दी' }).click();
  await expect(firstRow.locator('a.grad-launch-btn')).toHaveAttribute(
    'href',
    /^\/rrb-ntpc-graduate\/pyq\/cbt-1-\d+-[a-z]+-2026-shift-\d+\/attempt\/\?lang=hi&start=1$/,
  );
  await expect(pyqSection.getByRole('combobox', { name: 'Select year' })).toContainText('2026');

  // CBT 2 has no published graduate shift papers yet; the empty state links back to CBT 1.
  await pyqSection.getByRole('button', { name: /CBT 2/ }).click();
  await expect(pyqSection).toContainText('have not been released');
  await pyqSection.getByRole('button', { name: 'Switch to CBT 1 Papers' }).click();
  await expect(pyqSection.locator('article.grad-paper-row')).toHaveCount(4);

  // Mock column is honest about the curated series and falls back to chapter drills.
  const mockSection = page.locator('section[aria-labelledby="hub-mock-heading"]');
  await expect(mockSection).toContainText('being curated');
  await mockSection.getByRole('button', { name: /CBT 2/ }).click();
  await expect(mockSection).toContainText('being curated');

  // Reference sections and accordions.
  await expect(page.locator('#exam-overview')).toContainText('rrbcdg.gov.in');
  await expect(page.locator('#exam-pattern')).toContainText('General Awareness');
  await expect(page.locator('#selection-process')).toContainText('Document Verification');
  await page.getByRole('button', { name: /General Awareness/i }).click();
  await expect(page.locator('#syllabus')).toContainText('Current Events');
  await expect(page.locator('#syllabus a[href^="/rrb-ntpc-graduate/chapter/"]').first()).toBeVisible();

  const faqButtons = page.locator('#faqs button');
  await expect(faqButtons.nth(0)).toHaveAttribute('aria-expanded', 'true');
  await faqButtons.nth(1).click();
  await expect(faqButtons.nth(1)).toHaveAttribute('aria-expanded', 'true');
  await expect(faqButtons.nth(0)).toHaveAttribute('aria-expanded', 'false');
});

test('public links, robots and unknown slugs', async ({ request }) => {
  test.setTimeout(120_000);
  for (const path of [
    '/ssc-gd/',
    '/ssc-gd/mock-test/',
    '/ssc-gd/pyq/',
    '/mock-tests/',
    '/rrb-ntpc-graduate/',
    '/rrb-ntpc-graduate/pyq/',
    '/rrb-ntpc-graduate/mock-test/',
    '/rrb-ntpc-undergraduate/',
    '/rrb-ntpc-undergraduate/pyq/',
    '/about/',
    '/terms/',
    '/privacy-policy/',
    '/contact/',
    '/disclaimer/',
  ])
    expect((await request.get(path)).status(), path).toBe(200);

  // Legacy PYQ/hub URLs permanently redirect to the canonical track routes.
  for (const [legacy, expected] of [
    ['/rrb-ntpc/', '/rrb-ntpc-graduate/'],
    ['/previous-year-question-papers/', '/rrb-ntpc-graduate/pyq/'],
    ['/ssc-gd/previous-year-question-papers/', '/ssc-gd/pyq/'],
  ] as const) {
    const response = await request.get(legacy, { maxRedirects: 0 });
    expect(response.status(), legacy).toBe(308);
    expect(response.headers().location, legacy).toBe(expected);
  }

  expect((await request.get('/no-such-exam/')).status()).toBe(404);
  for (const path of Object.values(SOCIAL_ROUTES)) {
    const response = await request.get(path, { maxRedirects: 0 });
    expect(response.status()).toBe(302);
    expect(response.headers().location).toContain('utm_source=openmocktest');
  }
  const robots = await (await request.get('/robots.txt')).text();
  expect(robots.match(/Disallow:.*/g)).toEqual(['Disallow: /api/']);
  const sitemap = await (await request.get('/sitemap.xml')).text();
  expect(sitemap).toContain('/rrb-ntpc-graduate/pyq/');
  expect(sitemap).not.toContain('/rrb-ntpc/mock-test/');
  expect(sitemap).not.toContain('/previous-year-question-papers/');
  expect(sitemap).not.toMatch(/dashboard|result\/|login\//);
  for (const iconPath of ['/openmocktest-logo.svg', '/favicon.ico', '/apple-touch-icon.png']) {
    const iconResponse = await request.get(iconPath, { maxRedirects: 0 });
    expect(iconResponse.status(), iconPath).toBe(200);
  }
  const homeHtml = await (await request.get('/')).text();
  expect(homeHtml).toContain('href="/openmocktest-logo.svg"');
  expect(homeHtml).toContain('href="/favicon.ico"');
  expect(homeHtml).toContain('href="/apple-touch-icon.png"');
});
