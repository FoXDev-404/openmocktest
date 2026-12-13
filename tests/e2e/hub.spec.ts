import { test, expect } from '@playwright/test';
import { SOCIAL_ROUTES } from '../../src/config/routes';
test('NTPC hub interactions and metadata', async ({ page }) => {
  await page.goto('/rrb-ntpc/');
  await expect(page.locator('h1')).toContainText('RRB NTPC Graduate');
  const json = await page.locator('script[type="application/ld+json"]').first().textContent();
  expect(JSON.parse(json ?? '')['@graph'].map((item: { '@type': string }) => item['@type'])).toEqual([
    'WebPage',
    'BreadcrumbList',
    'FAQPage',
  ]);
  await page.locator('#diag-lang-btn').click();
  await expect(page.locator('#diag-q-text')).toContainText('रेल');
  await page.locator('#diag-opts button').first().click();
  await expect(page.locator('#diag-live-score')).toHaveText('1.00');
  await page.locator('[data-ntab=eligibility]').click();
  await page.locator('#dob-input').fill('1993-01-02');
  await page.locator('#check-dob-btn').click();
  await expect(page.locator('#dob-result')).toContainText('Within');
  await page.locator('[data-ptab=compare]').click();
  await expect(page.locator('#ptab-compare')).toBeVisible();
  await page.locator('#pl-ga').press('End');
  await expect(page.locator('#pl-buf')).toContainText('-9');
  await page.locator('#calc-wrg').press('Home');
  await expect(page.locator('#calc-raw')).toHaveText('74.00');
  await page.keyboard.press('Control+k');
  await page.locator('#cmd-input').fill('Number System');
  await page.locator('#cmd-results a').filter({ hasText: 'Decimals' }).click();
  await expect(page.locator('#syllabus-grid')).toContainText('Number System');
  await page.locator('[data-stab=ga]').click();
  await expect(page.locator('#syllabus-grid')).toContainText('Current Events');
  await page.locator('[data-stab=math]').click();
  await expect(page.locator('#syllabus-grid')).not.toContainText('Current Events');
  await page.locator('#faq-list button').nth(1).click();
  await expect(page.locator('#faq-list button').nth(1)).toHaveAttribute('aria-expanded', 'true');
});
test('public links, robots and unknown slugs', async ({ request }) => {
  for (const path of [
    '/ssc-gd/',
    '/ssc-gd/mock-test/',
    '/ssc-gd/previous-year-question-papers/',
    '/mock-tests/',
    '/previous-year-question-papers/',
    '/about/',
    '/terms/',
    '/privacy-policy/',
    '/contact/',
    '/disclaimer/',
  ])
    expect((await request.get(path)).status(), path).toBe(200);
  expect((await request.get('/no-such-exam/')).status()).toBe(404);
  for (const path of Object.values(SOCIAL_ROUTES)) {
    const response = await request.get(path, { maxRedirects: 0 });
    expect(response.status()).toBe(302);
    expect(response.headers().location).toContain('utm_source=openmocktest');
  }
  const robots = await (await request.get('/robots.txt')).text();
  expect(robots.match(/Disallow:.*/g)).toEqual(['Disallow: /api/']);
  const sitemap = await (await request.get('/sitemap.xml')).text();
  expect(sitemap).toContain('/rrb-ntpc/mock-test/');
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
