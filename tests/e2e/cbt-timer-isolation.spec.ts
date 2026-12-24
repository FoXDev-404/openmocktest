import { expect, test } from '@playwright/test';
import { API_ROUTES } from '../../src/config/routes';
import { buildAttemptPaperPayload } from '../support/attempt-fixture';

test('1-second timer updates countdown and stopwatch without mutating question/palette DOM or writing localStorage every second, and flushes on submit', async ({
  page,
}) => {
  const paper = buildAttemptPaperPayload('en');
  paper.test.slug = 'ssc-gd-cbt-1-mock-test-01';
  paper.test.examSlug = 'ssc-gd';
  const firstQuestion = paper.questions[0];
  if (!firstQuestion) throw new Error('Expected fixture question');

  const submitted: {
    responses: Record<string, { sel: number | null; t: number; m: boolean }> | null;
  } = { responses: null };

  await page.route(`**${API_ROUTES.mockPaper(paper.test.slug)}**`, async (route) => {
    const isPost = route.request().method() === 'POST';
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        ok: true,
        data: isPost
          ? {
              paper,
              clientAttemptUid:
                route.request().postDataJSON()?.resumeUid ?? crypto.randomUUID(),
            }
          : paper,
      }),
    });
  });

  await page.route(`**${API_ROUTES.attemptsGrade}**`, async (route) => {
    const body = route.request().postDataJSON() as {
      responses: Record<string, { sel: number | null; t: number; m: boolean }>;
      lang: 'en' | 'hi';
      timeTakenSec: number;
    };
    submitted.responses = body.responses;
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        ok: true,
        data: {
          testSlug: paper.test.slug,
          lang: body.lang,
          partD: null,
          score: 0,
          maxScore: paper.test.totalMarks,
          accuracy: 0,
          correctCount: 0,
          wrongCount: 0,
          unattemptedCount: paper.questions.length,
          timeTakenSec: body.timeTakenSec,
          cutoff: null,
          percentile: null,
          chapters: [],
          solutions: [],
          chapterLinks: null,
        },
      }),
    });
  });

  await page.goto('/ssc-gd/mock-test/cbt-1-mock-test-01/');
  await page.locator('[data-launch-cbt]:visible').first().click();
  await expect(page.locator('#cbt-overlay')).toBeVisible();
  await expect(page.locator('#cbt-q-stopwatch')).toHaveText('00s');

  const initialCountdown = await page.locator('#cbt-countdown').textContent();

  // Observe question body, options, and palette for any mutations, and count localStorage writes
  await page.evaluate(() => {
    const w = window as unknown as {
      __cbtMutations: number;
      __cbtStorageWrites: number;
      __cbtObserver: MutationObserver;
      __origSetItem: Storage['setItem'];
    };
    w.__cbtMutations = 0;
    w.__cbtStorageWrites = 0;
    const targets = ['#cbt-q-text', '#cbt-options', '#cbt-palette']
      .map((sel) => document.querySelector(sel))
      .filter((el): el is Element => el !== null);
    w.__cbtObserver = new MutationObserver((records) => {
      w.__cbtMutations += records.length;
    });
    for (const target of targets) {
      w.__cbtObserver.observe(target, {
        attributes: true,
        childList: true,
        subtree: true,
        characterData: true,
      });
    }
    w.__origSetItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function setItemSpy(key: string, value: string) {
      if (key.startsWith('omt:attempt:')) {
        w.__cbtStorageWrites += 1;
      }
      return w.__origSetItem.call(this, key, value);
    };
  });

  // Wait for 3 real 1-second timer ticks
  await expect
    .poll(
      async () => {
        const text = await page.locator('#cbt-q-stopwatch').textContent();
        return Number.parseInt((text ?? '0').replace(/\D/g, ''), 10);
      },
      { timeout: 6_000 },
    )
    .toBeGreaterThanOrEqual(3);

  const afterCountdown = await page.locator('#cbt-countdown').textContent();
  expect(afterCountdown).not.toBe(initialCountdown);

  const telemetry = await page.evaluate(() => {
    const w = window as unknown as {
      __cbtMutations: number;
      __cbtStorageWrites: number;
      __cbtObserver: MutationObserver;
      __origSetItem: Storage['setItem'];
    };
    w.__cbtObserver.disconnect();
    Storage.prototype.setItem = w.__origSetItem;
    return {
      mutations: w.__cbtMutations,
      storageWrites: w.__cbtStorageWrites,
    };
  });

  expect(telemetry.mutations).toBe(0);
  expect(telemetry.storageWrites).toBe(0);

  // Submit and verify buffered seconds were flushed into the submitted payload
  await page.locator('#cbt-open-submit').click();
  await page.locator('#confirm-submit-btn').click();
  await expect.poll(() => submitted.responses).not.toBeNull();
  expect(submitted.responses?.[firstQuestion.id]?.t).toBeGreaterThanOrEqual(3);
});
