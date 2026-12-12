import { expect, type Page } from '@playwright/test';
import tests from '../fixtures/exam-hub.json';
import { EXAM_HUBS } from '../../src/config/exams';
import { SOCIAL_ROUTES } from '../../src/config/routes';

const CANONICAL_FOOTER_LINK_COUNT =
  1 + EXAM_HUBS.length + 7 + Object.keys(SOCIAL_ROUTES).length;

// The reference combines a different recruitment cycle with a demo CBT modal.
// Check the fixture before reconciling those regions with the public page.
export async function hubReference(page: Page) {
  await expect(page.locator('#tests-grid h3')).toHaveText(tests.map((t) => t.title));
  await page.evaluate(() => {
    document.querySelectorAll('#cbt-modal,#toast').forEach((node) => node.remove());
    for (const id of ['days', 'hours', 'mins', 'secs'])
      document.getElementById('cd-' + id)?.removeAttribute('id');
    for (const region of [
      '#ntab-dates',
      '#ntab-vacancies',
      '#ntab-changes',
      '#faq-list',
      '#tests-grid',
      'footer ul',
    ]) {
      document.querySelectorAll(region).forEach((node) => node.replaceChildren());
    }
    const breadcrumb = document.querySelector('a[href="/railway-exams"]');
    breadcrumb?.setAttribute('href', '/mock-tests/');
    const replacements: Record<string, string> = {
      '2026 Notice': '2025 Notice',
      '24 Free': 'Free',
      'CEN 06/2026': 'CEN 06/2025',
      'Launch Free CBT 1 Mock #01': 'Explore Free CBT 1 Mocks',
      'A. 2026 Important Dates': 'A. Important Dates',
      '3,548': '5,810',
      'What Changed in 2026': 'What Changed',
      '01.01.2027': '01.01.2026',
      'Stage 3: Document Verification': 'Stage 3 · Skill or aptitude test',
      'Stage 4: Medical Fitness': 'Stage 4 · Document verification and medical fitness',
    };
    for (const node of document.querySelectorAll('button,a,h2,h3,a span')) {
      if (!node.childElementCount)
        for (const [from, to] of Object.entries(replacements))
          node.textContent = node.textContent?.replace(from, to) ?? '';
    }
    const launch = document.querySelector('#hero-start-cbt span');
    if (launch) launch.textContent = 'Explore Free CBT 1 Mocks';
    for (const node of document.querySelectorAll('[data-filter]'))
      node.textContent =
        node.textContent
          ?.replace(/ \(\d+\)$/, '')
          .replace('CBT 2 Merit Mocks', 'CBT 2 Mocks')
          .replace(' 2026 & 2025', '') ?? '';
  });
}
export async function checkHub(page: Page) {
  await expect(page.locator('main')).toContainText('CBT 1 completed • 16–27 March 2026');
  await expect(page.locator('main')).not.toContainText('06/2026');
  await expect(page.locator('#ntab-vacancies tbody tr')).toHaveCount(6);
  await expect(page.locator('#ntab-dates')).toContainText('27 November 2025');
  await expect(page.locator('footer a')).toHaveCount(CANONICAL_FOOTER_LINK_COUNT);
  await expect(page.locator('#faq-list button')).toHaveCount(6);
  await page.keyboard.press('Control+k');
  await expect(page.locator('#cmd-modal')).toBeVisible();
  await page.locator('#cmd-input').fill('ssc');
  await expect(page.locator('#cmd-results')).toContainText('SSC GD');
}
