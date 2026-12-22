import { and, eq } from 'drizzle-orm';
import { unstable_cache } from 'next/cache';
import { hasDatabaseConfig } from '@/db';
import { exams, mockTests } from '@/db/schema';
import { ok, fail, withDb, NO_STORE_HEADERS } from '@/server/http';
import { readPublicKvJson, writePublicKvJson } from '@/server/public-paper-cache';
import type { PracticeData } from '@/lib/practice';

import { livePassage } from '@/server/typing-editor';

const PRACTICE_KV_KEY = 'practice:v4';

const readPractice = unstable_cache(
  async (): Promise<PracticeData> =>
    withDb(async (db) => {
      const countsQuery = db
        .select({ slug: exams.slug, kind: mockTests.kind, testSlug: mockTests.slug })
        .from(mockTests)
        .innerJoin(exams, eq(exams.id, mockTests.examId))
        .where(and(eq(exams.isActive, true), eq(mockTests.isPublished, true)));
      const rows = await countsQuery;
      const passage = await livePassage(db, 'en');
      const passageHi = await livePassage(db, 'hi');
      const counts: PracticeData['counts'] = Object.create(null);
      const uniqueShifts = new Map<string, Set<string>>();
      const uniqueChapters = new Map<string, Set<string>>();
      for (const row of rows) {
        const publicSlug =
          row.slug === 'rrb-ntpc'
            ? row.testSlug.includes('-undergraduate-')
              ? 'rrb-ntpc-undergraduate'
              : 'rrb-ntpc-graduate'
            : row.slug;
        const entry = (counts[publicSlug] ??= {
          mocks: 0,
          pyqs: 0,
          drills: 0,
          shifts: 0,
          uniqueDrills: 0,
        });
        const baseSlug = row.testSlug.replace(/-(en|hi)$/, '');
        if (row.kind === 'pyq_chapter') {
          entry.drills = (entry.drills ?? 0) + 1;
          let set = uniqueChapters.get(publicSlug);
          if (!set) {
            set = new Set<string>();
            uniqueChapters.set(publicSlug, set);
          }
          set.add(baseSlug);
          entry.uniqueDrills = set.size;
        } else if (row.kind.startsWith('pyq')) {
          entry.pyqs += 1;
          let set = uniqueShifts.get(publicSlug);
          if (!set) {
            set = new Set<string>();
            uniqueShifts.set(publicSlug, set);
          }
          set.add(baseSlug);
          entry.shifts = set.size;
        } else {
          entry.mocks += 1;
        }
      }
      return { counts, passage, passageHi };
    }),
  ['home-practice-v4'],
  { tags: ['catalog', 'typing-passages'], revalidate: 3600 },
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
