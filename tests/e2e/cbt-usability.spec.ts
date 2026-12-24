import { expect, test } from '@playwright/test';
import { buildAttemptPaperPayload } from '../support/attempt-fixture';

test('narrow CBT keeps answers across language switches and confirms exit', async ({ page }) => {
  const paper = buildAttemptPaperPayload();
  const first = paper.questions[0];
  if (!first) throw new Error('Expected a fixture question');
  first.topic = { nameEn: 'Hidden exam topic', nameHi: 'परीक्षा में छिपा विषय' };
  await page.setViewportSize({ width: 320, height: 720 });
  await page.route('**/api/mocks/**/paper/', (route) => route.fulfill({ json: { ok: true, data: route.request().method() === 'POST' ? { paper: paper, clientAttemptUid: route.request().postDataJSON().resumeUid ?? crypto.randomUUID() } : paper } }));
  await page.goto('/ssc-gd/mock-test/cbt-1-mock-test-01/');
  await page.locator('[data-launch-cbt]').first().click();
  await expect(page.locator('#cbt-q-text')).toBeFocused();
  await expect(page.locator('#cbt-q-chap')).toBeHidden();
  const routeTestSlug = 'ssc-gd-cbt-1-mock-test-01';
  const readStartedAt = () => page.evaluate((slug) => {
    const saved = localStorage.getItem(`omt:attempt:${slug}`);
    return saved ? JSON.parse(saved).state.startedAt : null;
  }, routeTestSlug);
  const startedAt = await readStartedAt();
  expect(typeof startedAt).toBe('number');

  const radios = page.getByRole('radio');
  await page.keyboard.press('Tab');
  await expect(radios.first()).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(radios.nth(1)).toHaveAttribute('aria-checked', 'true');
  await page.locator('#cbt-lang-btn').click();
  await expect(page.locator('#cbt-open-submit')).toHaveText('जमा करें');
  await expect(radios.nth(1)).toHaveAttribute('aria-checked', 'true');
  await expect(page.locator('#cbt-q-num')).toHaveText('Q1 / ' + paper.questions.length);
  expect(await readStartedAt()).toBe(startedAt);

  await expect(page.locator('#cbt-palette')).toBeHidden();
  await page.getByRole('button', { name: 'प्रश्न सूची', exact: true }).click();
  await expect(page.locator('#cbt-palette')).toBeVisible();
  await page.locator('#cbt-palette button').nth(1).click();
  await expect(page.locator('#cbt-q-text')).toBeFocused();
  await expect(page.locator('#cbt-q-num')).toHaveText('Q2 / ' + paper.questions.length);

  await page.locator('#cbt-exit-btn').click();
  await expect(page.locator('#exit-confirm-modal')).toBeVisible();
  await expect(page.locator('#cancel-exit-btn')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.locator('#cbt-overlay')).toBeVisible();
  await expect(page.locator('#cbt-exit-btn')).toBeFocused();

  await page.locator('#cbt-exit-btn').click();
  await page.locator('#confirm-exit-btn').click();
  await expect(page.locator('#cbt-overlay')).toBeHidden();
  await page.locator('[data-launch-cbt]').first().click();
  await expect(page.locator('#cbt-q-num')).toHaveText('Q2 / ' + paper.questions.length);
  expect(await readStartedAt()).toBe(startedAt);
  await page.locator('#cbt-prev').click();
  await expect(radios.nth(1)).toHaveAttribute('aria-checked', 'true');

  for (const [width, height] of [[320, 720], [360, 780], [375, 812], [390, 844], [414, 896], [768, 1024], [844, 390], [1440, 900]] as const) {
    await page.setViewportSize({ width, height });
    await expect(page.locator('#cbt-overlay')).toBeVisible();
    const overflow = await page.locator('#cbt-overlay').evaluate((element) =>
      element.scrollWidth > element.clientWidth ||
      (element.querySelector('#cbt-header-controls')?.scrollWidth ?? 0) >
        (element.querySelector('#cbt-header-controls')?.clientWidth ?? 0),
    );
    expect(overflow, `overflow at ${width}×${height}`).toBe(false);
  }

  await page.setViewportSize({ width: 320, height: 720 });
  const otherSection = paper.questions.find((question) => question.sectionCode !== first.sectionCode);
  if (!otherSection) throw new Error('Expected a fixture question in another section');
  await page.getByRole('combobox', { name: 'अनुभाग' }).selectOption(otherSection.sectionCode);
  const sectionStart = paper.questions.indexOf(otherSection) + 1;
  await expect(page.locator('#cbt-q-num')).toHaveText(`Q${sectionStart} / ${paper.questions.length}`);
});

test('a shift paper shows a localized question chapter in the metadata row', async ({ page }) => {
  const paper = buildAttemptPaperPayload();
  paper.test.kind = 'pyq_shift';
  paper.test.slug = 'rrb-ntpc-graduate-2026-03-27-shift-3-en';
  paper.test.setSlug = 'graduate-2026-03-27-shift-3-en';
  const first = paper.questions[0];
  if (!first) throw new Error('Expected a fixture question');
  first.topic = { nameEn: 'Ratio And Proportion', nameHi: 'अनुपात एवं समानुपात' };
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route('**/api/mocks/**/paper/', (route) => route.fulfill({ json: { ok: true, data: route.request().method() === 'POST' ? { paper: paper, clientAttemptUid: route.request().postDataJSON().resumeUid ?? crypto.randomUUID() } : paper } }));
  await page.goto('/rrb-ntpc-graduate/pyq/cbt-1-27-march-2026-shift-3/attempt/?lang=en');
  await page.locator('[data-launch-cbt]').first().click();
  const chip = page.locator('#cbt-q-chap');
  await expect(chip).toHaveText('Chapter: Ratio And Proportion');
  await page.locator('#cbt-lang-btn').click();
  await expect(chip).toHaveText('अध्याय: अनुपात एवं समानुपात');
  await expect(page.getByRole('combobox', { name: 'अनुभाग' })).toBeVisible();
  await page.locator('#cbt-save-next').click();
  await expect(chip).toBeHidden();
});

test('mobile 390x844 pins Previous and Save & Next inside viewport and opens palette as overlay', async ({ page }) => {
  const paper = buildAttemptPaperPayload('en');
  paper.test.kind = 'pyq_shift';
  paper.test.slug = 'rrb-ntpc-graduate-2026-03-27-shift-3-en';
  paper.test.setSlug = 'graduate-2026-03-27-shift-3-en';
  paper.test.titleEn = 'RRB NTPC Graduate CBT-1 | 27 Mar 2026 | Shift 1 | English';
  const first = paper.questions[0];
  if (!first) throw new Error('Expected a fixture question');
  first.topic = { nameEn: 'Letter Analogy', nameHi: 'अक्षर सादृश्यता' };
  first.textEn =
    '<p>Which of the following letter-clusters should replace #<br />and % so that the pattern and relationship followed<br />between the letter-cluster pair on the left side of :: is<br />the same as that on the right side of :: ?<br /># : NSO :: SXT : %</p>';
  first.optionsEn = [
    '<p># = PUQ , % = QVR</p>',
    '<p># = PUR , % = QVS</p>',
    '<p># = PUQ , % = QWS</p>',
    '<p># = PUQ , % = QVS</p>',
  ];

  await page.setViewportSize({ width: 390, height: 844 });
  await page.route('**/api/mocks/**/paper/', (route) =>
    route.fulfill({
      json: {
        ok: true,
        data:
          route.request().method() === 'POST'
            ? {
                paper,
                clientAttemptUid:
                  route.request().postDataJSON().resumeUid ?? crypto.randomUUID(),
              }
            : paper,
      },
    }),
  );

  await page.goto('/ssc-gd/mock-test/cbt-1-mock-test-01/');
  await page.locator('[data-launch-cbt]:visible').first().click();
  await expect(page.locator('#cbt-q-text')).toBeVisible();

  // Single <br /> inside <p> is reflowed while keeping the break before the analogy line
  const renderedHtml = await page.locator('#cbt-q-text .question-prose').innerHTML();
  expect(renderedHtml).toContain('replace # and % so that');
  expect(renderedHtml).toContain('right side of :: ?<br># : NSO :: SXT : %');

  // Previous and Save & Next fit inside 390x844 without scrolling
  const prevBox = await page.locator('#cbt-prev').boundingBox();
  const saveNextBox = await page.locator('#cbt-save-next').boundingBox();
  expect(prevBox).not.toBeNull();
  expect(saveNextBox).not.toBeNull();
  expect(prevBox!.y).toBeGreaterThanOrEqual(0);
  expect(prevBox!.y + prevBox!.height).toBeLessThanOrEqual(844);
  expect(saveNextBox!.y).toBeGreaterThanOrEqual(0);
  expect(saveNextBox!.y + saveNextBox!.height).toBeLessThanOrEqual(844);

  // Mobile palette is hidden initially, opens as an overlay sheet, and closes on question click
  await expect(page.locator('#cbt-palette')).toBeHidden();
  await page.getByRole('button', { name: 'Question Palette', exact: true }).click();
  await expect(page.locator('#cbt-palette')).toBeVisible();

  const asidePosition = await page
    .locator('#cbt-runner-view > aside')
    .evaluate((el) => getComputedStyle(el).position);
  expect(asidePosition).toBe('absolute');

  await page.locator('#cbt-palette button').nth(1).click();
  await expect(page.locator('#cbt-palette')).toBeHidden();
  await expect(page.locator('#cbt-q-num')).toHaveText(`Q2 / ${paper.questions.length}`);
});

test('blueprint shows pending state on delayed POST, inline alert on failure, preserves selection, and recovers on retry', async ({ page }) => {
  const paper = buildAttemptPaperPayload();
  const baseQ = paper.questions[0];
  if (!baseQ) throw new Error('Expected a fixture question');
  paper.questions.push(
    { ...baseQ, id: '00000000-0000-4000-8000-000000009001', externalId: 'partd-hi', partDVariant: 'hindi' },
    { ...baseQ, id: '00000000-0000-4000-8000-000000009002', externalId: 'partd-en', partDVariant: 'english' },
  );

  let postAttempt = 0;
  const postGate: { release: (() => void) | null } = { release: null };

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.route('**/api/mocks/**/paper/', async (route) => {
    if (route.request().method() === 'GET') {
      await route.fulfill({ json: { ok: true, data: paper } });
      return;
    }

    postAttempt += 1;
    const currentAttempt = postAttempt;
    await new Promise<void>((resolve) => {
      postGate.release = resolve;
    });

    if (currentAttempt <= 2) {
      await route.fulfill({
        status: 503,
        json: {
          ok: false,
          error: {
            code: 'SERVICE_UNAVAILABLE',
            message: 'Connection timed out while starting your attempt. Your exam setup is still ready.',
          },
        },
      });
      return;
    }

    await route.fulfill({
      json: {
        ok: true,
        data: {
          paper,
          clientAttemptUid: route.request().postDataJSON().resumeUid ?? crypto.randomUUID(),
        },
      },
    });
  });

  await page.goto('/ssc-gd/mock-test/cbt-1-mock-test-01/');
  const partDEnglish = page.getByRole('group', { name: 'Part D language choice' }).getByRole('button', { name: 'English' });
  await partDEnglish.click();
  await expect(partDEnglish).toHaveAttribute('aria-pressed', 'true');

  const visibleStartButtons = page.locator('[data-launch-cbt]:visible');
  await visibleStartButtons.first().click();

  // Pending state while POST is in flight
  await expect.poll(() => postAttempt).toBe(1);
  const startCount = await visibleStartButtons.count();
  expect(startCount).toBeGreaterThanOrEqual(2);
  for (let i = 0; i < startCount; i += 1) {
    await expect(visibleStartButtons.nth(i)).toBeDisabled();
    await expect(visibleStartButtons.nth(i)).toHaveAttribute('aria-busy', 'true');
    await expect(visibleStartButtons.nth(i)).toContainText('Starting CBT…');
  }

  // Fail first POST -> blueprint stays mounted with inline alert and preserved Part D selection
  postGate.release?.();
  const alert = page.locator('[data-launch-error-alert]');
  await expect(alert).toBeVisible();
  await expect(alert).toHaveAttribute('role', 'alert');
  await expect(alert).toContainText('Could not start CBT');
  await expect(alert).toContainText('Connection timed out while starting your attempt.');
  await expect(page.getByRole('heading', { name: 'Mock Test Unavailable' })).toHaveCount(0);
  await expect(partDEnglish).toHaveAttribute('aria-pressed', 'true');
  await expect(visibleStartButtons.first()).toBeEnabled();

  // Dismiss hides the inline alert
  await alert.getByRole('button', { name: 'Dismiss' }).click();
  await expect(alert).toHaveCount(0);

  // Trigger a second failure, then retry inline to recover
  await visibleStartButtons.first().click();
  await expect.poll(() => postAttempt).toBe(2);
  postGate.release?.();
  await expect(alert).toBeVisible();

  await alert.getByRole('button', { name: 'Retry' }).click();
  await expect.poll(() => postAttempt).toBe(3);
  await expect(alert).toHaveCount(0);
  await expect(visibleStartButtons.first()).toBeDisabled();
  await expect(visibleStartButtons.first()).toContainText('Starting CBT…');

  postGate.release?.();
  await expect(page.locator('#cbt-overlay')).toBeVisible();
});

test('?start=1 auto-launch shows pending blueprint feedback while POST is in flight', async ({ page }) => {
  const paper = buildAttemptPaperPayload('en');
  paper.test.kind = 'pyq_shift';
  paper.test.slug = 'rrb-ntpc-graduate-2026-03-27-shift-3-en';
  paper.test.setSlug = 'graduate-2026-03-27-shift-3-en';

  let postStarted = false;
  const postGate: { release: (() => void) | null } = { release: null };

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.route('**/api/mocks/**/paper/', async (route) => {
    if (route.request().method() === 'GET') {
      await route.fulfill({ json: { ok: true, data: paper } });
      return;
    }

    postStarted = true;
    await new Promise<void>((resolve) => {
      postGate.release = resolve;
    });
    await route.fulfill({
      json: {
        ok: true,
        data: {
          paper,
          clientAttemptUid: route.request().postDataJSON().resumeUid ?? crypto.randomUUID(),
        },
      },
    });
  });

  await page.goto('/ssc-gd/mock-test/cbt-1-mock-test-01/?start=1');
  await expect.poll(() => postStarted).toBe(true);

  const visibleStartButtons = page.locator('[data-launch-cbt]:visible');
  await expect(visibleStartButtons.first()).toBeDisabled();
  await expect(visibleStartButtons.first()).toHaveAttribute('aria-busy', 'true');
  await expect(visibleStartButtons.first()).toContainText('Starting CBT…');

  postGate.release?.();
  await expect(page.locator('#cbt-overlay')).toBeVisible();
});
