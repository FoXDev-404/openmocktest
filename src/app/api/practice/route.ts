import { and, eq, asc, count, sql, lte } from 'drizzle-orm';
import { unstable_cache } from 'next/cache';
import { hasDatabaseConfig } from '@/db';
import { exams, mockTests, typingPassages } from '@/db/schema';
import { ok, fail, withDb, NO_STORE_HEADERS } from '@/server/http';
import { readPublicKvJson, writePublicKvJson } from '@/server/public-paper-cache';
import type { PracticeData } from '@/lib/practice';

const PRACTICE_KV_KEY = 'practice:v1';

const readPractice = unstable_cache(
  async (): Promise<PracticeData> =>
    withDb(async (db) => {
      const countsQuery = db
        .select({ slug: exams.slug, kind: mockTests.kind, total: count() })
        .from(mockTests)
        .innerJoin(exams, eq(exams.id, mockTests.examId))
        .where(and(eq(exams.isActive, true), eq(mockTests.isPublished, true)))
        .groupBy(exams.slug, mockTests.kind);
      const passageQuery = db
        .select({ id: typingPassages.id, text: typingPassages.text })
        .from(typingPassages)
        .where(
          and(
            eq(typingPassages.lang, 'en'),
            sql`length(trim(${typingPassages.text})) > 0`,
            lte(sql`length(${typingPassages.text})`, 2000),
          ),
        )
        .orderBy(asc(typingPassages.difficulty), asc(typingPassages.id))
        .limit(1);
      const rows = await countsQuery;
      const [passage] = await passageQuery;
      const counts: PracticeData['counts'] = Object.create(null);
      for (const row of rows) {
        const entry = (counts[row.slug] ??= { mocks: 0, pyqs: 0 });
        entry[row.kind.startsWith('pyq') ? 'pyqs' : 'mocks'] += row.total;
      }
      return { counts, passage: passage ?? null };
    }),
  ['home-practice'],
  { tags: ['catalog'], revalidate: 3600 },
);

export async function GET() {
  try {
    if (!hasDatabaseConfig()) {
      return ok({ counts: {}, passage: null }, {
        headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=60' },
      });
    }
    const cached = await readPublicKvJson<PracticeData>(PRACTICE_KV_KEY);
    if (cached) {
      return ok(cached, {
        headers: {
          'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=60',
          'X-Practice-Source': 'kv',
        },
      });
    }
    const data = await readPractice();
    await writePublicKvJson(PRACTICE_KV_KEY, data, 300);
    return ok(data, {
      headers: {
        'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=60',
        'X-Practice-Source': 'database',
      },
    });
  } catch {
    return fail(503, 'PRACTICE_UNAVAILABLE', 'Practice data is unavailable.', NO_STORE_HEADERS);
  }
}
