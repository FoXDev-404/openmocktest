import 'server-only';
import { redirect } from 'next/navigation';
import { and, eq, inArray } from 'drizzle-orm';
import { z } from 'zod';
import { examSections, mockTestQuestions, mockTests, questions } from '@/db/schema';
import { EXAM_HUBS } from '@/config/exams';
import { ROUTES, reportPath, testPath } from '@/config/routes';
import type { DashboardReportData } from './dashboard-report';
import { rankChapters } from '@/lib/dashboard';
import {
  buildHistoryPageHref,
  resolveHistoryCursor,
  type HistoryPagination,
  type RawCursorParams,
} from '@/lib/dashboard-cursor';
import { istDate } from '@/lib/dashboard-metrics';
import {
  PACE_BUCKET_KEYS,
  overallAccuracy,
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

const HISTORY_PAGE_SIZE = 20;

const historyAttemptSchema = z.object({
  id: z.string(),
  test_id: z.string(),
  score: z.number(),
  accuracy: z.number(),
  correct: z.number(),
  wrong: z.number(),
  unattempted: z.number(),
  attempt_no: z.number().int(),
  submitted_at: z.string(),
  delta: z.number().nullable(),
  exam_slug: z.string().nullable().optional(),
  mock_tests: z.object({
    slug: z.string(),
    title_en: z.string(),
    title_hi: z.string(),
    total_marks: z.number().positive(),
    exam_id: z.string(),
    kind: z.enum(['full', 'subject', 'pyq_shift', 'pyq_subject', 'pyq_chapter']),
  }),
});
type HistoryAttemptRow = z.infer<typeof historyAttemptSchema>;

const attemptHistoryRpcSchema = z.object({
  items: z.array(historyAttemptSchema),
  hasNext: z.boolean(),
  hasPrev: z.boolean(),
});

const summarySubjectSchema = z.object({
  code: z.string(),
  nameEn: z.string().nullable(),
  nameHi: z.string().nullable(),
  right: z.number().int(),
  attempted: z.number().int(),
  accuracy: z.number(),
});

const summaryTrendSchema = z.object({
  id: z.string(),
  accuracy: z.number(),
  titleEn: z.string(),
  titleHi: z.string(),
  submittedAt: z.string(),
});

const dashboardSummaryRpcSchema = z.object({
  count: z.number().int(),
  accuracy: z.number().int().nullable(),
  avgAccuracyRecent10: z.number().nullable(),
  avgAccuracyAll: z.number().nullable(),
  bestAccuracyInt: z.number().int().nullable(),
  bestAccuracy: z.number().nullable(),
  questionsPractised: z.number().int(),
  thisWeek: z.number().int(),
  streak: z.number().int(),
  bestStreak: z.number().int(),
  improvement: z.number().nullable(),
  targetExamAttempted: z.number().int(),
  subjects: z.array(summarySubjectSchema),
  trend: z.array(summaryTrendSchema),
});

const timeAnalysisRpcSchema = z.object({
  summary: z.object({
    totalTimeSec: z.number(),
    avgPerTestSec: z.number().nullable(),
    avgPerQuestionSec: z.number().nullable(),
    totalQuestions: z.number().int(),
  }),
  pace: z.array(
    z.object({
      key: z.enum(PACE_BUCKET_KEYS),
      count: z.number().int(),
    }),
  ),
  perAttempt: z.array(
    z.object({
      id: z.string(),
      titleEn: z.string(),
      titleHi: z.string(),
      submittedAt: z.string(),
      timeTakenSec: z.number(),
      questionCount: z.number().int(),
      avgSecPerQuestion: z.number().nullable(),
    }),
  ),
});

const chapter = z.object({
  chapter_id: z.string(),
  attempted: z.number(),
  correct: z.number(),
  wrong: z.number(),
  unattempted: z.number(),
  chapters: z.object({ name_en: z.string(), name_hi: z.string() }),
});
const bookmark = z.object({ question_id: z.string(), note: z.string().nullable() });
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

export const DASHBOARD_VIEW_ROUTES = {
  dashboard: ROUTES.dashboard,
  tests: ROUTES.dashboardTests,
  progress: ROUTES.dashboardProgress,
  bookmarks: ROUTES.bookmarks,
  profile: ROUTES.dashboardProfile,
  settings: ROUTES.settings,
} as const;
export type DashboardView = keyof typeof DASHBOARD_VIEW_ROUTES;

export type ClientAttempt = Omit<HistoryAttemptRow, 'attempt_no' | 'exam_slug'> & {
  delta: number | null;
  resultHref: string;
  retakeHref: string | null;
};

function toClientAttempt(row: HistoryAttemptRow, fallbackExamSlug: string | undefined): ClientAttempt {
  const fallbackSlug = row.mock_tests.slug.includes('rrb-ntpc-undergraduate')
    ? 'rrb-ntpc-undergraduate'
    : row.mock_tests.slug.includes('rrb-ntpc-graduate')
      ? 'rrb-ntpc-graduate'
      : '';
  const resolvedExamSlug = row.exam_slug || fallbackExamSlug || fallbackSlug;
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

function resolveTargetExam(profile: ProfileRow): ProgressTargetExam | null {
  const hub = profile.target_exam_slug
    ? EXAM_HUBS.find((exam) => exam.id === profile.target_exam_slug)
    : undefined;
  return hub ? { slug: hub.id, name: hub.name } : null;
}

async function resolveCoverage(
  targetExam: ProgressTargetExam | null,
  attempted: number,
): Promise<ProgressCoverage | null> {
  if (!targetExam) return null;
  const counts = (await getExamPublishedCounts())[targetExam.slug];
  const published = (counts?.mocks ?? 0) + (counts?.shifts ?? 0);
  if (published <= 0) return null;
  return {
    attempted,
    published,
    percent: Math.round((100 * attempted) / published),
  };
}

function buildPagination(
  baseHref: string,
  items: readonly HistoryAttemptRow[],
  hasPrev: boolean,
  hasNext: boolean,
): HistoryPagination {
  const first = items[0];
  const last = items[items.length - 1];
  return {
    prevHref:
      hasPrev && first
        ? buildHistoryPageHref(baseHref, 'before', {
            submittedAt: first.submitted_at,
            attemptNo: first.attempt_no,
            id: first.id,
          })
        : null,
    nextHref:
      hasNext && last
        ? buildHistoryPageHref(baseHref, 'after', {
            submittedAt: last.submitted_at,
            attemptNo: last.attempt_no,
            id: last.id,
          })
        : null,
  };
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

export async function loadDashboard(
  view: DashboardView,
  rawTab?: string | string[],
  rawCursor?: RawCursorParams,
) {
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

  const readSummary = async (targetExamSlug: string | null, nowIso: string) => {
    const { data: rpcData, error: rpcError } = await supabase.rpc('dashboard_summary', {
      p_target_exam_slug: targetExamSlug,
      p_now: nowIso,
    });
    if (rpcError) throw new Error('Dashboard summary query failed');
    return dashboardSummaryRpcSchema.parse(rpcData);
  };

  const readAttemptHistory = async (cursorParams?: RawCursorParams) => {
    const resolved = resolveHistoryCursor(cursorParams);
    const { data: rpcData, error: rpcError } = await supabase.rpc('dashboard_attempt_history', {
      p_limit: HISTORY_PAGE_SIZE,
      p_direction: resolved?.direction ?? 'after',
      p_cursor_submitted_at: resolved?.cursor.submittedAt ?? null,
      p_cursor_attempt_no: resolved?.cursor.attemptNo ?? null,
      p_cursor_id: resolved?.cursor.id ?? null,
    });
    if (rpcError) throw new Error('Dashboard history query failed');
    return attemptHistoryRpcSchema.parse(rpcData);
  };

  const mapHistoryAttempts = async (items: readonly HistoryAttemptRow[]) => {
    const needsCatalog = items.some((row) => !row.exam_slug);
    const catalog = needsCatalog ? await loadDashboardCatalog() : null;
    return items.map((row) => toClientAttempt(row, catalog?.examSlugById.get(row.mock_tests.exam_id)));
  };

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
      const history = await readAttemptHistory(rawCursor);
      const attempts = await mapHistoryAttempts(history.items);
      return {
        view,
        profile,
        attempts,
        pagination: buildPagination(ROUTES.dashboardTests, history.items, history.hasPrev, history.hasNext),
      } as const;
    }
    case 'dashboard': {
      const now = new Date();
      const nowIso = now.toISOString();
      const targetExam = resolveTargetExam(profile);
      const [summary, history] = await Promise.all([
        readSummary(targetExam?.slug ?? null, nowIso),
        readAttemptHistory(),
      ]);
      const [coverage, attempts] = await Promise.all([
        resolveCoverage(targetExam, summary.targetExamAttempted),
        mapHistoryAttempts(history.items),
      ]);
      const subjects: ProgressSubject[] = summary.subjects;
      const format = (locale: string) =>
        new Intl.DateTimeFormat(locale, {
          weekday: 'short',
          day: 'numeric',
          month: 'short',
          timeZone: 'Asia/Kolkata',
        }).format(now);

      return {
        view,
        profile,
        count: summary.count,
        today: { iso: istDate(nowIso), labelEn: format('en-IN'), labelHi: format('hi-IN') },
        accuracy: summary.accuracy,
        questionsPractised: summary.questionsPractised,
        avgAccuracy: summary.avgAccuracyRecent10,
        bestAccuracy: summary.bestAccuracyInt,
        streak: summary.streak,
        bestStreak: summary.bestStreak,
        thisWeek: summary.thisWeek,
        subjects,
        coverage,
        targetExam,
        attempts,
      } as const;
    }
    case 'progress': {
      const tab = resolveProgressTab(rawTab);
      switch (tab) {
        case 'overview': {
          const targetExam = resolveTargetExam(profile);
          const summary = await readSummary(targetExam?.slug ?? null, new Date().toISOString());
          const coverage = await resolveCoverage(targetExam, summary.targetExamAttempted);
          const subjects: ProgressSubject[] = summary.subjects;
          const metrics: ProgressMetrics = {
            count: summary.count,
            avgAccuracy: summary.avgAccuracyAll,
            bestAccuracy: summary.bestAccuracy,
            improvement: summary.improvement,
          };
          const trend: ProgressTrendPoint[] = summary.trend;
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
          const [summary, chapterRows] = await Promise.all([
            readSummary(null, new Date().toISOString()),
            readRows(chapter, (start, end) =>
              supabase
                .from('user_chapter_stats')
                .select('chapter_id,attempted,correct,wrong,unattempted,chapters!inner(name_en,name_hi)')
                .eq('user_id', user.id)
                .gte('attempted', 5)
                .order('chapter_id')
                .range(start, end),
            ),
          ]);
          return {
            view,
            profile,
            tab,
            subjects: summary.subjects,
            chapters: rankChapters(chapterRows),
          } as const;
        }
        case 'test-history': {
          const history = await readAttemptHistory(rawCursor);
          const attempts = await mapHistoryAttempts(history.items);
          return {
            view,
            profile,
            tab,
            attempts,
            pagination: buildPagination(
              progressTabHref('test-history'),
              history.items,
              history.hasPrev,
              history.hasNext,
            ),
          } as const;
        }
        case 'time-analysis': {
          const { data: rpcData, error: rpcError } = await supabase.rpc('dashboard_time_analysis');
          if (rpcError) throw new Error('Dashboard time analysis query failed');
          const parsed = timeAnalysisRpcSchema.parse(rpcData);
          const summary: TimeSummary = parsed.summary;
          const perAttempt: TimeAttempt[] = parsed.perAttempt;
          const pace: PaceBucket[] = parsed.pace;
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
