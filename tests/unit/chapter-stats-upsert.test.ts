import { drizzle } from 'drizzle-orm/postgres-js';
import type postgres from 'postgres';
import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import type { DbClient } from '@/db/client';
import * as schema from '@/db/schema';
import {
  paperStarts,
  profiles,
  scoreHistogram,
  testAttempts,
  userChapterStats,
} from '@/db/schema';
import {
  submitUserAttempt,
  syncUserAttempt,
  upsertChapterStats,
} from '@/server/attempts';
import type { PaperSnapshot } from '@/server/paper-versions';
import type { ChapterSummary } from '@/types/domain';

const USER_ID = '10000000-0000-4000-8000-000000000001';
const TEST_ID = '20000000-0000-4000-8000-000000000001';
const VERSION_ID = '30000000-0000-4000-8000-000000000001';
const TEST_SLUG = 'ssc-cgl-30-chapter-batch-test';

function chapterUuid(index: number): string {
  return `50000000-0000-4000-8000-${String(index).padStart(12, '0')}`;
}

function questionUuid(index: number): string {
  return `60000000-0000-4000-8000-${String(index).padStart(12, '0')}`;
}

function makeChapterSummary(
  index: number,
  overrides: Partial<ChapterSummary> = {},
): ChapterSummary {
  const attempted = overrides.attempted ?? 2;
  const right = overrides.right ?? 1;
  const wrong = overrides.wrong ?? 1;
  const unattempted = overrides.unattempted ?? 1;
  return {
    chapterId: overrides.chapterId ?? chapterUuid(index),
    chapterSlug: `chapter-${index}`,
    nameEn: `Chapter ${index}`,
    nameHi: `अध्याय ${index}`,
    sectionCode: 'A',
    total: attempted + unattempted,
    attempted,
    right,
    wrong,
    unattempted,
    maxMarks: (attempted + unattempted) * 2,
    netMarks: right * 2 - wrong * 0.5,
    accuracy: attempted > 0 ? Math.round((right * 10_000) / attempted) / 100 : 0,
    status: 'average',
    ...overrides,
  };
}

function createDrizzleQueryRecorder() {
  const queries: Array<{ sql: string; params: unknown[] }> = [];
  const fakePg = {
    options: { parsers: {}, serializers: {} },
    unsafe(query: string, params: unknown[] = []) {
      queries.push({ sql: query, params });
      const rows = Object.assign([], { count: 0 });
      return Object.assign(Promise.resolve(rows), {
        values: () => Promise.resolve(rows),
      });
    },
  } as unknown as postgres.Sql;

  const db = drizzle(fakePg, { schema });
  return { db, queries };
}

function buildMultiChapterSnapshot(chapterIndices: readonly number[]): PaperSnapshot {
  const chapters = chapterIndices.map((i) => ({
    id: chapterUuid(i),
    slug: `ch-${i}`,
    nameEn: `Chapter ${i}`,
    nameHi: `अध्याय ${i}`,
  }));

  const questions = chapterIndices.map((i) => ({
    id: questionUuid(i),
    externalId: `q-${i}`,
    sectionCode: 'A',
    textEn: `Question ${i}`,
    textHi: null,
    optionsEn: ['A', 'B', 'C', 'D'],
    optionsHi: null,
    passageEn: null,
    passageHi: null,
    imageUrl: null,
    partDVariant: null,
    correctIndex: 0 as const,
    explanationEn: null,
    explanationHi: null,
    chapterId: chapterUuid(i),
    chapterSlug: `ch-${i}`,
    chapterNameEn: `Chapter ${i}`,
    chapterNameHi: `अध्याय ${i}`,
    links: null,
  }));

  return {
    testId: TEST_ID,
    testSlug: TEST_SLUG,
    durationSec: 3600,
    totalMarks: questions.length * 2,
    marksCorrect: 2,
    marksWrong: 0.5,
    cutoff: null,
    chapterLinks: null,
    chapters,
    questions,
    metadata: {
      slug: TEST_SLUG,
      setSlug: 'batch-set',
      examSlug: 'ssc-cgl',
      language: 'en',
      examNameEn: 'SSC CGL',
      examNameHi: 'एसएससी सीजीएल',
      titleEn: 'Batch Test',
      titleHi: 'बैच टेस्ट',
      kind: 'full',
      durationSec: 3600,
      totalQuestions: questions.length,
      totalMarks: String(questions.length * 2),
      marksCorrect: '2.00',
      marksWrong: '0.50',
      cutoffJson: null,
      youtubeUrl: null,
      sourceLabel: null,
      startsAt: null,
    },
    sections: [
      {
        code: 'A',
        subjectKey: 'reasoning',
        nameEn: 'Part A',
        nameHi: 'भाग A',
        topicsEn: 'All',
        topicsHi: 'सभी',
        questionCount: questions.length,
        sortOrder: 0,
      },
    ],
    editorManaged: false,
  };
}

type StoredChapterStat = {
  userId: string;
  chapterId: string;
  attempted: number;
  correct: number;
  wrong: number;
  unattempted: number;
  updatedAt: Date;
};

type StoredAttempt = {
  id: string;
  userId: string;
  testId: string;
  clientAttemptUid: string;
  responses: Record<string, { sel: 0 | 1 | 2 | 3 | null; t: number; m: boolean }>;
  partD: 'hindi' | 'english' | null;
  score: string;
  elapsed: number;
  attemptNo: number;
  submittedAt: Date;
};

function createInMemoryAttemptDb(snapshotsByUid: Map<string, PaperSnapshot>) {
  const attemptsByKey = new Map<string, StoredAttempt>();
  const chapterStats = new Map<string, StoredChapterStat>();
  let chapterStatsInsertCount = 0;
  let lastSnapshotUid = '';
  let attemptSeq = 0;

  const makeExecutor = () => ({
    select: () => ({
      from: (table: unknown) => {
        if (table === paperStarts) {
          return {
            innerJoin: () => ({
              where: async () => {
                const snapshot = snapshotsByUid.get(lastSnapshotUid);
                return snapshot ? [{ versionId: VERSION_ID, snapshot }] : [];
              },
            }),
          };
        }
        if (table === profiles) {
          return {
            where: () => ({
              for: async () => [{ id: USER_ID }],
            }),
          };
        }
        if (table === testAttempts) {
          return {
            where: async () => {
              const existing = attemptsByKey.get(`${USER_ID}:${lastSnapshotUid}`);
              if (existing) {
                return [
                  {
                    maxNo: attemptSeq,
                    id: existing.id,
                    testId: existing.testId,
                    responses: existing.responses,
                    partD: existing.partD,
                    score: existing.score,
                    elapsed: existing.elapsed,
                    attemptNo: existing.attemptNo,
                    submittedAt: existing.submittedAt,
                  },
                ];
              }
              return [{ maxNo: attemptSeq }];
            },
          };
        }
        if (table === scoreHistogram) {
          return {
            where: async () => [{ bucket: 0, count: 1 }],
          };
        }
        throw new Error('Unexpected select table in test double');
      },
    }),
    insert: (table: unknown) => ({
      values: (vals: unknown) => {
        if (table === testAttempts) {
          const row = vals as {
            userId: string;
            testId: string;
            clientAttemptUid: string;
            responsesJson: Record<string, { sel: 0 | 1 | 2 | 3 | null; t: number; m: boolean }>;
            partD: 'hindi' | 'english' | null;
            score: string;
            timeTakenSec: number;
            attemptNo: number;
            submittedAt: Date;
          };
          return {
            onConflictDoNothing: () => ({
              returning: async () => {
                const key = `${row.userId}:${row.clientAttemptUid}`;
                if (attemptsByKey.has(key)) return [];
                attemptSeq += 1;
                const stored: StoredAttempt = {
                  id: `70000000-0000-4000-8000-${String(attemptSeq).padStart(12, '0')}`,
                  userId: row.userId,
                  testId: row.testId,
                  clientAttemptUid: row.clientAttemptUid,
                  responses: row.responsesJson,
                  partD: row.partD,
                  score: row.score,
                  elapsed: row.timeTakenSec,
                  attemptNo: row.attemptNo,
                  submittedAt: row.submittedAt,
                };
                attemptsByKey.set(key, stored);
                return [
                  {
                    id: stored.id,
                    attemptNo: stored.attemptNo,
                    submittedAt: stored.submittedAt,
                  },
                ];
              },
            }),
          };
        }
        if (table === userChapterStats) {
          return {
            onConflictDoUpdate: async () => {
              chapterStatsInsertCount += 1;
              const rows = (Array.isArray(vals) ? vals : [vals]) as StoredChapterStat[];
              const seenInBatch = new Set<string>();
              for (const row of rows) {
                const key = `${row.userId}:${row.chapterId}`;
                if (seenInBatch.has(key)) {
                  throw new Error(
                    'ERROR 21000: ON CONFLICT DO UPDATE command cannot affect row a second time',
                  );
                }
                seenInBatch.add(key);
                const prev = chapterStats.get(key);
                if (prev) {
                  chapterStats.set(key, {
                    userId: row.userId,
                    chapterId: row.chapterId,
                    attempted: prev.attempted + row.attempted,
                    correct: prev.correct + row.correct,
                    wrong: prev.wrong + row.wrong,
                    unattempted: prev.unattempted + row.unattempted,
                    updatedAt: row.updatedAt,
                  });
                } else {
                  chapterStats.set(key, { ...row });
                }
              }
              return [];
            },
          };
        }
        throw new Error('Unexpected insert table in test double');
      },
    }),
    execute: async () => [],
    transaction: async <T>(fn: (tx: unknown) => Promise<T>): Promise<T> => fn(makeExecutor()),
  });

  const db = makeExecutor() as unknown as DbClient;
  return {
    db,
    chapterStats,
    setActiveUid(uid: string) {
      lastSnapshotUid = uid;
    },
    getChapterStatsInsertCount() {
      return chapterStatsInsertCount;
    },
    resetChapterStatsInsertCount() {
      chapterStatsInsertCount = 0;
    },
  };
}

describe('upsertChapterStats batching', () => {
  it('executes zero queries when summaries is empty', async () => {
    const { db, queries } = createDrizzleQueryRecorder();

    await upsertChapterStats(db, USER_ID, [], new Date('2026-01-01T00:00:00.000Z'));

    expect(queries).toHaveLength(0);
  });

  it('executes exactly one multi-row INSERT ... ON CONFLICT DO UPDATE for 30 chapters', async () => {
    const { db, queries } = createDrizzleQueryRecorder();
    const now = new Date('2026-01-01T00:00:00.000Z');
    const summaries = Array.from({ length: 30 }, (_, i) => makeChapterSummary(i + 1));

    await upsertChapterStats(db, USER_ID, summaries, now);

    // Regression assertion: fails immediately if per-chapter looping is restored.
    expect(queries).toHaveLength(1);
    const query = queries[0];
    expect(query).toBeDefined();
    if (!query) return;

    const normalizedSql = query.sql.replace(/\s+/g, ' ').toLowerCase();
    expect(normalizedSql).toContain('insert into "user_chapter_stats"');
    expect(normalizedSql).toContain('on conflict ("user_id","chapter_id") do update set');
    expect(normalizedSql).toContain('"user_chapter_stats"."attempted" + excluded.attempted');
    expect(normalizedSql).toContain('"user_chapter_stats"."correct" + excluded.correct');
    expect(normalizedSql).toContain('"user_chapter_stats"."wrong" + excluded.wrong');
    expect(normalizedSql).toContain('"user_chapter_stats"."unattempted" + excluded.unattempted');
    expect(normalizedSql).toContain('"updated_at" = excluded.updated_at');
    // 30 rows * 7 columns = 210 bound parameters in one statement.
    expect(query.params).toHaveLength(30 * 7);
  });

  it('deduplicates duplicate chapterId entries in memory before issuing the single upsert', async () => {
    const { db, queries } = createDrizzleQueryRecorder();
    const now = new Date('2026-01-02T00:00:00.000Z');
    const dupId = chapterUuid(1);
    const otherId = chapterUuid(2);

    await upsertChapterStats(
      db,
      USER_ID,
      [
        makeChapterSummary(1, { chapterId: dupId, attempted: 2, right: 1, wrong: 1, unattempted: 0 }),
        makeChapterSummary(2, { chapterId: otherId, attempted: 1, right: 1, wrong: 0, unattempted: 2 }),
        makeChapterSummary(1, { chapterId: dupId, attempted: 3, right: 2, wrong: 1, unattempted: 1 }),
      ],
      now,
    );

    expect(queries).toHaveLength(1);
    const query = queries[0];
    expect(query).toBeDefined();
    if (!query) return;

    // 2 unique chapters * 7 columns = 14 bound parameters.
    expect(query.params).toHaveLength(2 * 7);
    // First merged row: [userId, dupId, attempted=5, correct=3, wrong=2, unattempted=1, updatedAt]
    expect(query.params.slice(0, 6)).toEqual([USER_ID, dupId, 5, 3, 2, 1]);
    // Second row: [userId, otherId, attempted=1, correct=1, wrong=0, unattempted=2, updatedAt]
    expect(query.params.slice(7, 13)).toEqual([USER_ID, otherId, 1, 1, 0, 2]);
  });

  it('batches chapter stats into 1 query in submitUserAttempt, accumulates on second attempt, and skips on replay', async () => {
    const uid1 = '80000000-0000-4000-8000-000000000001';
    const uid2 = '80000000-0000-4000-8000-000000000002';

    const snap1 = buildMultiChapterSnapshot(Array.from({ length: 30 }, (_, i) => i + 1));
    // Second attempt overlaps chapters 1..30 and introduces chapter 31.
    const snap2 = buildMultiChapterSnapshot(Array.from({ length: 31 }, (_, i) => i + 1));

    const snapshots = new Map<string, PaperSnapshot>([
      [uid1, snap1],
      [uid2, snap2],
    ]);
    const harness = createInMemoryAttemptDb(snapshots);

    const firstResponses: Record<string, { sel: 0 | 1 | 2 | 3 | null; t: number; m: boolean }> = {};
    for (let i = 1; i <= 30; i++) {
      firstResponses[questionUuid(i)] = { sel: i % 2 === 0 ? 0 : 1, t: 5, m: false };
    }

    harness.setActiveUid(uid1);
    const first = await submitUserAttempt(
      USER_ID,
      {
        testSlug: TEST_SLUG,
        lang: 'en',
        partD: null,
        responses: firstResponses,
        timeTakenSec: 150,
        clientAttemptUid: uid1,
      },
      harness.db,
    );

    expect(first.ok).toBe(true);
    expect(harness.getChapterStatsInsertCount()).toBe(1);
    expect(harness.chapterStats.size).toBe(30);
    expect(harness.chapterStats.get(`${USER_ID}:${chapterUuid(1)}`)).toMatchObject({
      attempted: 1,
      correct: 0,
      wrong: 1,
      unattempted: 0,
    });
    expect(harness.chapterStats.get(`${USER_ID}:${chapterUuid(2)}`)).toMatchObject({
      attempted: 1,
      correct: 1,
      wrong: 0,
      unattempted: 0,
    });

    // Replay same clientAttemptUid -> 0 chapter stats queries and stats unchanged.
    harness.resetChapterStatsInsertCount();
    const replay = await submitUserAttempt(
      USER_ID,
      {
        testSlug: TEST_SLUG,
        lang: 'en',
        partD: null,
        responses: firstResponses,
        timeTakenSec: 150,
        clientAttemptUid: uid1,
      },
      harness.db,
    );
    expect(replay.ok).toBe(true);
    expect(harness.getChapterStatsInsertCount()).toBe(0);
    expect(harness.chapterStats.get(`${USER_ID}:${chapterUuid(2)}`)).toMatchObject({
      attempted: 1,
      correct: 1,
      wrong: 0,
      unattempted: 0,
    });

    // Second attempt with existing + newly seen chapter 31 -> 1 query, accumulated counts.
    harness.resetChapterStatsInsertCount();
    harness.setActiveUid(uid2);
    const secondResponses: Record<string, { sel: 0 | 1 | 2 | 3 | null; t: number; m: boolean }> = {};
    for (let i = 1; i <= 31; i++) {
      secondResponses[questionUuid(i)] = { sel: i === 31 ? null : 0, t: 4, m: false };
    }
    const second = await submitUserAttempt(
      USER_ID,
      {
        testSlug: TEST_SLUG,
        lang: 'en',
        partD: null,
        responses: secondResponses,
        timeTakenSec: 120,
        clientAttemptUid: uid2,
      },
      harness.db,
    );
    expect(second.ok).toBe(true);
    expect(harness.getChapterStatsInsertCount()).toBe(1);
    expect(harness.chapterStats.size).toBe(31);
    expect(harness.chapterStats.get(`${USER_ID}:${chapterUuid(1)}`)).toMatchObject({
      attempted: 2,
      correct: 1,
      wrong: 1,
      unattempted: 0,
    });
    expect(harness.chapterStats.get(`${USER_ID}:${chapterUuid(31)}`)).toMatchObject({
      attempted: 0,
      correct: 0,
      wrong: 0,
      unattempted: 1,
    });
  });

  it('batches chapter stats into 1 query in syncUserAttempt and skips on duplicate sync', async () => {
    const uid = '80000000-0000-4000-8000-000000000003';
    const snap = buildMultiChapterSnapshot(Array.from({ length: 30 }, (_, i) => i + 1));
    const harness = createInMemoryAttemptDb(new Map([[uid, snap]]));
    const responses: Record<string, { sel: 0 | 1 | 2 | 3 | null; t: number; m: boolean }> = {};
    for (let i = 1; i <= 30; i++) {
      responses[questionUuid(i)] = { sel: 0, t: 3, m: false };
    }

    harness.setActiveUid(uid);
    const first = await syncUserAttempt(
      USER_ID,
      {
        testSlug: TEST_SLUG,
        lang: 'hi',
        partD: null,
        responses,
        timeTakenSec: 90,
        clientAttemptUid: uid,
        submittedAt: new Date().toISOString(),
      },
      harness.db,
    );
    expect(first).toMatchObject({ ok: true, data: { synced: true } });
    expect(harness.getChapterStatsInsertCount()).toBe(1);
    expect(harness.chapterStats.size).toBe(30);

    harness.resetChapterStatsInsertCount();
    const duplicate = await syncUserAttempt(
      USER_ID,
      {
        testSlug: TEST_SLUG,
        lang: 'hi',
        partD: null,
        responses,
        timeTakenSec: 90,
        clientAttemptUid: uid,
        submittedAt: new Date().toISOString(),
      },
      harness.db,
    );
    expect(duplicate).toMatchObject({ ok: true, data: { synced: false } });
    expect(harness.getChapterStatsInsertCount()).toBe(0);
  });
});
