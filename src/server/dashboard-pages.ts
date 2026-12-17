import 'server-only';
import { redirect } from 'next/navigation';
import { and, eq, inArray } from 'drizzle-orm';
import { z } from 'zod';
import { examSections, mockTestQuestions, mockTests, questions } from '@/db/schema';
import { EXAM_HUBS } from '@/config/exams';
import { ROUTES, reportPath, testPath } from '@/config/routes';
import type { DashboardReportData } from './dashboard-report';
import { compareAttempts, rankChapters } from '@/lib/dashboard';
import {
  averageAccuracy,
  baseTestSlug,
  bestStreak,
  coveragePercent,
  istDate,
  publicExamSlug,
  studyStreak,
  subjectAccuracy,
} from '@/lib/dashboard-metrics';
import {
  accuracyImprovement,
  overallAccuracy,
  paceBuckets,
  progressTabHref,
  resolveProgressTab,
  type PaceBucket,
  type ProgressCoverage,
  type ProgressMetrics,
  type ProgressSubject,
  type ProgressTargetExam,
  type ProgressTrendPoint,
  type TimeAttempt,
  type TimeSummary,
} from '@/lib/dashboard-progress';
import {
  profileTabHref,
  resolveProfileTab,
  type ProfileSettingsProfile,
  type ProfileTab,
} from '@/lib/profile';
import {
  pickBookmarkPapers,
  type BookmarkPaper,
  type BookmarkQuestion,
  type ClientBookmark,
} from '@/lib/bookmark-table';
import { requireUser } from './auth';
import { getExamPublishedCounts } from './catalog';
import { loadDashboardCatalog } from './dashboard-catalog';
import { withDb } from './http';

const attempt = z.object({
  id: z.string(),
  test_id: z.string(),
  score: z.number(),
  accuracy: z.number(),
  correct: z.number(),
  wrong: z.number(),
  unattempted: z.number(),
  submitted_at: z.string(),
  chapter_summary_json: z.array(
    z.object({
      sectionCode: z.string(),
      attempted: z.number(),
      right: z.number(),
    }),
  ),
  mock_tests: z.object({
    slug: z.string(),
    title_en: z.string(),
    title_hi: z.string(),
    total_marks: z.number().positive(),
    exam_id: z.string(),
    kind: z.enum(['full', 'subject', 'pyq_shift', 'pyq_subject', 'pyq_chapter']),
  }),
});
type AttemptRow = z.infer<typeof attempt>;
const chapter = z.object({
  chapter_id: z.string(),
  attempted: z.number(),
  correct: z.number(),
  wrong: z.number(),
  unattempted: z.number(),
  chapters: z.object({ name_en: z.string(), name_hi: z.string() }),
});
const bookmark = z.object({ question_id: z.string(), note: z.string().nullable() });
const timeAttempt = z.object({
  id: z.string(),
  time_taken_sec: z.number(),
  responses_json: z.record(z.string(), z.object({ t: z.number() })),
  submitted_at: z.string(),
  mock_tests: z.object({ title_en: z.string(), title_hi: z.string() }),
});
const profileRowSchema = z.object({
  display_name: z.string().nullable(),
  state: z.string().nullable(),
  category: z.enum(['UR', 'OBC', 'EWS', 'SC', 'ST']).nullable(),
  target_exam_slug: z.string().nullable(),
  preferred_lang: z.enum(['en', 'hi']),
  part_d_choice: z.enum(['hindi', 'english']).nullable(),
  created_at: z.iso.datetime({ offset: true }),
  role: z.enum(['user', 'admin']),
});
type ProfileRow = ProfileSettingsProfile;
type DashboardCatalogData = Awaited<ReturnType<typeof loadDashboardCatalog>>;

export const DASHBOARD_VIEW_ROUTES = {
  dashboard: ROUTES.dashboard,
  tests: ROUTES.dashboardTests,
  progress: ROUTES.dashboardProgress,
  bookmarks: ROUTES.bookmarks,
  profile: ROUTES.dashboardProfile,
  settings: ROUTES.settings,
} as const;
export type DashboardView = keyof typeof DASHBOARD_VIEW_ROUTES;

export type ClientAttempt = Omit<AttemptRow, 'chapter_summary_json'> & {
  delta: number | null;
  resultHref: string;
  retakeHref: string | null;
};

function toClientAttempt(row: AttemptRow & { delta: number | null }, examSlug: string | undefined): ClientAttempt {
  const fallbackSlug = row.mock_tests.slug.includes('rrb-ntpc-undergraduate')
    ? 'rrb-ntpc-undergraduate'
    : row.mock_tests.slug.includes('rrb-ntpc-graduate')
      ? 'rrb-ntpc-graduate'
      : '';
  const resolvedExamSlug = examSlug || fallbackSlug;
  return {
    id: row.id,
    test_id: row.test_id,
    score: row.score,
    accuracy: row.accuracy,
    correct: row.correct,
    wrong: row.wrong,
    unattempted: row.unattempted,
    submitted_at: row.submitted_at,
    mock_tests: row.mock_tests,
    delta: row.delta,
    resultHref: reportPath(row.id),
    retakeHref: resolvedExamSlug
      ? testPath({ examSlug: resolvedExamSlug, slug: row.mock_tests.slug, kind: row.mock_tests.kind })
      : null,
  };
}

function sectionLabels(rows: readonly AttemptRow[], catalog: DashboardCatalogData) {
  const perExamSection = new Map<string, { code: string; nameEn: string; nameHi: string; attempted: number }>();
  for (const row of rows) {
    for (const entry of row.chapter_summary_json) {
      const label = catalog.sectionsByExam.get(row.mock_tests.exam_id)?.get(entry.sectionCode);
      if (!label) continue;
      const key = `${row.mock_tests.exam_id}:${entry.sectionCode}`;
      const current = perExamSection.get(key);
      if (current) current.attempted += entry.attempted;
      else perExamSection.set(key, { code: entry.sectionCode, ...label, attempted: entry.attempted });
    }
  }
  // One row per section code; when two exams define the same code differently,
  // the exam with the most practised questions supplies the label.
  const bestByCode = new Map<string, { nameEn: string; nameHi: string; attempted: number }>();
  for (const entry of perExamSection.values()) {
    const current = bestByCode.get(entry.code);
    if (!current || entry.attempted > current.attempted) bestByCode.set(entry.code, entry);
  }
  return bestByCode;
}

function subjectRows(rows: readonly AttemptRow[], catalog: DashboardCatalogData): ProgressSubject[] {
  const labels = sectionLabels(rows, catalog);
  return subjectAccuracy(
    rows.flatMap((row) =>
      row.chapter_summary_json.map((entry) => ({
        sectionCode: entry.sectionCode,
        right: entry.right,
        attempted: entry.attempted,
      })),
    ),
  )
    .sort((a, b) => a.sectionCode.localeCompare(b.sectionCode) || b.attempted - a.attempted)
    .map((row) => {
      const label = labels.get(row.sectionCode);
      return {
        code: row.sectionCode,
        nameEn: label?.nameEn ?? null,
        nameHi: label?.nameHi ?? null,
        right: row.right,
        attempted: row.attempted,
        accuracy: row.accuracy,
      };
    });
}

async function coverageFor(
  rows: readonly AttemptRow[],
  catalog: DashboardCatalogData,
  profile: ProfileRow,
): Promise<{ targetExam: ProgressTargetExam | null; coverage: ProgressCoverage | null }> {
  const hub = profile.target_exam_slug
    ? EXAM_HUBS.find((exam) => exam.id === profile.target_exam_slug)
    : undefined;
  const targetExam = hub ? { slug: hub.id, name: hub.name } : null;
  let coverage: ProgressCoverage | null = null;
  if (targetExam) {
    const counts = (await getExamPublishedCounts())[targetExam.slug];
    const published = (counts?.mocks ?? 0) + (counts?.shifts ?? 0);
    const attemptedSlugs = rows
      .filter(
        (row) =>
          publicExamSlug(catalog.examSlugById.get(row.mock_tests.exam_id) ?? '', row.mock_tests.slug) ===
          targetExam.slug,
      )
      .map((row) => row.mock_tests.slug);
    const percent = coveragePercent(attemptedSlugs, published);
    if (percent !== null) {
      coverage = {
        attempted: new Set(attemptedSlugs.map(baseTestSlug)).size,
        published,
        percent,
      };
    }
  }
  return { targetExam, coverage };
}

async function readRows<T>(
  schema: z.ZodType<T>,
  query: (start: number, end: number) => PromiseLike<{ data: unknown; error: unknown }>,
) {
  const rows: T[] = [];
  for (;;) {
    const { data, error } = await query(rows.length, rows.length + 499);
    if (error) throw new Error('Dashboard query failed');
    const batch = z.array(schema).parse(data);
    rows.push(...batch);
    if (batch.length < 500) return rows;
  }
}

export async function loadDashboard(view: DashboardView, rawTab?: string | string[]) {
  const auth = await requireUser();
  const viewHref =
    view === 'progress'
      ? progressTabHref(resolveProgressTab(rawTab))
      : view === 'profile'
        ? profileTabHref(resolveProfileTab(rawTab, 'profile'), ROUTES.dashboardProfile, 'profile')
        : view === 'settings'
          ? profileTabHref(
              resolveProfileTab(rawTab, 'exam-preferences'),
              ROUTES.settings,
              'exam-preferences',
            )
          : DASHBOARD_VIEW_ROUTES[view];
  if (!auth.ok) redirect(ROUTES.login + '?next=' + encodeURIComponent(viewHref));
  const { supabase, user } = auth;
  const { data, error } = await supabase
    .from('profiles')
    .select(
      'display_name,state,category,target_exam_slug,preferred_lang,part_d_choice,created_at,role',
    )
    .eq('id', user.id)
    .single();
  if (error) throw new Error('Profile unavailable');
  const profile = profileRowSchema.parse(data);
  const readAttempts = () =>
    readRows(attempt, (start, end) =>
      supabase
        .from('test_attempts')
        .select(
          'id,test_id,score,accuracy,correct,wrong,unattempted,submitted_at,chapter_summary_json,mock_tests!inner(slug,title_en,title_hi,total_marks,exam_id,kind)',
        )
        .eq('user_id', user.id)
        .order('submitted_at', { ascending: false })
        .order('attempt_no', { ascending: false })
        .order('id')
        .range(start, end),
    );
  switch (view) {
    case 'profile':
    case 'settings': {
      const defaultTab: ProfileTab = view === 'profile' ? 'profile' : 'exam-preferences';
      const tab = resolveProfileTab(rawTab, defaultTab);
      const { count, error: countError } = await supabase
        .from('test_attempts')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', user.id);
      if (countError) throw new Error('Attempt count unavailable');
      return { view, profile, tab, attemptCount: count ?? 0, email: user.email ?? null } as const;
    }
    case 'tests': {
      const rows = await readAttempts();
      const catalog = await loadDashboardCatalog();
      return {
        view,
        profile,
        attempts: compareAttempts(rows).map((row) =>
          toClientAttempt(row, catalog.examSlugById.get(row.mock_tests.exam_id)),
        ),
      } as const;
    }
    case 'dashboard': {
      const rows = await readAttempts();
      const catalog = await loadDashboardCatalog();
      const now = new Date().toISOString();
      const days = rows.map((row) => istDate(row.submitted_at));
      const cutoff = Date.now() - 7 * 86_400_000;
      const subjects = subjectRows(rows, catalog);
      const { targetExam, coverage } = await coverageFor(rows, catalog, profile);

      return {
        view,
        profile,
        count: rows.length,
        today: (() => {
          const today = new Date();
          const format = (locale: string) =>
            new Intl.DateTimeFormat(locale, {
              weekday: 'short',
              day: 'numeric',
              month: 'short',
              timeZone: 'Asia/Kolkata',
            }).format(today);
          return { iso: istDate(today.toISOString()), labelEn: format('en-IN'), labelHi: format('hi-IN') };
        })(),
        accuracy: rows.length
          ? Math.round(rows.reduce((sum, row) => sum + row.accuracy, 0) / rows.length)
          : null,
        questionsPractised: rows.reduce(
          (sum, row) => sum + row.chapter_summary_json.reduce((inner, entry) => inner + entry.attempted, 0),
          0,
        ),
        avgAccuracy: averageAccuracy(
          rows.map((row) => row.accuracy),
          10,
        ),
        bestAccuracy: rows.length ? Math.round(Math.max(...rows.map((row) => row.accuracy))) : null,
        streak: studyStreak(days, now),
        bestStreak: bestStreak(days),
        thisWeek: rows.filter((row) => new Date(row.submitted_at).getTime() >= cutoff).length,
        subjects,
        coverage,
        targetExam,
        attempts: compareAttempts(rows)
          .slice(0, 20)
          .map((row) => toClientAttempt(row, catalog.examSlugById.get(row.mock_tests.exam_id))),
      } as const;
    }
    case 'progress': {
      const tab = resolveProgressTab(rawTab);
      switch (tab) {
        case 'overview': {
          const rows = await readAttempts();
          const catalog = await loadDashboardCatalog();
          const accuracies = rows.map((row) => row.accuracy);
          const subjects = subjectRows(rows, catalog);
          const { targetExam, coverage } = await coverageFor(rows, catalog, profile);
          const metrics: ProgressMetrics = {
            count: rows.length,
            avgAccuracy: averageAccuracy(accuracies, accuracies.length),
            bestAccuracy: accuracies.length ? Math.round(Math.max(...accuracies) * 10) / 10 : null,
            improvement: accuracyImprovement(rows.slice().reverse().map((row) => row.accuracy)),
          };
          const trend: ProgressTrendPoint[] = rows
            .slice(0, 10)
            .reverse()
            .map((row) => ({
              id: row.id,
              accuracy: row.accuracy,
              titleEn: row.mock_tests.title_en,
              titleHi: row.mock_tests.title_hi,
              submittedAt: row.submitted_at,
            }));
          return {
            view,
            profile,
            tab: 'overview',
            metrics,
            trend,
            subjects,
            overall: overallAccuracy(subjects),
            targetExam,
            coverage,
          } as const;
        }
        case 'subject-wise': {
          const rows = await readAttempts();
          const catalog = await loadDashboardCatalog();
          const chapterRows = await readRows(chapter, (start, end) =>
            supabase
              .from('user_chapter_stats')
              .select('chapter_id,attempted,correct,wrong,unattempted,chapters!inner(name_en,name_hi)')
              .eq('user_id', user.id)
              .gte('attempted', 5)
              .order('chapter_id')
              .range(start, end),
          );
          return {
            view,
            profile,
            tab,
            subjects: subjectRows(rows, catalog),
            chapters: rankChapters(chapterRows),
          } as const;
        }
        case 'test-history': {
          const rows = await readAttempts();
          const catalog = await loadDashboardCatalog();
          return {
            view,
            profile,
            tab,
            attempts: compareAttempts(rows).map((row) =>
              toClientAttempt(row, catalog.examSlugById.get(row.mock_tests.exam_id)),
            ),
          } as const;
        }
        case 'time-analysis': {
          const rows = await readRows(timeAttempt, (start, end) =>
            supabase
              .from('test_attempts')
              .select('id,time_taken_sec,responses_json,submitted_at,mock_tests!inner(title_en,title_hi)')
              .eq('user_id', user.id)
              .order('submitted_at', { ascending: false })
              .order('attempt_no', { ascending: false })
              .order('id')
              .range(start, end),
          );
          const times = rows.flatMap((row) => Object.values(row.responses_json).map((entry) => entry.t));
          const totalTimeSec = rows.reduce((sum, row) => sum + row.time_taken_sec, 0);
          const summary: TimeSummary = {
            totalTimeSec,
            avgPerTestSec: rows.length ? totalTimeSec / rows.length : null,
            avgPerQuestionSec: times.length
              ? times.reduce((sum, value) => sum + value, 0) / times.length
              : null,
            totalQuestions: times.length,
          };
          const perAttempt: TimeAttempt[] = rows.slice(0, 10).map((row) => {
            const entries = Object.values(row.responses_json);
            return {
              id: row.id,
              titleEn: row.mock_tests.title_en,
              titleHi: row.mock_tests.title_hi,
              submittedAt: row.submitted_at,
              timeTakenSec: row.time_taken_sec,
              questionCount: entries.length,
              avgSecPerQuestion: entries.length
                ? entries.reduce((sum, entry) => sum + entry.t, 0) / entries.length
                : null,
            };
          });
          const pace: PaceBucket[] = paceBuckets(times);
          return { view, profile, tab, summary, perAttempt, pace } as const;
        }
      }
    }
    case 'bookmarks': {
      const rows = await readRows(bookmark, (start, end) =>
        supabase
          .from('user_bookmarks')
          .select('question_id,note')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false })
          .order('id')
          .range(start, end),
      );
      // Questions have no client read policy. Only project public content for RLS-selected IDs.
      const { content, papers } = rows.length
        ? await withDb(async (db) => {
            const ids = rows.map((row) => row.question_id);
            // Sequential queries: max:1 Supavisor connections must not pipeline.
            const questionRows = await db
              .select({
                id: questions.id,
                textEn: questions.textEn,
                textHi: questions.textHi,
                passageEn: questions.passageEn,
                passageHi: questions.passageHi,
                optionsEn: questions.optionsEn,
                optionsHi: questions.optionsHi,
                imageUrl: questions.imageUrl,
              })
              .from(questions)
              .where(and(eq(questions.status, 'published'), inArray(questions.id, ids)));
            const paperRows = await db
              .select({
                questionId: mockTestQuestions.questionId,
                kind: mockTests.kind,
                testSlug: mockTests.slug,
                position: mockTestQuestions.position,
                sectionCode: examSections.code,
                sectionNameEn: examSections.nameEn,
                sectionNameHi: examSections.nameHi,
                testTitleEn: mockTests.titleEn,
                testTitleHi: mockTests.titleHi,
              })
              .from(mockTestQuestions)
              .innerJoin(mockTests, eq(mockTestQuestions.testId, mockTests.id))
              .innerJoin(examSections, eq(mockTestQuestions.sectionId, examSections.id))
              .where(and(eq(mockTests.isPublished, true), inArray(mockTestQuestions.questionId, ids)));
            return { content: questionRows, papers: paperRows };
          })
        : { content: [], papers: [] };
      const pickedPapers = pickBookmarkPapers(papers);
      const byId = new Map<string, BookmarkQuestion>(content.map((question) => [question.id, question]));
      const bookmarks: ClientBookmark[] = rows.map((row) => {
        const link = pickedPapers.get(row.question_id);
        const paper: BookmarkPaper | null = link
          ? {
              qNo: link.position,
              subjectCode: link.sectionCode,
              subjectNameEn: link.sectionNameEn,
              subjectNameHi: link.sectionNameHi,
              testSlug: link.testSlug,
              testTitleEn: link.testTitleEn,
              testTitleHi: link.testTitleHi,
            }
          : null;
        return {
          question_id: row.question_id,
          note: row.note,
          question: byId.get(row.question_id) ?? null,
          paper,
        };
      });
      return { view, profile, bookmarks } as const;
    }
  }
}
export type DashboardData = Awaited<ReturnType<typeof loadDashboard>> | DashboardReportData;
