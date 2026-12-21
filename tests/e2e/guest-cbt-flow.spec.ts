import { expect, test, type Page } from '@playwright/test';
import { API_ROUTES, ROUTES, mockTestPath } from '../../src/config/routes';
import { gradeAttempt } from '../../src/lib/grading';
import type {
  AttemptResponses,
  GradeResponse,
  Lang,
  OptionIndex,
  PartDChoice,
  SolutionQuestion,
} from '../../src/types/domain';
import attemptFixture from '../fixtures/attempt.json';
import { buildAttemptPaperPayload } from '../support/attempt-fixture';

type FixtureQuestion = {
  id: number;
  subject: string;
  chapter: string;
  subtopic: string;
  diff: string;
  qEn: string;
  qHi: string;
  optsEn: string[];
  optsHi: string[];
  ans: number;
  exp: string;
};

type GradeRequestBody = {
  testSlug: string;
  lang: Lang;
  partD: PartDChoice | null;
  responses: AttemptResponses;
  timeTakenSec: number;
  clientAttemptUid: string;
};

function chapterSlugFor(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

async function setupEmptyCatalogMocks(page: Page, routeTestSlug = 'ssc-gd-cbt-1-mock-test-01'): Promise<string> {
  const basePaper = buildAttemptPaperPayload();
  const paper = {
    ...basePaper,
    test: { ...basePaper.test, slug: routeTestSlug, examSlug: 'ssc-gd' },
  };
  const fixtureQuestions = attemptFixture.questions as FixtureQuestion[];

  await page.route(`**${API_ROUTES.mockPaper(paper.test.slug)}**`, async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ ok: true, data: route.request().method() === 'POST' ? { paper: paper, clientAttemptUid: route.request().postDataJSON().resumeUid ?? crypto.randomUUID() } : paper }),
    });
  });

  await page.route(`**${API_ROUTES.attemptsGrade}**`, async (route) => {
    const body = route.request().postDataJSON() as GradeRequestBody;
    const chapterMap = new Map<string, { id: string; slug: string; nameEn: string; nameHi: string }>();

    const gradingQuestions = paper.questions.map((publicQ, index) => {
      const src = fixtureQuestions[index];
      const chapterName = src?.chapter ?? 'General';
      const chapterSlug = chapterSlugFor(chapterName);
      if (!chapterMap.has(chapterSlug)) {
        chapterMap.set(chapterSlug, {
          id: chapterSlug,
          slug: chapterSlug,
          nameEn: chapterName,
          nameHi: chapterName,
        });
      }
      return {
        id: publicQ.id,
        correct_index: ((src?.ans ?? 0) as OptionIndex),
        chapterId: chapterSlug,
        section: publicQ.sectionCode,
        partDVariant: publicQ.partDVariant,
      };
    });

    const graded = gradeAttempt({
      questions: gradingQuestions,
      responses: body.responses,
      marks: { correct: paper.test.marksCorrect, wrong: paper.test.marksWrong },
      chapters: [...chapterMap.values()],
    });

    const solutions: SolutionQuestion[] = paper.questions.map((publicQ, index) => {
      const src = fixtureQuestions[index];
      const chapterName = src?.chapter ?? 'General';
      const chapterSlug = chapterSlugFor(chapterName);
      const entry = body.responses[publicQ.id];
      return {
        ...publicQ,
        selectedIndex: entry?.sel ?? null,
        timeSpentSec: entry?.t ?? 0,
        correctIndex: ((src?.ans ?? 0) as OptionIndex),
        explanationEn: src?.exp ?? null,
        explanationHi: src?.exp ?? null,
        chapterId: chapterSlug,
        chapterSlug,
        chapterNameEn: chapterName,
        chapterNameHi: chapterName,
        links: null,
      };
    });

    const gradeResponse: GradeResponse = {
      ...graded,
      testSlug: paper.test.slug,
      lang: body.lang,
      partD: null,
      timeTakenSec: body.timeTakenSec,
      cutoff: paper.test.cutoff,
      percentile: null,
      solutions,
      chapterLinks: null,
    };

    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ ok: true, data: gradeResponse }),
    });
  });

  return paper.test.slug;
}

async function assertNoLoginOrOtpGate(page: Page): Promise<void> {
  await expect(page).not.toHaveURL(/\/login/);
  await expect(page.locator('input[type="password"]')).toHaveCount(0);
  await expect(page.locator('input[autocomplete="one-time-code"]')).toHaveCount(0);
}

test('guest completes full CBT flow with localStorage resume and zero login/OTP prompts', async ({
  page,
}) => {
  test.setTimeout(90_000);
  const authSubmitRequests: string[] = [];
  page.on('request', (req) => {
    if (req.url().includes(API_ROUTES.attemptsSubmit)) {
      authSubmitRequests.push(req.url());
    }
  });

  await page.goto(ROUTES.rrbNtpcGraduate);
  await expect(page.locator('h1')).toContainText('RRB NTPC Graduate');
  await assertNoLoginOrOtpGate(page);

  const hubTestLinks = page.locator('section[aria-labelledby="hub-pyq-heading"] a.grad-launch-btn');

  let testSlug = '';
  if ((await hubTestLinks.count()) > 0) {
    const firstLink = hubTestLinks.first();
    await firstLink.click();
  } else {
    testSlug = await setupEmptyCatalogMocks(page);
    await page.goto(mockTestPath('ssc-gd', 'cbt-1-mock-test-01'));
  }

  await assertNoLoginOrOtpGate(page);

  const launchButton = page.locator('[data-launch-cbt]:visible').first();
  if (await launchButton.isVisible()) {
    await launchButton.click();
  }

  const overlay = page.locator('#cbt-overlay');
  await expect(overlay).toBeVisible();
  await expect(page.locator('#cbt-q-num')).toContainText(/^Q1 \/ \d+/);
  await assertNoLoginOrOtpGate(page);

  // Answer Q1 (option 0) and advance to Q2
  const options = page.locator('#cbt-options button[role="radio"]');
  await options.nth(0).click();
  await expect(options.nth(0)).toHaveAttribute('aria-checked', 'true');
  await expect(page.locator('#leg-ans')).toHaveText('1');
  await page.locator('#cbt-save-next').click();

  // Mark Q2 for review and advance
  await expect(page.locator('#cbt-q-num')).toContainText(/^Q2 \/ \d+/);
  await page.locator('#cbt-mark-next').click();
  await expect(page.locator('#cbt-q-num')).toContainText(/^Q3 \/ \d+/);
  await expect(page.locator('#leg-mark')).toHaveText('1');

  // Return to Q1 via palette, clear response, then re-answer with option 1
  const paletteButtons = page.locator('#cbt-palette button');
  await paletteButtons.nth(0).click();
  await expect(page.locator('#cbt-q-num')).toContainText(/^Q1 \/ \d+/);
  await expect(options.nth(0)).toHaveAttribute('aria-checked', 'true');

  await page.locator('#cbt-clear').click();
  await expect(options.nth(0)).toHaveAttribute('aria-checked', 'false');
  await expect(page.locator('#leg-ans')).toHaveText('0');
  // Q1 (cleared) + Q3 (visited on Mark & Next from Q2) are both visited & unanswered
  await expect(page.locator('#leg-notans')).toHaveText('2');

  await options.nth(1).click();
  await expect(options.nth(1)).toHaveAttribute('aria-checked', 'true');
  await expect(page.locator('#leg-ans')).toHaveText('1');
  await expect(page.locator('#leg-notans')).toHaveText('1');

  // Confirm state persisted in localStorage (`omt:attempt:<slug>`) before reload
  const persistedKey = await page.evaluate((preferredSlug) => {
    const keys = Object.keys(window.localStorage).filter((k) => k.startsWith('omt:attempt:'));
    if (preferredSlug && window.localStorage.getItem(`omt:attempt:${preferredSlug}`)) {
      return `omt:attempt:${preferredSlug}`;
    }
    return keys[0] ?? null;
  }, testSlug);
  expect(persistedKey).toBeTruthy();
  const persistedBeforeReload = await page.evaluate((storageKey) => {
    const raw = storageKey ? window.localStorage.getItem(storageKey) : null;
    return raw ? (JSON.parse(raw) as { state?: Record<string, unknown> }) : null;
  }, persistedKey);
  if (!testSlug && persistedKey) {
    testSlug = persistedKey.replace(/^omt:attempt:/, '');
  }
  expect(persistedBeforeReload?.state).toBeTruthy();
  expect(persistedBeforeReload?.state?.stage).toBe('runner');

  // Reload mid-test and verify CBT resumes cleanly from localStorage
  await page.reload();
  await assertNoLoginOrOtpGate(page);
  await expect(overlay).toBeVisible();
  await expect(page.locator('#cbt-q-num')).toContainText(/^Q1 \/ \d+/);
  await expect(options.nth(1)).toHaveAttribute('aria-checked', 'true');
  await expect(page.locator('#leg-ans')).toHaveText('1');
  await expect(page.locator('#leg-mark')).toHaveText('1');
  const hindi = await overlay.getAttribute('lang') === 'hi';
  await expect(paletteButtons.nth(1)).toHaveAttribute(
    'aria-label',
    hindi ? 'प्रश्न 2, समीक्षा के लिए चिह्नित' : 'Question 2, marked',
  );

  // Submit test as guest
  await page.locator('#cbt-open-submit').click();
  await expect(page.locator('#submit-confirm-modal')).toBeVisible();
  await expect(page.locator('#confirm-summary-text')).toContainText(hindi ? '1 प्रश्नों के उत्तर' : '1 out of');
  await page.locator('#confirm-submit-btn').click();

  await expect(page).toHaveURL(new RegExp(`/result/${testSlug}/$`), { timeout: 45_000 });
  await assertNoLoginOrOtpGate(page);
  expect(authSubmitRequests).toEqual([]);

  await expect(page.locator('#kpi-score-val')).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('#kpi-score-val')).toHaveText(/^-?\d+\.\d{2}$/);

  const chapterRows = page.locator('#chapterwise-tbody tr');
  expect(await chapterRows.count()).toBeGreaterThan(0);
  await expect(chapterRows.first()).toBeVisible();
});

test('CBT timer preserves elapsed time across reload and auto-submits cleanly on expiry', async ({
  page,
}) => {
  const testSlug = await setupEmptyCatalogMocks(page);
  const paperPath = mockTestPath('ssc-gd', 'cbt-1-mock-test-01');
  await page.goto(paperPath);
  await page.locator('[data-launch-cbt]:visible').first().click();
  await expect(page.locator('#cbt-countdown')).toBeVisible();
  await page.locator('#cbt-options button[role="radio"]').first().click();

  // Navigate away cleanly before patching localStorage so the running 1s tick doesn't overwrite it, then reload CBT
  await page.goto('/about/');
  await page.evaluate((slug) => {
    const raw = window.localStorage.getItem(`omt:attempt:${slug}`);
    if (!raw) throw new Error('Missing stored attempt');
    const parsed = JSON.parse(raw) as { state: { startedAt: number } };
    parsed.state.startedAt = Date.now() - 10 * 60 * 1000;
    window.localStorage.setItem(`omt:attempt:${slug}`, JSON.stringify(parsed));
  }, testSlug);

  await page.goto(paperPath);
  await expect(page.locator('#cbt-countdown')).toBeVisible();
  const countdownText = await page.locator('#cbt-countdown').innerText();
  const [mins] = countdownText.split(':').map(Number);
  expect(mins).toBeLessThanOrEqual(80);
  expect(mins).toBeGreaterThanOrEqual(79);

  // Simulate remaining ~2 seconds on the 90-min (5400s) mock and verify automatic submission on expiry
  await page.goto('/about/');
  await page.evaluate((slug) => {
    const raw = window.localStorage.getItem(`omt:attempt:${slug}`);
    if (!raw) throw new Error('Missing stored attempt');
    const parsed = JSON.parse(raw) as { state: { startedAt: number } };
    parsed.state.startedAt = Date.now() - (5400 - 2) * 1000;
    window.localStorage.setItem(`omt:attempt:${slug}`, JSON.stringify(parsed));
  }, testSlug);

  await page.goto(paperPath);
  await expect(page).toHaveURL(new RegExp(`/result/${testSlug}/$`), { timeout: 20_000 });
  await expect(page.locator('#kpi-score-val')).toBeVisible();
});
