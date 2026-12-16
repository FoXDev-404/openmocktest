import 'server-only';
import { redirect } from 'next/navigation';
import { and, eq, inArray } from 'drizzle-orm';
import { z } from 'zod';
import { questions } from '@/db/schema';
import { EXAM_HUBS } from '@/config/exams';
import { ROUTES, resultPath, testPath } from '@/config/routes';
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
import { requireUser } from './auth';
import { getExamPublishedCounts } from './catalog';
import { loadDashboardCatalog } from './dashboard-catalog';
import { withDb } from './http';
import { profilePatchSchema } from './user-data';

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
  wrong: z.number(),
  unattempted: z.number(),
  chapters: z.object({ name_en: z.string(), name_hi: z.string() }),
});
const bookmark = z.object({ question_id: z.string(), note: z.string().nullable() });

export const DASHBOARD_VIEW_ROUTES = {
  dashboard: ROUTES.dashboard,
  tests: ROUTES.dashboardTests,
  weakChapters: ROUTES.weakChapters,
  bookmarks: ROUTES.bookmarks,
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
    resultHref: resultPath(row.mock_tests.slug) + '?attempt=' + encodeURIComponent(row.id),
    retakeHref: resolvedExamSlug
      ? testPath({ examSlug: resolvedExamSlug, slug: row.mock_tests.slug, kind: row.mock_tests.kind })
      : null,
  };
}

function sectionLabels(rows: readonly AttemptRow[], catalog: Awaited<ReturnType<typeof loadDashboardCatalog>>) {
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

export async function loadDashboard(view: DashboardView) {
  const auth = await requireUser();
  if (!auth.ok) redirect(ROUTES.login + '?next=' + encodeURIComponent(DASHBOARD_VIEW_ROUTES[view]));
  const { supabase, user } = auth;
  const { data, error } = await supabase
    .from('profiles')
    .select('display_name,state,category,target_exam_slug,preferred_lang,part_d_choice')
    .eq('id', user.id)
    .single();
  if (error) throw new Error('Profile unavailable');
  const profile = profilePatchSchema.parse(data);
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
    case 'settings':
      return { view, profile } as const;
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
      const labels = sectionLabels(rows, catalog);
      const subjects = subjectAccuracy(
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
            attempted: row.attempted,
            accuracy: row.accuracy,
          };
        });

      const hub = profile.target_exam_slug
        ? EXAM_HUBS.find((exam) => exam.id === profile.target_exam_slug)
        : undefined;
      const targetExam = hub ? { slug: hub.id, name: hub.name } : null;
      let coverage: { attempted: number; published: number; percent: number } | null = null;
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
    case 'weakChapters': {
      const rows = await readRows(chapter, (start, end) =>
        supabase
          .from('user_chapter_stats')
          .select('chapter_id,attempted,wrong,unattempted,chapters!inner(name_en,name_hi)')
          .eq('user_id', user.id)
          .gte('attempted', 5)
          .order('chapter_id')
          .range(start, end),
      );
      return { view, profile, chapters: rankChapters(rows) } as const;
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
      const content = rows.length
        ? await withDb((db) =>
            db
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
              .where(
                and(
                  eq(questions.status, 'published'),
                  inArray(
                    questions.id,
                    rows.map((row) => row.question_id),
                  ),
                ),
              ),
          )
        : [];
      const byId = new Map(content.map((q) => [q.id, q]));
      return {
        view,
        profile,
        bookmarks: rows.map((row) => ({ ...row, question: byId.get(row.question_id) })),
      } as const;
    }
  }
}
export type DashboardData = Awaited<ReturnType<typeof loadDashboard>>;
