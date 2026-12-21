import { expect, test } from '@playwright/test';
import { API_ROUTES } from '../../src/config/routes';
import { buildAttemptPaperPayload } from '../support/attempt-fixture';

test('a Hindi-only source paper remains in Hindi throughout CBT', async ({ page }) => {
  const fixture = buildAttemptPaperPayload('hi');
  const paper = {
    ...fixture,
    test: {
      ...fixture.test,
      slug: 'rrb-ntpc-graduate-2026-03-16-shift-1-hi',
      setSlug: 'graduate-2026-03-16-shift-1-hi',
    },
  };
  await page.route(`**${API_ROUTES.mockPaper(paper.test.slug)}`, (route) =>
    route.fulfill({ json: { ok: true, data: route.request().method() === 'POST' ? { paper: paper, clientAttemptUid: route.request().postDataJSON().resumeUid ?? crypto.randomUUID() } : paper } }),
  );

  await page.goto('/rrb-ntpc-graduate/pyq/cbt-1-16-march-2026-shift-1/attempt/?lang=hi');
  await expect(page.locator('#hero-lang-label')).toHaveText('केवल हिंदी');
  await expect(page.locator('#hero-lang-toggle')).toBeDisabled();
  await expect(page.locator('#blueprint-overview')).not.toContainText('Bilingual EN / HI');
  await expect(page.getByText('यह प्रश्नपत्र किस भाषा में उपलब्ध है?')).toBeVisible();
  await page.locator('[data-launch-cbt]').first().click();
  await expect(page.locator('#cbt-lang-btn')).toBeDisabled();
  await expect(page.locator('#cbt-q-text')).toContainText(paper.questions[0]?.textHi ?? '');
});
