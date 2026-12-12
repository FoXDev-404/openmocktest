import 'server-only';
import { redirect } from 'next/navigation';
import { and, eq, inArray } from 'drizzle-orm';
import { z } from 'zod';
import { questions } from '@/db/schema';
import { ROUTES } from '@/config/routes';
import { compareAttempts, rankChapters } from '@/lib/dashboard';
import { requireUser } from './auth';
import { withDb } from './http';
import { profilePatchSchema } from './user-data';

const attempt = z.object({
  id: z.string(),
  test_id: z.string(),
  score: z.number(),
  accuracy: z.number(),
  submitted_at: z.string(),
  mock_tests: z.object({
    slug: z.string(),
    title_en: z.string(),
    title_hi: z.string(),
    total_marks: z.number().positive(),
  }),
});
const chapter = z.object({
  chapter_id: z.string(),
  attempted: z.number(),
  wrong: z.number(),
  unattempted: z.number(),
  chapters: z.object({ name_en: z.string(), name_hi: z.string() }),
});
const bookmark = z.object({ question_id: z.string(), note: z.string().nullable() });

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

export async function loadDashboard(view: 'dashboard' | 'weakChapters' | 'bookmarks' | 'settings') {
  const auth = await requireUser();
  if (!auth.ok) redirect(ROUTES.login + '?next=' + encodeURIComponent(ROUTES[view]));
  const { supabase, user } = auth;
  const { data, error } = await supabase
    .from('profiles')
    .select('display_name,state,category,target_exam_slug,preferred_lang,part_d_choice')
    .eq('id', user.id)
    .single();
  if (error) throw new Error('Profile unavailable');
  const profile = profilePatchSchema.parse(data);
  switch (view) {
    case 'settings':
      return { view, profile } as const;
    case 'dashboard': {
      const rows = await readRows(attempt, (start, end) =>
        supabase
          .from('test_attempts')
          .select(
            'id,test_id,score,accuracy,submitted_at,mock_tests!inner(slug,title_en,title_hi,total_marks)',
          )
          .eq('user_id', user.id)
          .order('submitted_at', { ascending: false })
          .order('attempt_no', { ascending: false })
          .order('id')
          .range(start, end),
      );
      return {
        view,
        profile,
        count: rows.length,
        accuracy: rows.length
          ? Math.round(rows.reduce((sum, row) => sum + row.accuracy, 0) / rows.length)
          : null,
        attempts: compareAttempts(rows).slice(0, 20),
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
