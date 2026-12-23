import { createServer } from 'node:http';
import { test, expect } from '@playwright/test';
import { ROUTES, reportPath } from '../../src/config/routes';

const paths = [
  ROUTES.dashboard,
  ROUTES.dashboardProgress,
  ROUTES.weakChapters,
  ROUTES.bookmarks,
  ROUTES.dashboardProfile,
  ROUTES.settings,
];

test('guest dashboard redirects preserve destination', async ({ request, baseURL }) => {
  for (const path of [...paths, reportPath('10000000-0000-4000-8000-000000000123')]) {
    const response = await request.get(path, { maxRedirects: 0 });
    expect(response.status()).toBe(307);
    const location = new URL(response.headers().location ?? '', baseURL);
    expect(location.pathname).toBe(ROUTES.login);
    expect(location.searchParams.get('next')).toBe(path);
  }
});

test('dashboard with isolated Supabase responses', async ({ page, context, baseURL }) => {
  test.skip(
    process.env.NEXT_PUBLIC_SUPABASE_URL !== 'http://127.0.0.1:3418' || baseURL !== 'http://127.0.0.1:3010',
    'Requires the isolated local dashboard build',
  );
  const user = { id: '00000000-0000-4000-8000-000000000001', email: 'guest@example.test' };
  const profile = {
    display_name: 'Test Student',
    preferred_lang: 'en',
    state: null,
    category: null,
    target_exam_slug: null,
    part_d_choice: null,
    created_at: '2023-11-16T10:00:00Z',
    role: 'user',
  };
  const mockAttempts = [80, 67].map((score, i) => ({
    id: String(i),
    test_id: 'a',
    score,
    accuracy: score,
    correct: 64,
    wrong: 8,
    unattempted: 8,
    attempt_no: 2 - i,
    submitted_at: '2026-03-' + (17 - i) + 'T00:00:00Z',
    delta: i === 0 ? 13 : null,
    exam_slug: 'ssc-gd',
    mock_tests: {
      slug: 'sample',
      title_en: 'Practice test',
      title_hi: 'अभ्यास परीक्षा',
      total_marks: 100,
      exam_id: 'exam-1',
      kind: 'full',
    },
  }));
  const responses: Record<string, unknown> = {
    '/auth/v1/user': user,
    '/rest/v1/profiles': profile,
    '/rest/v1/rpc/dashboard_summary': {
      count: 2,
      accuracy: 74,
      avgAccuracyRecent10: 73.5,
      avgAccuracyAll: 73.5,
      bestAccuracyInt: 80,
      bestAccuracy: 80,
      questionsPractised: 20,
      thisWeek: 0,
      streak: 0,
      bestStreak: 2,
      improvement: 13,
      targetExamAttempted: 0,
      subjects: [
        {
          code: 'A',
          nameEn: 'General Awareness',
          nameHi: 'सामान्य जागरूकता',
          right: 16,
          attempted: 20,
          accuracy: 80,
        },
      ],
      trend: mockAttempts
        .slice()
        .reverse()
        .map((row) => ({
          id: row.id,
          accuracy: row.accuracy,
          titleEn: row.mock_tests.title_en,
          titleHi: row.mock_tests.title_hi,
          submittedAt: row.submitted_at,
        })),
    },
    '/rest/v1/rpc/dashboard_attempt_history': {
      items: mockAttempts,
      hasNext: false,
      hasPrev: false,
    },
    '/rest/v1/rpc/dashboard_time_analysis': {
      summary: {
        totalTimeSec: 6000,
        avgPerTestSec: 3000,
        avgPerQuestionSec: 32.5,
        totalQuestions: 4,
      },
      pace: [
        { key: 'under30', count: 2 },
        { key: 'thirtyToSixty', count: 2 },
        { key: 'sixtyToNinety', count: 0 },
        { key: 'overNinety', count: 0 },
      ],
      perAttempt: mockAttempts.map((row) => ({
        id: row.id,
        titleEn: row.mock_tests.title_en,
        titleHi: row.mock_tests.title_hi,
        submittedAt: row.submitted_at,
        timeTakenSec: 3000,
        questionCount: 2,
        avgSecPerQuestion: 32.5,
      })),
    },
    '/rest/v1/user_bookmarks': [],
    '/rest/v1/user_chapter_stats': [
      {
        chapter_id: 'a',
        attempted: 6,
        correct: 4,
        wrong: 3,
        unattempted: 1,
        chapters: { name_en: 'Algebra', name_hi: 'बीजगणित' },
      },
    ],
  };
  const server = createServer((req, res) => {
    const path = req.url?.split('?')[0] ?? '';
    if (req.method === 'HEAD' && path === '/rest/v1/test_attempts') {
      res.writeHead(200, { 'Content-Type': 'application/json', 'Content-Range': '0-1/2' });
      res.end();
      return;
    }
    res.writeHead(path in responses ? 200 : 404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(responses[path]));
  });
  await new Promise<void>((resolve) => server.listen(3418, '127.0.0.1', resolve));
  try {
    const token = {
      user,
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
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: 900 });
      for (const path of paths) {
        await page.goto(path);
        await expect(page.locator('main h1')).toBeVisible();
        await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', /noindex.*nofollow/);
        if (path === ROUTES.dashboard) {
          await expect(
            page.getByRole('heading', { name: 'Your performance', exact: true }),
          ).toBeVisible();
          await expect(page.locator('main')).toContainText('+13');
          await expect(page.locator('main a').filter({ hasText: 'Practice test' }).first()).toHaveAttribute(
            'href',
            reportPath('0'),
          );
        }
        if (path === ROUTES.dashboardProgress) {
          await expect(page.locator('main h1')).toHaveText('Progress & Analytics');
          await expect(page.locator('main nav[aria-label="Progress sections"] a')).toHaveCount(4);
        }
        if (path === ROUTES.weakChapters) {
          await expect(page).toHaveURL(/\/dashboard\/progress\/\?tab=subject-wise$/);
          await expect(page.locator('main')).toContainText('Algebra');
        }
        if (path === ROUTES.bookmarks) await expect(page.locator('main')).toContainText('No bookmarks yet.');
        if (path === ROUTES.dashboardProfile) {
          await expect(page.locator('main h1')).toHaveText('Profile & Settings');
          await expect(page.locator('main nav[aria-label="Profile sections"] a')).toHaveCount(4);
          await expect(
            page.locator('main nav[aria-label="Profile sections"] a[aria-current="page"]'),
          ).toHaveText('Profile');
          await expect(page.getByLabel('Full Name')).toHaveValue(profile.display_name);
          await expect(page.getByLabel('Email Address')).toHaveValue(user.email);
          await expect(page.getByLabel('Email Address')).toHaveAttribute('readonly', '');
          await expect(page.getByLabel('Preferred Language')).toHaveValue('en');
          await expect(page.locator('main')).toContainText('16 Nov 2023');
          await expect(page.locator('main')).toContainText('Tests Attempted');
        }
        if (path === ROUTES.settings) {
          await expect(page.locator('main h1')).toHaveText('Profile & Settings');
          await expect(
            page.locator('main nav[aria-label="Profile sections"] a[aria-current="page"]'),
          ).toHaveText('Exam Preferences');
          await expect(page.locator('main select')).toHaveCount(3);
          await expect(page.getByLabel('Target Exam')).toHaveValue('');
          await expect(page.getByLabel('State')).toHaveValue('');
        }
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
        await page.screenshot({
          path: 'design/diffs/' + path.slice(1, -1).replace('/', '-') + '-' + width + '.png',
        });
        if (path === ROUTES.dashboardProgress) {
          await page.goto(ROUTES.dashboardProgress + '?tab=subject-wise');
          await expect(page.locator('main')).toContainText('Algebra');
          await page.goto(ROUTES.dashboardProgress + '?tab=test-history');
          await expect(page.locator('main')).toContainText('Practice test');
          await page.goto(ROUTES.dashboardProgress + '?tab=time-analysis');
          await expect(page.locator('main')).toContainText('Total time');
        }
        if (path === ROUTES.weakChapters) {
          await page.locator('#lang-btn-hi').click();
          await expect(page.locator('main')).toContainText('बीजगणित');
        }
      }
    }
  } finally {
    server.close();
  }
});
