import { initialLayout } from '@/lib/page-builder';
import { describe, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { BookmarksView } from '@/components/dashboard/BookmarksView';
import { BookmarkDialog } from '@/components/dashboard/BookmarkDialog';
import { Progress } from '@/components/dashboard/Progress';
import { ProgressOverview } from '@/components/dashboard/ProgressOverview';
import { ProgressSubjects } from '@/components/dashboard/ProgressSubjects';
import { ProgressTimeAnalysis } from '@/components/dashboard/ProgressTimeAnalysis';
import { ProfileSettings } from '@/components/dashboard/ProfileSettings';
import { ReportResultTab } from '@/components/dashboard/ReportResultTab';
import { ReportSolutionsTab } from '@/components/dashboard/ReportSolutionsTab';
import { ReportView } from '@/components/dashboard/ReportView';
import { ScoreLineChart } from '@/components/dashboard/ScoreLineChart';
import { SubjectDonut } from '@/components/dashboard/SubjectDonut';
import { compareAttempts, rankChapters } from '@/lib/dashboard';
import { ROUTES } from '@/config/routes';
import type { ProfileSettingsProfile, ProfileTab } from '@/lib/profile';
import { paceBuckets, type ProgressSubject, type ProgressTrendPoint } from '@/lib/dashboard-progress';
import type { BookmarkPaper, ClientBookmark } from '@/lib/bookmark-table';
import { dashboardCopy, t } from '@/lib/i18n';
import type {
  ChapterSummary,
  ExamPatternSection,
  SolutionQuestion,
  SubmitAttemptResponse,
  TestSummary,
} from '@/types/domain';
import type { DashboardReportData } from '@/server/dashboard-report';

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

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
    expect(html).toContain('href="/dashboard/profile?tab=exam-preferences"');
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

describe('ProfileSettings', () => {
  const profileFixture: ProfileSettingsProfile = {
    display_name: 'Rajpal Kumar',
    state: 'Bihar',
    category: 'OBC',
    target_exam_slug: 'rrb-ntpc-graduate',
    preferred_lang: 'en',
    part_d_choice: null,
    created_at: '2023-11-16T10:00:00Z',
    role: 'user',
  };

  function renderProfile(overrides: Partial<Parameters<typeof ProfileSettings>[0]> = {}) {
    return renderToStaticMarkup(
      createElement(ProfileSettings, {
        profile: profileFixture,
        tab: 'profile' as ProfileTab,
        attemptCount: 20,
        email: 'rajpal@example.test',
        base: ROUTES.dashboardProfile,
        defaultTab: 'profile',
        lang: 'en',
        ...overrides,
      }),
    );
  }

  it('renders the Profile tab summary, real member date, attempt count and edit form', () => {
    const html = renderProfile();
    expect(html).toContain('Profile &amp; Settings');
    expect(html).toContain('Manage your profile, exam preferences and app settings.');
    expect(html).toContain('href="/dashboard/profile"');
    expect(html).toContain('href="/dashboard/profile?tab=exam-preferences"');
    expect(html).toContain('href="/dashboard/profile?tab=notifications"');
    expect(html).toContain('href="/dashboard/profile?tab=appearance"');
    expect(html).toMatch(/<a aria-current="page"[^>]*href="\/dashboard\/profile">Profile<\/a>/);
    expect(html).toContain('>R</span>');
    expect(html).toContain('Rajpal Kumar');
    expect(html).toContain('Student');
    expect(html).toContain('Member Since');
    expect(html).toContain('16 Nov 2023');
    expect(html).toContain('Tests Attempted');
    expect(html).toContain('>20<');
    expect(html).toContain('Edit Profile');
    expect(html).toContain('id="profile-name"');
    expect(html).toContain('value="Rajpal Kumar"');
    expect(html).toContain('id="profile-email"');
    expect(html).toContain('value="rajpal@example.test"');
    expect(html).toMatch(/readOnly="" aria-describedby="profile-email-note"/);
    expect(html).toContain('This is your Google sign-in email.');
    expect(html).toContain('id="profile-language"');
    expect(html).toContain('name="preferred_lang"');
    expect(html).toContain('Save Changes');
    expect(html).toContain('Delete my account and data');
    expect(html).not.toContain('Mobile Number');
  });

  it('renders the Exam Preferences tab with the saved profile values', () => {
    const html = renderProfile({ tab: 'exam-preferences' });
    expect(html).toMatch(
      /<a aria-current="page"[^>]*href="\/dashboard\/profile\?tab=exam-preferences">Exam Preferences<\/a>/,
    );
    expect(html).toContain('Exam Preferences');
    expect(html).toContain('Target Exam');
    expect(html).toContain('id="pref-target-exam"');
    expect(html).toContain('name="target_exam_slug"');
    expect(html).toContain('value="Bihar"');
    expect(html).toContain('id="pref-category"');
    expect(html).toContain('id="pref-part-d"');
    expect(html).toMatch(/value="rrb-ntpc-graduate"[^>]*selected=""/);
    expect(html).toMatch(/value="OBC"[^>]*selected=""/);
  });

  it('uses the settings base route and Exam Preferences default without a query string', () => {
    const html = renderProfile({
      tab: 'exam-preferences',
      base: ROUTES.settings,
      defaultTab: 'exam-preferences',
    });
    expect(html).toContain('href="/dashboard/settings"');
    expect(html).toContain('href="/dashboard/settings?tab=profile"');
    expect(html).toContain('href="/dashboard/settings?tab=appearance"');
    expect(html).toMatch(
      /<a aria-current="page"[^>]*href="\/dashboard\/settings">Exam Preferences<\/a>/,
    );
  });

  it('renders the informational Notifications tab without fake toggles', () => {
    const html = renderProfile({ tab: 'notifications' });
    expect(html).toContain('OpenMockTest sends no email, SMS or push notifications.');
    expect(html).not.toContain('role="switch"');
    expect(html).not.toContain('type="checkbox"');
  });

  it('renders the Appearance tab with a real three-option theme radio group', () => {
    const html = renderProfile({ tab: 'appearance' });
    expect(html).toContain('role="radiogroup"');
    expect(html).toContain('aria-label="Theme"');
    expect(html).toContain('id="appearance-theme-system"');
    expect(html).toContain('id="appearance-theme-light"');
    expect(html).toContain('id="appearance-theme-dark"');
    expect(html.match(/role="radio"/g)).toHaveLength(3);
    expect(html).toMatch(/id="appearance-theme-system"[^>]*aria-checked="true"|aria-checked="true"[^>]*id="appearance-theme-system"/);
    expect(html).toMatch(/id="appearance-theme-system"[^>]*tabIndex="0"|id="appearance-theme-system"[^>]*tabindex="0"/);
    expect(html).toMatch(/id="appearance-theme-light"[^>]*tabIndex="-1"|id="appearance-theme-light"[^>]*tabindex="-1"/);
    expect(html).toMatch(/id="appearance-theme-dark"[^>]*tabIndex="-1"|id="appearance-theme-dark"[^>]*tabindex="-1"/);
    expect(html).toContain('Change your preferred language in the Profile tab.');
    expect(html).toContain('href="/dashboard/profile"');
  });

  it('renders Hindi copy, Hindi member date and the admin role label', () => {
    const html = renderProfile({ lang: 'hi', profile: { ...profileFixture, role: 'admin' } });
    expect(html).toContain('प्रोफ़ाइल और सेटिंग्स');
    expect(html).toContain('प्रशासक');
    expect(html).toContain('16 नव॰ 2023');
    expect(html).toContain('सदस्य बने');
    expect(html).toContain('प्रोफ़ाइल संपादित करें');
    expect(html).toContain('बदलाव सहेजें');
  });
});


const noop = () => undefined;

const reportSections: ExamPatternSection[] = [
  {
    code: 'C',
    subjectKey: 'gk',
    nameEn: 'General Awareness',
    nameHi: 'सामान्य जागरूकता',
    topicsEn: '',
    topicsHi: '',
    questionCount: 10,
    sortOrder: 1,
  },
  {
    code: 'A',
    subjectKey: 'reasoning',
    nameEn: 'Reasoning',
    nameHi: 'तर्कशक्ति',
    topicsEn: '',
    topicsHi: '',
    questionCount: 10,
    sortOrder: 2,
  },
  {
    code: 'B',
    subjectKey: 'maths',
    nameEn: 'Quantitative Aptitude',
    nameHi: 'मात्रात्मक योग्यता',
    topicsEn: '',
    topicsHi: '',
    questionCount: 10,
    sortOrder: 3,
  },
  {
    code: 'D',
    subjectKey: 'english',
    nameEn: 'General English',
    nameHi: 'सामान्य अंग्रेज़ी',
    topicsEn: '',
    topicsHi: '',
    questionCount: 10,
    sortOrder: 4,
  },
];

const pattern: Record<string, { right: number; wrong: number; skipped: number; timeSec: number }> = {
  C: { right: 9, wrong: 0, skipped: 1, timeSec: 1080 },
  A: { right: 6, wrong: 2, skipped: 2, timeSec: 1260 },
  B: { right: 7, wrong: 1, skipped: 2, timeSec: 1440 },
  D: { right: 3, wrong: 4, skipped: 3, timeSec: 840 },
};

function buildSolutions(): SolutionQuestion[] {
  const rows: SolutionQuestion[] = [];
  let overall = 0;
  for (const section of reportSections) {
    const counts = pattern[section.code];
    if (!counts) continue;
    for (let index = 0; index < counts.right + counts.wrong + counts.skipped; index += 1) {
      overall += 1;
      const isRight = index < counts.right;
      const isWrong = !isRight && index < counts.right + counts.wrong;
      const chapterSlug = `chapter-${section.code.toLowerCase()}`;
      rows.push({
        id: `report-q-${overall}`,
        externalId: `report-ext-${overall}`,
        sectionCode: section.code,
        textEn: `Question ${overall}`,
        textHi: `प्रश्न ${overall}`,
        optionsEn: ['Option A', 'Option B', 'Option C', 'Option D'],
        optionsHi: ['विकल्प A', 'विकल्प B', 'विकल्प C', 'विकल्प D'],
        passageEn: null,
        passageHi: null,
        imageUrl: null,
        partDVariant: null,
        selectedIndex: isRight ? 0 : isWrong ? 1 : null,
        markedForReview: false,
        timeSpentSec: index === 0 ? counts.timeSec : 0,
        correctIndex: 0,
        explanationEn: `<p>Explanation for <strong>question ${overall}</strong>.</p>`,
        explanationHi: `<p>प्रश्न ${overall} का समाधान।</p>`,
        chapterId: `chapter-id-${section.code}`,
        chapterSlug,
        chapterNameEn: section.nameEn,
        chapterNameHi: section.nameHi,
        links: overall === 1 ? { short: 'https://youtu.be/report-short' } : null,
      });
    }
  }
  return rows;
}

function buildChapters(): ChapterSummary[] {
  return reportSections.map((section) => {
    const counts = pattern[section.code];
    if (!counts) throw new Error('Missing report pattern');
    const attempted = counts.right + counts.wrong;
    const accuracy = Math.round((counts.right * 10_000) / attempted) / 100;
    const netMarks = Number((counts.right - counts.wrong / 3).toFixed(2));
    return {
      chapterId: `chapter-id-${section.code}`,
      chapterSlug: `chapter-${section.code.toLowerCase()}`,
      nameEn: section.nameEn,
      nameHi: section.nameHi,
      sectionCode: section.code,
      total: 10,
      attempted,
      right: counts.right,
      wrong: counts.wrong,
      unattempted: counts.skipped,
      maxMarks: 10,
      netMarks,
      accuracy,
      status: accuracy >= 80 ? 'strong' : accuracy >= 65 ? 'average' : 'needs_focus',
    };
  });
}

const reportTest: TestSummary = {
  slug: 'rrb-ntpc-graduate-2026-03-16-shift-1-en',
  setSlug: '2026-03-16-shift-1',
  examSlug: 'rrb-ntpc-graduate',
  language: 'en',
  examNameEn: 'RRB NTPC',
  examNameHi: 'आरआरबी एनटीपीसी',
  titleEn: 'RRB NTPC Graduate CBT-1 | 16 Mar 2026 | Shift 1 | English',
  titleHi: 'आरआरबी एनटीपीसी स्नातक CBT-1 | 16 मार्च 2026 | शिफ्ट 1 | हिंदी',
  kind: 'pyq_shift',
  durationSec: 5400,
  totalQuestions: 40,
  totalMarks: 40,
  marksCorrect: 1,
  marksWrong: 1 / 3,
  cutoff: null,
  youtubeUrl: null,
  sourceLabel: null,
  startsAt: null,
};

function buildResult(): SubmitAttemptResponse {
  return {
    attemptId: '10000000-0000-4000-8000-000000000123',
    attemptNo: 1,
    submittedAt: '2026-03-16T04:54:00.000Z',
    testSlug: reportTest.slug,
    lang: 'en',
    partD: null,
    score: 22.67,
    totalMarks: 40,
    correct: 25,
    wrong: 7,
    attempted: 32,
    unattempted: 8,
    accuracy: 78.13,
    chapters: buildChapters(),
    scoreBand: 'mid',
    timeTakenSec: 4620,
    cutoff: null,
    percentile: 92.4,
    solutions: buildSolutions(),
    chapterLinks: null,
  };
}

function makeReportData(overrides: Partial<SubmitAttemptResponse> = {}): DashboardReportData {
  const result = { ...buildResult(), ...overrides };
  return {
    view: 'report',
    profile: { display_name: 'Rajpal Kumar', preferred_lang: 'en' },
    report: {
      attemptId: result.attemptId,
      attemptNo: result.attemptNo,
      submittedAt: result.submittedAt,
      result,
      test: reportTest,
      sections: reportSections,
      previews: { subjects: {} },
    },
  };
}

function renderResult(data: DashboardReportData, lang: 'en' | 'hi' = 'en') {
  return renderToStaticMarkup(
    createElement(ReportResultTab, {
      report: data.report,
      lang,
      onReview: noop,
      onToast: noop,
    }),
  );
}

describe('ReportView', () => {
  it('renders the real title, attempt meta, completed pill, tabs and default Result & Analysis panel', () => {
    const html = renderToStaticMarkup(
      createElement(ReportView, { data: makeReportData(), lang: 'en' }),
    );
    expect(html).toContain('RRB NTPC Graduate CBT-1 | 16 Mar 2026 | Shift 1 | English');
    expect(html).toContain('Attempted on:');
    expect(html).toContain('16 Mar 2026, 10:24 am IST');
    expect(html).toContain('Test Type: Previous Year Paper');
    expect(html).toContain('Completed');
    expect(html).toContain('role="tablist"');
    expect(html).toContain('aria-label="Report sections"');
    expect(html.match(/role="tab" id="report-tab-/g)).toHaveLength(3);
    expect(html).toMatch(/id="report-tab-result"[^>]*aria-selected="true"/);
    expect(html).toMatch(/id="report-tab-result"[^>]*tabindex="0"/);
    expect(html).toMatch(/id="report-tab-review"[^>]*aria-selected="false"/);
    expect(html).toMatch(/id="report-tab-review"[^>]*tabindex="-1"/);
    expect(html).toMatch(/id="report-tab-solutions"[^>]*aria-selected="false"/);
    expect(html).toMatch(/id="report-tab-solutions"[^>]*tabindex="-1"/);
    expect(html).toContain('aria-controls="report-panel-result"');
    expect(html).toContain('role="tabpanel"');
    expect(html).toContain('id="report-panel-result"');
    expect(html).toContain('Result &amp; Analysis');
    expect(html).toContain('Question Review');
    expect(html).toContain('Solutions');
    expect(html).toContain('Performance Overview');
    expect(html).not.toContain('id="question-review-section"');
    expect(html).not.toContain('report-solutions-heading');
    expect(html).not.toContain('Your Rank');
    expect(html).not.toContain('1,246');
  });

  it('renders Hindi report copy and the Hindi title', () => {
    const html = renderToStaticMarkup(
      createElement(ReportView, { data: makeReportData(), lang: 'hi' }),
    );
    const hi = dashboardCopy.hi;
    expect(html).toContain(reportTest.titleHi);
    expect(html).toContain(hi.reportAttemptedOn);
    expect(html).toContain(hi.reportTestType);
    expect(html).toContain(hi.reportCompleted);
    expect(html).toContain(hi.reportTabResult);
    expect(html).toContain(hi.reportTabReview);
    expect(html).toContain(hi.reportTabSolutions);
    expect(html).toContain(hi.reportYourScore);
    expect(html).toContain(hi.reportPercentile);
    expect(html).toContain(hi.reportBandMid);
    expect(html).toContain(hi.reportPerformanceTitle);
    expect(html).toContain(hi.reportReviewQuestions);
    expect(html).toContain(hi.reportDownloadPdf);
  });
});

describe('ReportResultTab', () => {
  it('moves analysis groups while retaining the review and print controls', () => {
    const layout = initialLayout('report');
    layout.blocks.reverse();
    const html = renderToStaticMarkup(createElement(ReportResultTab, {
      layout, report: makeReportData().report, lang: 'en', onReview: noop, onToast: noop,
    }));
    const ids = ['top-chapters-list', 'chapterwise-section', 'report-performance-heading', 'report-time-heading'];
    const positions = ids.map(id => html.indexOf('id="' + id + '"'));
    expect(positions.every(position => position >= 0)).toBe(true);
    expect(positions).toEqual([...positions].sort((a, b) => a - b));
    expect(html).toContain('data-report-action="review"');
    expect(html).toContain('data-report-action="download"');
  });
  it('renders four real KPI cards without a fake rank', () => {
    const html = renderResult(makeReportData());
    expect(html.match(/data-report-kpi=/g)).toHaveLength(4);
    expect(html).toContain('data-report-kpi="score"');
    expect(html).toContain('data-report-kpi="accuracy"');
    expect(html).toContain('data-report-kpi="percentile"');
    expect(html).toContain('data-report-kpi="band"');
    expect(html).toContain('Your Score');
    expect(html).toContain('22.67');
    expect(html).toContain('/ 40');
    expect(html).toContain('78.1%');
    expect(html).toContain('92.4%ile');
    expect(html).toContain('Steady Performance');
    expect(html).not.toContain('Acuracy');
    expect(html).not.toContain('out of 5,280');
  });

  it('falls back to Time Taken when no percentile is available', () => {
    const html = renderResult(makeReportData({ percentile: null }));
    expect(html).toContain('data-report-kpi="time"');
    expect(html).toContain(t('en', 'kpiTime'));
    expect(html).toContain('1h 17m');
    expect(html).not.toContain('%ile');
    expect(html).not.toContain('Your Rank');
  });

  it('shows positive band labels for high and low scores', () => {
    const high = renderResult(makeReportData({ score: 36 }));
    expect(high).toContain('Good Performance');
    expect(high).not.toContain('Steady Performance');
    const low = renderResult(makeReportData({ score: 10 }));
    expect(low).toContain('Keep Practising');
    expect(low).not.toContain('Steady Performance');
  });

  it('renders Performance Overview rows, accuracy pills and the Overall footer', () => {
    const html = renderResult(makeReportData());
    expect(html).toContain('Performance Overview');
    expect(html).toContain('Correct / Total');
    expect(html).toContain('data-report-subject="C"');
    expect(html).toMatch(/data-report-subject="C"[^>]*>General Awareness</);
    expect(html).toMatch(/data-report-accuracy="C"[^>]*>100%</);
    expect(html).toMatch(/data-report-subject="A"[^>]*>Reasoning</);
    expect(html).toMatch(/data-report-accuracy="A"[^>]*>75%</);
    expect(html).toMatch(/data-report-subject="B"[^>]*>Quantitative Aptitude</);
    expect(html).toMatch(/data-report-accuracy="B"[^>]*>87.5%</);
    expect(html).toMatch(/data-report-subject="D"[^>]*>General English</);
    expect(html).toMatch(/data-report-accuracy="D"[^>]*>42.9%</);
    expect(html).toContain('data-report-overall="true"');
    expect(html).toContain('25 / 40');
    expect(html).toContain('Overall');
    expect(html).toContain('78.1%');
    expect(html).not.toContain('NaN');
  });

  it('renders Subject-wise Time Analysis in minutes and the total footer', () => {
    const html = renderResult(makeReportData());
    expect(html).toContain('Subject-wise Time Analysis');
    expect(html).toMatch(/data-report-time="C"[^>]*>18 min</);
    expect(html).toMatch(/data-report-time="A"[^>]*>21 min</);
    expect(html).toMatch(/data-report-time="B"[^>]*>24 min</);
    expect(html).toMatch(/data-report-time="D"[^>]*>14 min</);
    expect(html).toContain('Total time');
    expect(html).toContain('77 min / 90 min');
  });

  it('shows em dashes for per-subject timing when timing data is absent', () => {
    const base = buildResult();
    const html = renderResult(
      makeReportData({
        solutions: base.solutions.map((row) => ({ ...row, timeSpentSec: undefined })),
      }),
    );
    expect(html).toContain('Subject-wise Time Analysis');
    expect(html).not.toContain('18 min');
    expect(html).toMatch(/data-report-time="C"[^>]*>—</);
    expect(html).toContain('77 min / 90 min');
  });

  it('renders the Review Questions and Download Result actions plus chapter analysis', () => {
    const html = renderResult(makeReportData());
    expect(html).toContain('Review Questions');
    expect(html).toContain('Download Result (PDF)');
    expect(html).toContain('id="chapterwise-section"');
    expect(html).toContain('Diagnostics and Next Steps');
    expect(html).toContain('data-report-action="review"');
    expect(html).toContain('data-report-action="download"');
  });
});

describe('ReportSolutionsTab', () => {
  it('lists the correct option and explanation without the full review cards', () => {
    const data = makeReportData();
    const html = renderToStaticMarkup(
      createElement(ReportSolutionsTab, { report: data.report, lang: 'en' }),
    );
    expect(html).toContain('Step-by-Step Solution');
    expect(html).toContain(dashboardCopy.en.reportSolutionsIntro);
    expect(html).toContain('Q.1');
    expect(html).toContain('Q.40');
    expect(html).toContain('Correct Answer');
    expect(html).toMatch(/Option A/);
    expect(html).toContain('Explanation for');
    expect(html).toContain('href="https://youtu.be/report-short"');
    expect(html).not.toContain('id="question-review-section"');
    expect(html).not.toContain('Bookmark');
    expect(html).not.toContain('Report issue');
  });

  it('uses the localized solution content and part label in Hindi', () => {
    const data = makeReportData();
    const html = renderToStaticMarkup(
      createElement(ReportSolutionsTab, { report: data.report, lang: 'hi' }),
    );
    expect(html).toContain(dashboardCopy.hi.reportSolutionsIntro);
    expect(html).not.toContain('Correct Answer');
    expect(html).toContain(t('hi', 'correctAnswer'));
    expect(html).toContain('विकल्प A');
    expect(html).toContain('प्रश्न 1 का समाधान।');
  });
});
