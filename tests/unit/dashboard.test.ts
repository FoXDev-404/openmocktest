import { describe, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { BookmarksView } from '@/components/dashboard/BookmarksView';
import { BookmarkDialog } from '@/components/dashboard/BookmarkDialog';
import { Dashboard } from '@/components/dashboard/Dashboard';
import { Progress } from '@/components/dashboard/Progress';
import { ProgressOverview } from '@/components/dashboard/ProgressOverview';
import { ProgressSubjects } from '@/components/dashboard/ProgressSubjects';
import { ProgressTimeAnalysis } from '@/components/dashboard/ProgressTimeAnalysis';
import { ScoreLineChart } from '@/components/dashboard/ScoreLineChart';
import { SubjectDonut } from '@/components/dashboard/SubjectDonut';
import { compareAttempts, rankChapters } from '@/lib/dashboard';
import { paceBuckets, type ProgressSubject, type ProgressTrendPoint } from '@/lib/dashboard-progress';
import type { BookmarkPaper, ClientBookmark } from '@/lib/bookmark-table';
import { dashboardCopy } from '@/lib/i18n';

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

it('renders saved notes and Hindi rich text without changing option order', () => {
  const html = renderToStaticMarkup(
    createElement(Dashboard, {
      data: {
        view: 'bookmarks',
        profile: { preferred_lang: 'hi' },
        bookmarks: [
          {
            question_id: 'q',
            note: 'Revise <later>',
            question: {
              id: 'q',
              textEn: 'Solve',
              textHi: '<b>हल करें</b>',
              passageEn: null,
              passageHi: null,
              imageUrl: null,
              optionsEn: ['Two', 'One'],
              optionsHi: ['दो', 'एक'],
            },
          },
        ],
      },
    }),
  );
  expect(html).toContain('<b>हल करें</b>');
  expect(html).toMatch(/दो<.*एक</);
  expect(html).toMatch(/<textarea[^>]*maxlength="500"/i);
  expect(html).toContain('Revise &lt;later&gt;');
});

it('compares each attempt to its nearest predecessor on the same paper', () => {
  const attempts = compareAttempts([
    { test_id: 'a', score: 4.33 },
    { test_id: 'b', score: 0 },
    { test_id: 'a', score: 5.66 },
    { test_id: 'a', score: -1 },
  ]);
  expect(attempts.map((row) => row.delta)).toEqual([-1.33, null, 6.66, null]);
});

it('ranks eligible chapters by the grading penalty including skips', () => {
  const five = { attempted: 5, wrong: 1, unattempted: 2 };
  const six = { attempted: 6, wrong: 2, unattempted: 0 };
  expect(rankChapters([six, { attempted: 4, wrong: 4, unattempted: 0 }, five])).toEqual([five, six]);
});

const subjectRows: ProgressSubject[] = [
  {
    code: 'A',
    nameEn: 'General Awareness',
    nameHi: 'सामान्य जागरूकता',
    right: 3,
    attempted: 4,
    accuracy: 75,
  },
  { code: 'B', nameEn: 'Mathematics', nameHi: 'गणित', right: 2, attempted: 4, accuracy: 50 },
];

const trendPoints: ProgressTrendPoint[] = Array.from({ length: 10 }, (_, index) => ({
  id: `attempt-${index + 1}`,
  accuracy: 50 + index * 5,
  titleEn: `Test ${index + 1}`,
  titleHi: `परीक्षा ${index + 1}`,
  submittedAt: `2026-03-${String(index + 1).padStart(2, '0')}T00:00:00Z`,
}));

describe('ScoreLineChart', () => {
  it('renders an accessible svg chart and a hidden ordered list', () => {
    const html = renderToStaticMarkup(createElement(ScoreLineChart, { points: trendPoints, lang: 'en' }));
    expect(html).toContain('role="img"');
    expect(html).toContain('<svg');
    expect(html).not.toContain('<title');
    expect(html).toContain('T1: 50% — Test 1');
    expect(html).toContain('T10: 95% — Test 10');
    expect(html).toContain('<ol class="sr-only">');
    expect(html).toContain('>T1</text>');
    expect(html).toContain('>T10</text>');
    expect(html).not.toContain('NaN');
  });

  it('localizes titles and shows the empty state without a chart', () => {
    const empty = renderToStaticMarkup(createElement(ScoreLineChart, { points: [], lang: 'en' }));
    expect(empty).toContain('No attempts yet.');
    expect(empty).not.toContain('<svg');
    const hindi = renderToStaticMarkup(createElement(ScoreLineChart, { points: trendPoints.slice(0, 1), lang: 'hi' }));
    expect(hindi).toContain('T1: 50% — परीक्षा 1');
    expect(hindi).not.toContain('Test 1');
  });
});

describe('SubjectDonut', () => {
  it('shows the weighted overall accuracy and localized legend', () => {
    const html = renderToStaticMarkup(
      createElement(SubjectDonut, { subjects: subjectRows, overall: 62.5, lang: 'en' }),
    );
    expect(html).toContain('62.5%');
    expect(html).toContain('Overall');
    expect(html).toContain('General Awareness');
    expect(html).toContain('Mathematics');
    expect(html).toContain('75%');
    expect(html).toContain('50%');
    expect(html).toContain('aria-hidden="true"');
  });

  it('shows the empty state without subjects', () => {
    const html = renderToStaticMarkup(createElement(SubjectDonut, { subjects: [], overall: null, lang: 'en' }));
    expect(html).toContain('Attempt a test to see subject accuracy.');
    expect(html).not.toContain('<svg');
  });
});

describe('ProgressOverview', () => {
  it('renders empty states without NaN when there are no attempts', () => {
    const html = renderToStaticMarkup(
      createElement(ProgressOverview, {
        metrics: { count: 0, avgAccuracy: null, bestAccuracy: null, improvement: null },
        trend: [],
        subjects: [],
        overall: null,
        targetExam: null,
        coverage: null,
        lang: 'en',
      }),
    );
    expect(html).not.toContain('NaN');
    expect(html).toContain('No attempts yet.');
    expect(html).toContain('Attempt a test to see subject accuracy.');
    expect(html).toContain('Choose a target exam to track paper coverage.');
    expect(html).toContain('Choose exam');
    expect(html).toContain('href="/dashboard/settings"');
    expect(html).toContain('—');
  });

  it('renders metrics and preparation coverage from real values', () => {
    const html = renderToStaticMarkup(
      createElement(ProgressOverview, {
        metrics: { count: 20, avgAccuracy: 72.5, bestAccuracy: 78, improvement: 12 },
        trend: trendPoints.slice(0, 2),
        subjects: subjectRows,
        overall: 62.5,
        targetExam: { slug: 'rrb-ntpc-graduate', name: 'RRB NTPC Graduate' },
        coverage: { attempted: 8, published: 20, percent: 40 },
        lang: 'en',
      }),
    );
    expect(html).toContain('Tests Attempted');
    expect(html).toContain('Avg Accuracy');
    expect(html).toContain('Best Accuracy');
    expect(html).toContain('Improvement');
    expect(html).toContain('(vs. first 5 tests)');
    expect(html).toContain('20');
    expect(html).toContain('72.5%');
    expect(html).toContain('78%');
    expect(html).toContain('+12%');
    expect(html).toContain('Preparation Progress');
    expect(html).toContain('RRB NTPC Graduate');
    expect(html).toContain('8 of 20 Tests Completed');
    expect(html).toContain('(40%)');
    expect(html).toContain('role="progressbar"');
  });

  it('explains missing coverage when a target exam has no published papers', () => {
    const html = renderToStaticMarkup(
      createElement(ProgressOverview, {
        metrics: { count: 1, avgAccuracy: 50, bestAccuracy: 50, improvement: null },
        trend: [],
        subjects: [],
        overall: null,
        targetExam: { slug: 'rrb-ntpc-graduate', name: 'RRB NTPC Graduate' },
        coverage: null,
        lang: 'en',
      }),
    );
    expect(html).toContain('Coverage appears once papers are published.');
    expect(html).toContain('RRB NTPC Graduate');
  });
});

describe('ProgressSubjects', () => {
  const chapters = [
    {
      chapter_id: 'chapter-1',
      attempted: 8,
      correct: 4,
      wrong: 2,
      unattempted: 2,
      chapters: { name_en: 'Algebra', name_hi: 'बीजगणित' },
    },
  ];

  it('renders subject counts and the weak chapters table', () => {
    const html = renderToStaticMarkup(
      createElement(ProgressSubjects, { subjects: subjectRows, chapters, lang: 'en' }),
    );
    expect(html).toContain('Subject-wise Accuracy');
    expect(html).toContain('General Awareness');
    expect(html).toContain('3 / 4 correct');
    expect(html).toContain('75%');
    expect(html).toContain('Weak chapters');
    expect(html).toContain('Includes chapters with at least 5 attempted questions.');
    expect(html).toContain('Algebra');
    expect(html).toContain('Attempted');
    expect(html).toContain('Correct');
    expect(html).toContain('Incorrect');
    expect(html).toContain('Skipped');
    expect(html).toContain('role="progressbar"');
    expect(html).not.toContain('NaN');
  });

  it('renders Hindi chapter names and empty states', () => {
    const hindi = renderToStaticMarkup(
      createElement(ProgressSubjects, { subjects: subjectRows, chapters, lang: 'hi' }),
    );
    expect(hindi).toContain('बीजगणित');
    expect(hindi).toContain('सही');
    const empty = renderToStaticMarkup(
      createElement(ProgressSubjects, { subjects: [], chapters: [], lang: 'en' }),
    );
    expect(empty).toContain('Attempt a test to see subject accuracy.');
    expect(empty).toContain('No qualifying chapters yet.');
  });
});

describe('ProgressTimeAnalysis', () => {
  it('handles missing per-question timing without NaN', () => {
    const html = renderToStaticMarkup(
      createElement(ProgressTimeAnalysis, {
        summary: { totalTimeSec: 0, avgPerTestSec: 0, avgPerQuestionSec: null, totalQuestions: 0 },
        perAttempt: [
          {
            id: 'a1',
            titleEn: 'Practice test',
            titleHi: 'अभ्यास परीक्षा',
            submittedAt: '2026-03-17T00:00:00Z',
            timeTakenSec: 0,
            questionCount: 0,
            avgSecPerQuestion: null,
          },
        ],
        pace: paceBuckets([]),
        lang: 'en',
      }),
    );
    expect(html).not.toContain('NaN');
    expect(html).toContain('No per-question timing recorded yet.');
    expect(html).toContain('—');
    expect(html).toContain('0s');
    expect(html).toContain('Practice test');
  });

  it('renders the empty state without attempts', () => {
    const html = renderToStaticMarkup(
      createElement(ProgressTimeAnalysis, {
        summary: { totalTimeSec: 0, avgPerTestSec: null, avgPerQuestionSec: null, totalQuestions: 0 },
        perAttempt: [],
        pace: paceBuckets([]),
        lang: 'en',
      }),
    );
    expect(html).toContain('No attempts yet.');
  });

  it('renders duration tiles, test bars and pace buckets', () => {
    const html = renderToStaticMarkup(
      createElement(ProgressTimeAnalysis, {
        summary: { totalTimeSec: 5400, avgPerTestSec: 2700, avgPerQuestionSec: 45, totalQuestions: 120 },
        perAttempt: [
          {
            id: 'a1',
            titleEn: 'Newest test',
            titleHi: 'नवीनतम टेस्ट',
            submittedAt: '2026-03-17T00:00:00Z',
            timeTakenSec: 3000,
            questionCount: 25,
            avgSecPerQuestion: 40,
          },
          {
            id: 'a2',
            titleEn: 'Older test',
            titleHi: 'पुराना टेस्ट',
            submittedAt: '2026-03-16T00:00:00Z',
            timeTakenSec: 2400,
            questionCount: 25,
            avgSecPerQuestion: 50,
          },
        ],
        pace: paceBuckets([20, 45, 75, 95]),
        lang: 'en',
      }),
    );
    expect(html).toContain('1h 30m');
    expect(html).toContain('45m');
    expect(html).toContain('45s');
    expect(html).toContain('Newest test');
    expect(html).toContain('Older test');
    expect(html).toContain('25 questions');
    expect(html).toContain('40s avg per question');
    expect(html).toContain('Under 30s');
    expect(html).toContain('30–60s');
    expect(html).toContain('60–90s');
    expect(html).toContain('Over 90s');
    expect(html).toContain('width:100%');
    expect(html).not.toContain('NaN');
  });
});

describe('Progress tabs', () => {
  it('renders the four deep-linkable tabs with the active tab marked', () => {
    const html = renderToStaticMarkup(
      createElement(Progress, { data: { tab: 'test-history', attempts: [] }, lang: 'en' }),
    );
    expect(html).toContain('Progress &amp; Analytics');
    expect(html).toContain('Track your progress, analyze performance and identify areas to improve.');
    expect(html).toContain('href="/dashboard/progress"');
    expect(html).toContain('href="/dashboard/progress?tab=subject-wise"');
    expect(html).toContain('href="/dashboard/progress?tab=test-history"');
    expect(html).toContain('href="/dashboard/progress?tab=time-analysis"');
    expect(html).toContain('aria-current="page"');
    expect(html).toContain('No attempts yet.');
  });
});

const bookmarkPaper: BookmarkPaper = {
  qNo: 18,
  subjectCode: 'A',
  subjectNameEn: 'General Awareness',
  subjectNameHi: 'सामान्य जागरूकता',
  testSlug: 'mock-05',
  testTitleEn: 'Mock Test 05',
  testTitleHi: 'मॉक टेस्ट 05',
};

const completeBookmark: ClientBookmark = {
  question_id: 'q1',
  note: 'Revise algebra',
  question: {
    id: 'q1',
    textEn: 'What is x?',
    textHi: '<p>हिंदी प्रश्न</p>',
    passageEn: null,
    passageHi: null,
    optionsEn: ['One', 'Two'],
    optionsHi: ['एक', 'दो'],
    imageUrl: null,
  },
  paper: bookmarkPaper,
};

const emptyBookmark: ClientBookmark = {
  question_id: 'q2',
  note: 'Only a note',
  question: null,
  paper: null,
};

describe('BookmarksView', () => {
  it('renders filters, table columns, row data and the pagination range', () => {
    const html = renderToStaticMarkup(
      createElement(BookmarksView, { bookmarks: [completeBookmark, emptyBookmark], lang: 'en' }),
    );
    expect(html).toContain('Bookmarks');
    expect(html).toContain('Your saved questions for quick revision.');
    expect(html).toContain('placeholder="Search in bookmarks..."');
    expect(html).toContain('All Subjects');
    expect(html).toContain('All Tests');
    expect(html).toContain('Q. No.');
    expect(html).toContain('Question (Preview)');
    expect(html).toContain('Subject');
    expect(html).toContain('From Test');
    expect(html).toContain('Action');
    expect(html).toContain('Q. 18');
    expect(html).toContain('General Awareness');
    expect(html).toContain('Mock Test 05');
    expect(html).toContain('View');
    expect(html).toContain('Showing 1–2 of 2 bookmarked questions');
    expect(html).toContain('—');
    expect(html).toContain('Question unavailable');
  });

  it('renders the empty state without filter controls', () => {
    const html = renderToStaticMarkup(createElement(BookmarksView, { bookmarks: [], lang: 'en' }));
    expect(html).toContain('No bookmarks yet.');
    expect(html).not.toContain('bookmark-search');
  });
});

describe('BookmarkDialog', () => {
  const noop = () => {};
  const hindiBookmark: ClientBookmark = {
    question_id: 'q1',
    note: 'Revise <later>',
    question: {
      id: 'q1',
      textEn: 'Solve',
      textHi: '<b>हल करें</b>',
      passageEn: null,
      passageHi: '<p>गद्यांश</p>',
      optionsEn: ['Two', 'One'],
      optionsHi: ['दो', 'एक'],
      imageUrl: null,
    },
    paper: bookmarkPaper,
  };

  it('renders Hindi rich text, original option order and the escaped note', () => {
    const html = renderToStaticMarkup(
      createElement(BookmarkDialog, { item: hindiBookmark, lang: 'hi', onClose: noop, onChanged: noop }),
    );
    expect(html).toContain('<b>हल करें</b>');
    expect(html).toMatch(/दो<.*एक</);
    expect(html).toMatch(/<textarea[^>]*maxlength="500"/i);
    expect(html).toContain('Revise &lt;later&gt;');
    expect(html).toContain(dashboardCopy.hi.removeBookmark);
    expect(html).toContain(dashboardCopy.hi.close);
    expect(html).toContain(dashboardCopy.hi.save);
    expect(html).toContain('Q. 18');
  });

  it('renders the English actions and paper metadata', () => {
    const html = renderToStaticMarkup(
      createElement(BookmarkDialog, { item: completeBookmark, lang: 'en', onClose: noop, onChanged: noop }),
    );
    expect(html).toContain('Remove bookmark');
    expect(html).toContain('Close');
    expect(html).toContain('Save');
    expect(html).toContain('Mock Test 05');
    expect(html).toContain('Bookmarked question');
  });
});
