import { test, expect, type Page } from '@playwright/test';
import { seedPractice, passageId } from '../support/home-fixture';
import { API_ROUTES, ROUTES } from '../../src/config/routes';
import home from '../fixtures/home.json';

async function completeQuiz(page: Page) {
  for (const [index, question] of home.dailyQuestions.entries()) {
    await expect(page.locator('#dailyQCounter')).toHaveText('Question ' + (index + 1) + ' of 3');
    await page.locator('#dailyQOptions button').nth(question.correctIndex).click();
    await expect(page.locator('#dailyQFeedback')).toContainText(question.explanation);
    await page.locator('#dailyNextBtn').click();
  }
  await expect(page.locator('#dailyFinalScoreNum')).toHaveText('6');
  await expect(page.locator('#dailyWhatsappShare')).toHaveAttribute('href', /6%2F6.*daily-quiz/);
}
test('guest quiz, reset, bilingual display and typing timeout never require a session', async ({ page }) => {
  await seedPractice(page);
  const writes: string[] = [];
  page.on('request', (req) => {
    if ([API_ROUTES.dailyQuizRecord, API_ROUTES.typingScore].some((path) => req.url().endsWith(path)))
      writes.push(req.url());
  });
  await page.goto(ROUTES.dailyQuiz);
  await page.getByRole('button', { name: 'EN / हिंदी' }).click();
  await expect(page.locator('#dailyQText')).toContainText('दक्षिण');
  await expect(page.locator('#dailyQCounter')).toHaveText('प्रश्न 1 / 3');
  await page.getByRole('button', { name: /हिंदी/ }).click();
  await completeQuiz(page);
  await page.locator('#dailyResetBtn').click();
  await expect(page.locator('#dailyQCounter')).toHaveText('Question 1 of 3');
  await page.clock.install();
  await page.goto(ROUTES.typingTool);
  const input = page.locator('#typingInputArea');
  await input.fill('Consistent!');
  await page.clock.fastForward(31000);
  await expect(input).toBeDisabled();
  await expect(page.locator('#typingTimer')).toHaveText('0');
  await expect(page.locator('#typingWpm')).toHaveText('4');
  await expect(page.locator('#typingAccuracy')).toHaveText('91');
  await page.locator('#typingRestartBtn').click();
  await expect(input).toHaveValue('');
  await expect(page.locator('#typingTimer')).toHaveText('30');
  expect(writes).toEqual([]);
});
test('query search, command palette and unscheduled content', async ({ page }) => {
  await page.route('**' + API_ROUTES.dailyQuiz, (route) => route.fulfill({ status: 404 }));
  await page.route('**' + API_ROUTES.practice, (route) =>
    route.fulfill({ json: { ok: true, data: { counts: {}, passage: null } } }),
  );
  await page.goto('/?q=ntpc');
  await expect(page.locator('#hubSearchInput')).toHaveValue('ntpc');
  await expect(page.locator('#heroSearchInput')).toHaveValue('ntpc');
  await expect(page.locator('#daily-quiz')).toHaveCount(0);
  await expect(page.locator('#typing')).toContainText('No typing passage');
  await expect(page.locator('#featuredExamsGrid')).not.toContainText('45+');
  await page.keyboard.press('Control+k');
  const input = page.locator('#cmdPaletteInput');
  await input.fill('ssc');
  await input.press('ArrowDown');
  await expect(input).toHaveAttribute('aria-activedescendant', 'cmd-option-1');
  await input.press('Escape');
  await expect(input).toBeHidden();
  await page.keyboard.press('Control+k');
  await input.fill('typing speed test');
  await input.press('Enter');
  await expect(page).toHaveURL(/\/typing-tool\/$/);
  await page.goto(ROUTES.dailyQuiz);
  await expect(page.locator('#daily-quiz')).toContainText('No daily quiz');
});
test('signed-in practice sends raw selections and one typing attempt', async ({ page, context, baseURL }) => {
  test.skip(
    process.env.NEXT_PUBLIC_SUPABASE_URL !== 'http://127.0.0.1:3418' || baseURL !== 'http://127.0.0.1:3010',
    'Local Auth fixture required',
  );
  await seedPractice(page);
  const token = {
    user: { id: passageId },
    access_token: 'local',
    refresh_token: 'local',
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    token_type: 'bearer',
  };
  await context.addCookies([
    {
      url: 'http://127.0.0.1:3010',
      name: 'sb-127-auth-token',
      value: 'base64-' + Buffer.from(JSON.stringify(token)).toString('base64url'),
    },
  ]);
  const saved: unknown[] = [];
  for (const path of [API_ROUTES.dailyQuizRecord, API_ROUTES.typingScore])
    await page.route('**' + path, (route) => {
      saved.push(route.request().postDataJSON());
      return route.fulfill({ json: { ok: true, data: {} } });
    });
  await page.clock.install();
  await page.goto(ROUTES.dailyQuiz);
  await completeQuiz(page);
  await expect.poll(() => saved.length).toBe(1);
  expect(saved[0]).toEqual({ answers: expect.any(Object) });
  await page.goto('/');
  const input = page.locator('#typingInputArea');
  await input.fill('C');
  await page.clock.fastForward(20000);
  await input.fill(home.typingPassage);
  await expect(input).toBeDisabled();
  await expect(page.locator('#typingStatusMsg')).toContainText('Passage completed');
  await expect.poll(() => saved.length).toBe(2);
  expect(saved[1]).toEqual({ passageId, text: home.typingPassage, elapsedMs: expect.any(Number) });
  await page.clock.fastForward(31000);
  expect(saved).toHaveLength(2);
  await page.route('**' + API_ROUTES.typingScore, (route) => route.fulfill({ status: 503 }), { times: 1 });
  await page.locator('#typingRestartBtn').click();
  await input.fill('hello');
  await page.clock.fastForward(31000);
  await expect(page.locator('#typingStatusMsg')).toContainText('Your result could not be saved');
  await expect(input).toBeDisabled();
});

test('an incorrect answer is checked before advancing and a network failure is retryable', async ({
  page,
}) => {
  await seedPractice(page);
  await page.route('**' + API_ROUTES.dailyQuizCheck, (route) => route.fulfill({ status: 503 }), { times: 1 });
  await page.goto(ROUTES.dailyQuiz);
  const first = page.locator('#dailyQOptions button').first();
  await first.click();
  await expect(page.locator('#daily-quiz')).toContainText('Could not check');
  await expect(page.locator('#dailyNextBtn')).toBeHidden();
  await first.click();
  await expect(first).toHaveClass(/border-rose-400/);
  await expect(page.locator('#dailyQOptions button').nth(1)).toHaveClass(/border-emerald-400/);
  await expect(page.locator('#dailyQFeedback')).toContainText(home.dailyQuestions[0]?.explanation ?? '');
  await expect(first).toBeDisabled();
});

test('delayed dailyQuizCheck shows checking state while disabling options', async ({ page }) => {
  await seedPractice(page);
  let releaseCheck: () => void = () => {};
  const checkReleased = new Promise<void>((resolve) => {
    releaseCheck = resolve;
  });
  await page.route('**' + API_ROUTES.dailyQuizCheck, async (route) => {
    const { questionId, selected } = route.request().postDataJSON();
    await checkReleased;
    await route.fulfill({
      json: {
        ok: true,
        data: {
          questionId,
          selected,
          isCorrect: false,
          correctIndex: 1,
          explanationEn: home.dailyQuestions[0]?.explanation ?? null,
          explanationHi: null,
        },
      },
    });
  });

  await page.goto(ROUTES.dailyQuiz);
  const options = page.locator('#dailyQOptions button');
  const first = options.first();
  await first.click();

  await expect(page.locator('#dailyQOptions')).toHaveAttribute('aria-busy', 'true');
  await expect(first).toContainText('Checking…');
  await expect(first).toHaveClass(/border-blue-500/);
  for (let i = 0; i < 4; i++) {
    await expect(options.nth(i)).toBeDisabled();
  }

  releaseCheck();
  await expect(page.locator('#dailyQOptions')).toHaveAttribute('aria-busy', 'false');
  await expect(first).not.toContainText('Checking…');
  await expect(page.locator('#dailyQFeedback')).toBeVisible();
});

test('wrong answer with null explanations renders feedback with correct option letter', async ({ page }) => {
  await seedPractice(page);
  await page.route('**' + API_ROUTES.dailyQuizCheck, (route) => {
    const { questionId, selected } = route.request().postDataJSON();
    return route.fulfill({
      json: {
        ok: true,
        data: {
          questionId,
          selected,
          isCorrect: false,
          correctIndex: 1,
          explanationEn: null,
          explanationHi: null,
        },
      },
    });
  });

  await page.goto(ROUTES.dailyQuiz);
  await page.locator('#dailyQOptions button').first().click();

  const feedback = page.locator('#dailyQFeedback');
  await expect(feedback).toBeVisible();
  await expect(feedback).toHaveAttribute('role', 'status');
  await expect(feedback).toContainText('Incorrect.');
  await expect(feedback).toContainText('Correct answer: Option B.');
});

test('failed dailyQuiz fetch renders a 44px Retry button that refetches on click', async ({ page }) => {
  await seedPractice(page);
  let shouldFail = true;
  let attempts = 0;
  await page.route('**' + API_ROUTES.dailyQuiz, (route) => {
    attempts += 1;
    if (shouldFail) {
      return route.fulfill({ status: 500, json: { ok: false, error: { code: 'ERR', message: 'boom' } } });
    }
    return route.fallback();
  });

  await page.goto(ROUTES.dailyQuiz);
  const retryBtn = page.locator('#daily-quiz').getByRole('button', { name: 'Try again' });
  await expect(retryBtn).toBeVisible();
  const box = await retryBtn.boundingBox();
  expect(box).not.toBeNull();
  expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);

  const attemptsBeforeClick = attempts;
  shouldFail = false;
  await retryBtn.click();
  await expect(page.locator('#dailyQCounter')).toHaveText('Question 1 of 3');
  expect(attempts).toBeGreaterThan(attemptsBeforeClick);
});
