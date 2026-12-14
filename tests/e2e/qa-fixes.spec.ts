import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';

test.describe('QA audit remediation & regression checks', () => {
  test('EXAM-01 & A11Y-01 & CONTENT-03/04 & UI-02: Hindi and English 16 Mar Shift 1 grade -41 identically', async ({
    page,
  }) => {
    test.slow();
    // 1. Hindi paper: lang="hi", localized copy, hidden JSON blueprint button, -41 at index 2 (Option C)
    await page.goto('/rrb-ntpc/previous-year-question-papers/graduate-2026-03-16-shift-1-hi/');
    await expect(page.locator('html')).toHaveAttribute('lang', 'hi');
    await expect(page.locator('#open-json-btn')).toHaveCount(0);
    await expect(page.getByText('परीक्षा निर्देश एवं अंकन रणनीति')).toBeVisible();

    await page.locator('[data-launch-cbt]').first().click();
    await expect(page.locator('#cbt-overlay')).toBeVisible();
    await expect(page.locator('#cbt-q-text')).toContainText('(-9)');
    // Option C is -41 in Hindi version (index 2)
    await page.locator('#cbt-options button[role="radio"]').nth(2).click();
    await page.locator('#cbt-save-next').click();

    await page.locator('#cbt-open-submit').click();
    await expect(page.locator('#submit-confirm-modal')).toBeVisible();
    await page.locator('#confirm-submit-btn').click();
    await page.waitForURL(/\/result\/rrb-ntpc-graduate-2026-03-16-shift-1-hi\//);
    await expect(page.locator('html')).toHaveAttribute('lang', 'hi');
    await expect(page.locator('#kpi-score-val')).toHaveText('1.00');
    await expect(page.locator('#kpi-negative-note')).toContainText('0.00');

    // Unmount reset from Hindi Result back to Home restores html[lang="en"]
    await page.locator('header a[href="/"]').first().click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');

    // 2. English paper: -41 at index 0 (Option A), submit modal does not falsely promise "bilingual solutions"
    await page.goto('/rrb-ntpc/previous-year-question-papers/graduate-2026-03-16-shift-1-en/');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('#open-json-btn')).toHaveCount(0);

    await page.locator('[data-launch-cbt]').first().click();
    await expect(page.locator('#cbt-report-btn')).toHaveAttribute('href', /\/contact\/\?exam=rrb-ntpc/);
    await page.locator('#cbt-options button[role="radio"]').first().click();
    await page.locator('#cbt-save-next').click();

    await page.locator('#cbt-open-submit').click();
    await expect(page.locator('#submit-confirm-modal')).toBeVisible();
    await expect(page.locator('#submit-confirm-modal')).not.toContainText(/bilingual solutions/i);
    await page.locator('#confirm-submit-btn').click();
    await page.waitForURL(/\/result\/rrb-ntpc-graduate-2026-03-16-shift-1-en\//);
    await expect(page.locator('#kpi-score-val')).toHaveText('1.00');
    await expect(page.locator('#kpi-negative-note')).toContainText('0.00');
  });

  test('EXAM-001: saved Q6 answer survives page reload cleanly', async ({ page }) => {
    test.slow();
    const url = '/rrb-ntpc/previous-year-question-papers/graduate-2026-03-16-shift-1-en/';
    await page.goto(url);
    await page.locator('[data-launch-cbt]').first().click();

    // Jump to Q6 via palette (index 5)
    await page.locator('#cbt-palette button').nth(5).click();
    await expect(page.locator('#cbt-q-num')).toContainText('Q6 /');
    await page.locator('#cbt-options button[role="radio"]').nth(1).click();
    await expect(page.locator('#cbt-options button[role="radio"]').nth(1)).toHaveAttribute(
      'aria-checked',
      'true',
    );
    await page.locator('#cbt-save-next').click();

    // Reload browser; saved runner stage auto-restores cleanly with Q6 selection preserved
    await page.reload();
    await expect(page.locator('#cbt-overlay')).toBeVisible();
    await page.locator('#cbt-palette button').nth(5).click();
    await expect(page.locator('#cbt-q-num')).toContainText('Q6 /');
    await expect(page.locator('#cbt-options button[role="radio"]').nth(1)).toHaveAttribute(
      'aria-checked',
      'true',
    );
  });

  test('EXAM-001 (2 concurrent tabs): Q6 answer & Q97 navigation survive when a second tab is active', async ({
    page,
    context,
  }) => {
    test.slow();
    const url = '/rrb-ntpc/previous-year-question-papers/graduate-2026-03-16-shift-1-en/';
    // Tab 2 starts open on the blueprint before Tab 1 launches the test
    const page2 = await context.newPage();
    await page2.goto(url);
    await expect(page2.locator('[data-launch-cbt]').first()).toBeEnabled();

    // Tab 1 launches and answers Q6 (Option B)
    await page.goto(url);
    await page.locator('[data-launch-cbt]').first().click();
    await page.locator('#cbt-palette button').nth(5).click();
    await expect(page.locator('#cbt-q-num')).toContainText('Q6 /');
    await page.locator('#cbt-options button[role="radio"]').nth(1).click();
    await page.locator('#cbt-save-next').click();

    // Tab 2 receives live storage update and automatically restores/opens active runner with Tab 1's attempt
    await expect(page2.locator('#cbt-overlay')).toBeVisible();
    await expect(page2.locator('#leg-ans')).toHaveText('1');

    // Tab 3 opened later also adopts active attempt without wiping it
    const page3 = await context.newPage();
    await page3.goto(url);
    await expect(page3.locator('#cbt-overlay')).toBeVisible();
    await expect(page3.locator('#leg-ans')).toHaveText('1');

    // Tab 1 navigates Q93 -> Q92 -> Q97 while Tab 2 & Tab 3 are actively running/ticking
    await page.locator('#cbt-palette button').nth(92).click();
    await page.locator('#cbt-palette button').nth(91).click();
    await page.locator('#cbt-palette button').nth(96).click();
    await expect(page.locator('#cbt-q-num')).toContainText('Q97 /');

    await page2.waitForTimeout(1500);
    await page.reload();
    await expect(page.locator('#cbt-overlay')).toBeVisible();
    await expect(page.locator('#cbt-q-num')).toContainText('Q97 /');
    await expect(page.locator('#leg-ans')).toHaveText('1');

    await page.locator('#cbt-palette button').nth(5).click();
    await expect(page.locator('#cbt-options button[role="radio"]').nth(1)).toHaveAttribute(
      'aria-checked',
      'true',
    );
    await page2.close();
    await page3.close();
  });

  test('Scoring verification & no answer-key leak: /api/mocks/[slug]/paper & +1/-1/3 grading matrix', async ({
    request,
  }) => {
    test.slow();
    const slug = 'rrb-ntpc-graduate-2026-03-16-shift-1-en';
    const paperRes = await request.get(`/api/mocks/${slug}/paper/`);
    expect(paperRes.status()).toBe(200);
    const paperText = await paperRes.text();
    expect(paperText).not.toContain('correctIndex');
    expect(paperText).not.toContain('correct_index');
    expect(paperText).not.toContain('explanation');

    const paperJson = JSON.parse(paperText) as {
      ok: true;
      data: { questions: Array<{ id: string; externalId: string }> };
    };
    const datasetPath = join(
      process.cwd(),
      'data/RRB-NTPC-Graduate-CBT1-CEN-06-2025-Enriched-Clean/papers/English/rrb-ntpc-graduate-2026-03-16-shift-1-en.json',
    );
    const dataset = JSON.parse(readFileSync(datasetPath, 'utf8')) as {
      questions: Array<{ external_id: string; correct_index: 0 | 1 | 2 | 3 }>;
    };
    const answerByExtId = new Map(dataset.questions.map((q) => [q.external_id, q.correct_index]));

    const buildCase = (right: number, wrong: number) => {
      const responses: Record<string, { sel: 0 | 1 | 2 | 3; t: number; m: boolean }> = {};
      paperJson.data.questions.forEach((q, idx) => {
        const correct = answerByExtId.get(q.externalId);
        if (correct === undefined) throw new Error(`Missing dataset question ${q.externalId}`);
        if (idx < right) {
          responses[q.id] = { sel: correct, t: 5, m: false };
        } else if (idx < right + wrong) {
          const wrongOpt = ((correct + 1) % 4) as 0 | 1 | 2 | 3;
          responses[q.id] = { sel: wrongOpt, t: 5, m: false };
        }
      });
      return responses;
    };

    const cases = [
      { right: 10, wrong: 6, expected: 8 },
      { right: 1, wrong: 0, expected: 1 },
      { right: 0, wrong: 3, expected: -1 },
      { right: 0, wrong: 0, expected: 0 },
    ];

    for (const c of cases) {
      const res = await request.post('/api/attempts/grade/', {
        data: {
          testSlug: slug,
          lang: 'en',
          partD: null,
          responses: buildCase(c.right, c.wrong),
          timeTakenSec: 120,
          clientAttemptUid: randomUUID(),
        },
      });
      expect(res.status()).toBe(200);
      const body = (await res.json()) as { ok: true; data: { score: number } };
      expect(body.data.score).toBe(c.expected);
    }
  });

  test('UX-01, CONTENT-02, UI-01, A11Y-002: NTPC hub groups 81 shifts, hides 0 tabs, filters March 16 cleanly', async ({
    page,
  }) => {
    await page.goto('/rrb-ntpc/');
    // Global nav has all 5 top-level routes cleanly, plus NTPC sub-nav
    const mainNav = page.locator('nav[aria-label="Main navigation"]');
    await expect(mainNav).toContainText('Home');
    await expect(mainNav).toContainText('Mock Tests');
    await expect(mainNav).toContainText('PYQs');
    await expect(mainNav).toContainText('Daily Quiz');
    await expect(mainNav).toContainText('Typing Test');
    await expect(page.locator('nav[aria-label="RRB NTPC Hub Navigation"]')).toBeAttached();

    // Zero mock tabs are hidden; Graduate 2026 cards appear at top with EN + HI buttons and 12-card pagination
    await expect(page.locator('#mock-explorer [data-filter="cbt1"]')).toHaveCount(0);
    await expect(page.locator('#mock-explorer [data-filter="cbt2"]')).toHaveCount(0);
    await expect(page.locator('#tests-grid article')).toHaveCount(12);
    await expect(page.locator('#show-more-shifts')).toBeVisible();
    await expect(page.locator('#tests-grid article').first()).toContainText('Graduate 2026');
    await expect(page.locator('#tests-grid article').first()).toContainText('English →');
    await expect(page.locator('#tests-grid article').first()).toContainText('हिंदी →');

    // Filter to 2026-03-16 in 1 step and confirm Shift 1 appears
    await page.locator('#pyq-date-filter').selectOption('2026-03-16');
    await expect(page.locator('#tests-grid article').first()).toContainText('16 Mar 2026');
    await expect(page.locator('#tests-grid article').first()).toContainText('Shift 1');
  });

  test('FUNC-002, SEO-02, UI-04, BRAND-01, SEC-01: empty hubs noindex & omitted from sitemap, contact form & 404 clean', async ({
    page,
    request,
  }) => {
    // Empty hub header CTA no longer claims "Start Free CBT" while pointing to NTPC, and has noindex
    await page.goto('/ibps-po/');
    await expect(page.locator('#nav-start-cbt')).toContainText('Live RRB NTPC');
    await expect(page.locator('nav[aria-label="Main navigation"]')).toHaveCount(1);
    const robotsMeta = page.locator('meta[name="robots"]');
    await expect(robotsMeta).toHaveAttribute('content', /noindex/);

    // Sitemap omits empty hubs like /ssc-gd/ and /ibps-po/, while keeping /rrb-ntpc/
    const sitemapRes = await request.get('/sitemap.xml');
    expect(sitemapRes.status()).toBe(200);
    const sitemapXml = await sitemapRes.text();
    expect(sitemapXml).toContain('/rrb-ntpc/');
    expect(sitemapXml).not.toContain('/ssc-gd/');
    expect(sitemapXml).not.toContain('/ibps-po/');

    // 404 has single Mock Tests nav link (no duplicate CTA)
    const missingRes = await page.goto('/non-existent-exam-url-404-check/');
    expect(missingRes?.status()).toBe(404);
    await expect(page.locator('header a', { hasText: /^Mock Tests$/ })).toHaveCount(1);

    // Contact report form pre-fills query params and provides email support
    await page.goto('/contact/?exam=rrb-ntpc&paper=sample-paper&q=6&lang=hi');
    await expect(page.locator('#question-report-form')).toBeVisible();
    await expect(page.locator('a[href="mailto:support@openmocktest.com"]')).toBeVisible();

    // Privacy policy renders complete disclosure sections
    await page.goto('/privacy-policy/');
    await expect(page.locator('main')).toContainText('Last updated:');
    await expect(page.locator('main')).toContainText('Cloudflare Workers');
    await expect(page.locator('main')).toContainText('Supabase');

    // PYQ global list displays unique shifts/drills (81 Shifts • 473 Drills)
    await page.goto('/previous-year-question-papers/');
    await expect(page.locator('main')).toContainText('81 Shifts • 473 Drills');
    await expect(page.locator('main')).not.toContainText('162 Shifts');

    // Chapter chooser landing is indexable (no noindex meta), while direct drill CBT route remains noindex
    await page.goto('/rrb-ntpc/previous-year-question-papers/chapter/vedic-society/');
    await expect(page.locator('meta[name="robots"][content*="noindex"]')).toHaveCount(0);
    await page.goto('/rrb-ntpc/previous-year-question-papers/chapter/chapter-vedic-society-en/');
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
  });

  test('A11Y-001 & FUNC-003: keyboard arrow tab nav on Home & Daily Quiz retains Hindi after Reset', async ({
    page,
  }) => {
    await page.goto('/');
    const firstTab = page.locator('[aria-label="Sample CBT Questions"] [role="tab"]').first();
    const secondTab = page.locator('[aria-label="Sample CBT Questions"] [role="tab"]').nth(1);
    await firstTab.focus();
    await firstTab.press('ArrowRight');
    await expect(secondTab).toHaveAttribute('aria-selected', 'true');
    await expect(secondTab).toBeFocused();

    // Daily quiz Hindi selection persists across Reset
    await page.goto('/daily-quiz/');
    const langBtn = page.locator('#daily-quiz button', { hasText: /EN \/ हिंदी/ });
    await expect(langBtn).toBeVisible();
    await langBtn.click();
    await expect(page.locator('#dailyResetBtn')).toContainText('क्विज़ रीसेट करें');
    await page.locator('#dailyResetBtn').click();
    await expect(page.locator('#dailyResetBtn')).toContainText('क्विज़ रीसेट करें');
  });

  test('Round 2 mobile touch targets, NTPC PYQ explorer filters/pagination, chapter chooser & lang unmount reset', async ({
    page,
  }) => {
    test.slow();

    // 1. Mobile 360x800: NTPC Hub mobile drawer (11 links, 0 horizontal overflow)
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto('/rrb-ntpc/');
    await page.locator('#mobile-menu-btn').click();
    await expect(page.locator('#mobile-menu')).toBeVisible();
    await expect(page.locator('#mobile-menu a')).toHaveCount(11);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);

    // 2. Mobile 360x800: NTPC PYQ Explorer (/rrb-ntpc/previous-year-question-papers/)
    await page.goto('/rrb-ntpc/previous-year-question-papers/');
    await expect(page.locator('[data-level-filter="all"]')).toContainText('All Shifts (81)');
    await expect(page.locator('#tests-grid article')).toHaveCount(12);
    await expect(page.locator('#tests-grid article').first()).toContainText('Graduate 2026');

    // Language filter buttons meet 44px touch target floor on mobile
    for (const langKey of ['all', 'en', 'hi']) {
      const box = await page.locator(`[data-lang-filter="${langKey}"]`).boundingBox();
      expect(box?.height ?? 0, `lang filter ${langKey} height`).toBeGreaterThanOrEqual(44);
    }

    // Level, Language, Date filters + 12-item pagination + Reset Filters CTA + chapter drills
    await page.locator('#show-more-shifts').click();
    await expect(page.locator('#tests-grid article')).toHaveCount(24);
    await page.locator('[data-level-filter="undergraduate"]').click();
    await expect(page.locator('#tests-grid article').first()).toContainText('Undergraduate 2025');
    await page.locator('[data-lang-filter="hi"]').click();
    await expect(page.locator('#tests-grid article').first()).toContainText('हिंदी →');
    await expect(page.locator('#tests-grid article').first()).not.toContainText('English →');
    await page.locator('[data-level-filter="all"]').click();
    await page.locator('[data-lang-filter="all"]').click();
    await page.locator('#pyq-date-filter').selectOption('2026-03-16');
    await expect(page.locator('#tests-grid article').first()).toContainText('16 Mar 2026');

    await page.locator('#test-search').fill('nonexistent-shift-query-xyz');
    const resetBtn = page.getByRole('button', { name: 'Reset Filters' });
    await expect(resetBtn).toBeVisible();
    expect((await resetBtn.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);
    await resetBtn.click();
    await expect(page.locator('#tests-grid article')).toHaveCount(12);
    await expect(
      page.locator('#chapter-drills a[href="/rrb-ntpc/previous-year-question-papers/chapter/profit-and-loss/"]'),
    ).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);

    // 3. Chapter chooser & percentage alias remain indexable (no noindex)
    await page.goto('/rrb-ntpc/previous-year-question-papers/chapter/profit-and-loss/');
    await expect(page.locator('meta[name="robots"][content*="noindex"]')).toHaveCount(0);
    await page.goto('/rrb-ntpc/previous-year-question-papers/chapter/percentage/');
    await expect(page).toHaveURL(/\/chapter\/percentages\/$/);
    await expect(page.locator('meta[name="robots"][content*="noindex"]')).toHaveCount(0);

    // 4. Contact page prefill from query params & 44px touch targets at 360x800
    await page.goto('/contact/?exam=rrb-ntpc&paper=rrb-ntpc-graduate-2026-03-16-shift-1-hi&q=7&lang=hi');
    await expect(page.locator('#question-report-form select').nth(0)).toHaveValue('rrb-ntpc');
    await expect(page.locator('#question-report-form input').nth(0)).toHaveValue(
      'rrb-ntpc-graduate-2026-03-16-shift-1-hi',
    );
    await expect(page.locator('#question-report-form input').nth(1)).toHaveValue('7');
    await expect(page.locator('#question-report-form select').nth(1)).toHaveValue('hi');
    const directMailtoBox = await page.getByRole('link', { name: 'Open mailto link directly' }).boundingBox();
    expect(directMailtoBox?.height ?? 0).toBeGreaterThanOrEqual(44);
    const supportEmailBox = await page.locator('a[href="mailto:support@openmocktest.com"]').boundingBox();
    expect(supportEmailBox?.height ?? 0).toBeGreaterThanOrEqual(44);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);

    // 5. CBT Hindi html[lang="hi"] sync + unmount reset on SPA navigation to Home
    await page.goto('/rrb-ntpc/previous-year-question-papers/graduate-2026-03-16-shift-1-hi/');
    await expect(page.locator('html')).toHaveAttribute('lang', 'hi');
    await page.locator('header a[href="/"]').first().click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');

    // 6. Home interactive regression at 390x844: 16 hubs, Ctrl+K modal, Hero role="tab", DailyQuiz Reset, zero overflow
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
    const featuredCount = await page.locator('#featuredExamsGrid a').count();
    const moreCount = await page.locator('#moreExamsGrid a').count();
    expect(featuredCount + moreCount).toBe(16);

    const heroTab0 = page.locator('[aria-label="Sample CBT Questions"] [role="tab"]').first();
    const heroTab1 = page.locator('[aria-label="Sample CBT Questions"] [role="tab"]').nth(1);
    await heroTab0.focus();
    await heroTab0.press('ArrowRight');
    await expect(heroTab1).toHaveAttribute('aria-selected', 'true');

    await page.keyboard.press('Control+k');
    await expect(page.locator('#cmdPaletteModal')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#cmdPaletteModal')).toBeHidden();

    await expect(page.locator('#dailyResetBtn')).toBeVisible();
    await page.locator('#dailyQOptions button').first().click();
    await expect(page.locator('#dailyQFeedback')).toBeVisible();
    await page.locator('#dailyResetBtn').click();
    await expect(page.locator('#dailyQCounter')).toContainText('1 of 3');
  });
});
