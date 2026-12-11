import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import { createDb, type DbClient } from '@/db/client';
import {
  chapters,
  examSections,
  exams,
  mockTestQuestions,
  mockTests,
  profiles,
  questions,
  scoreHistogram,
  testAttempts,
  userChapterStats,
} from '@/db/schema';
import {
  getUserAttemptById,
  gradeGuestAttempt,
  submitUserAttempt,
  syncUserAttempt,
} from '@/server/attempts';

const testDatabaseUrl = process.env.TEST_DATABASE_URL?.trim();

if (!testDatabaseUrl) {
  console.info('Skipping DB integration tests: set TEST_DATABASE_URL to run tests/integration.');
}

describe.skipIf(!testDatabaseUrl)('attempt grading, submit, and sync integration', () => {
  let db: DbClient;

  const userId = '10000000-0000-4000-8000-000000000001';
  const otherUserId = '10000000-0000-4000-8000-000000000002';
  const testSlug = 'ssc-gd-integration-set';
  let testId = '';
  let q1Id = '';
  let q2Id = '';
  let ch1Id = '';

  beforeAll(async () => {
    if (!testDatabaseUrl) throw new Error('TEST_DATABASE_URL is required.');
    db = createDb(testDatabaseUrl);

    const [{ authUsersReg } = { authUsersReg: null }] = await db.execute<{
      authUsersReg: string | null;
    }>(sql`select to_regclass('auth.users')::text as "authUsersReg"`);
    if (!authUsersReg) {
      await db.execute(sql`create schema if not exists auth`);
      await db.execute(sql`
        create table auth.users (
          id uuid primary key,
          raw_user_meta_data jsonb
        )
      `);
    }

    const [{ tableReg } = { tableReg: null }] = await db.execute<{ tableReg: string | null }>(
      sql`select to_regclass('public.test_attempts')::text as "tableReg"`,
    );
    if (!tableReg) {
      const migrationSql = await readFile(
        path.join(process.cwd(), 'src/db/migrations/0001_init.sql'),
        'utf8',
      );
      for (const statement of migrationSql.split('--> statement-breakpoint')) {
        const trimmed = statement.trim();
        if (trimmed) await db.execute(sql.raw(trimmed));
      }
    }

    await db.execute(sql`
      insert into auth.users (id, raw_user_meta_data)
      values (${userId}::uuid, '{"full_name":"Test Aspirant"}'::jsonb),
             (${otherUserId}::uuid, '{"full_name":"Other Aspirant"}'::jsonb)
      on conflict (id) do nothing
    `);
    await db
      .insert(profiles)
      .values([
        { id: userId, displayName: 'Test Aspirant' },
        { id: otherUserId, displayName: 'Other Aspirant' },
      ])
      .onConflictDoNothing();

    const [exam] = await db
      .insert(exams)
      .values({
        slug: 'ssc-gd-int',
        nameEn: 'SSC GD Int',
        nameHi: 'एसएससी जीडी',
        groupName: 'SSC',
        defaultDurationSec: 3600,
        defaultMarksCorrect: '2.00',
        defaultMarksWrong: '0.25',
        isActive: true,
        sortOrder: 99,
      })
      .onConflictDoUpdate({
        target: exams.slug,
        set: { isActive: true },
      })
      .returning({ id: exams.id });
    if (!exam) throw new Error('Failed to seed exam.');

    const [section] = await db
      .insert(examSections)
      .values({
        examId: exam.id,
        code: 'A',
        subjectKey: 'reasoning',
        nameEn: 'Part A',
        nameHi: 'भाग A',
        topicsEn: 'Analogy',
        topicsHi: 'सादृश्यता',
        sortOrder: 0,
        questionCount: 2,
      })
      .returning({ id: examSections.id });
    if (!section) throw new Error('Failed to seed section.');

    const [chapter] = await db
      .insert(chapters)
      .values({
        slug: 'int-analogy',
        subjectKey: 'reasoning',
        nameEn: 'Analogy',
        nameHi: 'सादृश्यता',
        sortOrder: 1,
      })
      .onConflictDoUpdate({
        target: chapters.slug,
        set: { nameEn: 'Analogy' },
      })
      .returning({ id: chapters.id });
    if (!chapter) throw new Error('Failed to seed chapter.');
    ch1Id = chapter.id;

    const [paper] = await db
      .insert(mockTests)
      .values({
        examId: exam.id,
        slug: testSlug,
        setSlug: 'integration-set',
        titleEn: 'Integration Set',
        titleHi: 'इंटीग्रेशन सेट',
        kind: 'full',
        durationSec: 600,
        totalQuestions: 2,
        totalMarks: '4.00',
        marksCorrect: '2.00',
        marksWrong: '0.25',
        isPublished: true,
        publishedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: mockTests.slug,
        set: { isPublished: true },
      })
      .returning({ id: mockTests.id });
    if (!paper) throw new Error('Failed to seed paper.');
    testId = paper.id;

    const insertedQs = await db
      .insert(questions)
      .values([
        {
          externalId: 'int-q-1',
          chapterId: ch1Id,
          textEn: 'Q1',
          optionsEn: ['A', 'B', 'C', 'D'],
          correctIndex: 0,
          status: 'published',
        },
        {
          externalId: 'int-q-2',
          chapterId: ch1Id,
          textEn: 'Q2',
          optionsEn: ['A', 'B', 'C', 'D'],
          correctIndex: 2,
          status: 'published',
        },
      ])
      .onConflictDoUpdate({
        target: questions.externalId,
        set: { status: 'published' },
      })
      .returning({ id: questions.id, externalId: questions.externalId });

    const q1 = insertedQs.find((q) => q.externalId === 'int-q-1');
    const q2 = insertedQs.find((q) => q.externalId === 'int-q-2');
    if (!q1 || !q2) throw new Error('Failed to seed questions.');
    q1Id = q1.id;
    q2Id = q2.id;

    await db.delete(mockTestQuestions).where(eq(mockTestQuestions.testId, testId));
    await db.insert(mockTestQuestions).values([
      { testId, questionId: q1Id, sectionId: section.id, position: 1 },
      { testId, questionId: q2Id, sectionId: section.id, position: 2 },
    ]);
  });

  beforeEach(async () => {
    await db.delete(testAttempts);
    await db.delete(userChapterStats);
    await db.delete(scoreHistogram);
  });

  afterAll(async () => {
    await db?.$client.end();
  });

  it('never writes test_attempts or user_chapter_stats during guest /grade', async () => {
    const result = await gradeGuestAttempt(
      {
        testSlug,
        lang: 'en',
        partD: null,
        responses: {
          [q1Id]: { sel: 0, t: 12, m: false },
          [q2Id]: { sel: 1, t: 10, m: false },
        },
        timeTakenSec: 22,
        clientAttemptUid: '20000000-0000-4000-8000-000000000001',
      },
      db,
    );

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.score).toBe(1.75);
    expect(await db.select().from(testAttempts)).toHaveLength(0);
    expect(await db.select().from(userChapterStats)).toHaveLength(0);
    expect(await db.select().from(scoreHistogram)).toHaveLength(1);
  });

  it('makes /submit idempotent on client_attempt_uid and counts stats and histogram once', async () => {
    const payload = {
      testSlug,
      lang: 'en' as const,
      partD: null,
      responses: {
        [q1Id]: { sel: 0 as const, t: 8, m: false },
        [q2Id]: { sel: 2 as const, t: 9, m: false },
      },
      timeTakenSec: 17,
      clientAttemptUid: '20000000-0000-4000-8000-000000000002',
    };

    const first = await submitUserAttempt(userId, payload, db);
    const second = await submitUserAttempt(userId, payload, db);

    expect(first.ok).toBe(true);
    expect(second.ok).toBe(true);
    if (!first.ok || !second.ok) return;
    expect(second.data.attemptId).toBe(first.data.attemptId);

    expect(await db.select().from(testAttempts)).toHaveLength(1);
    const [stats] = await db
      .select()
      .from(userChapterStats)
      .where(eq(userChapterStats.userId, userId));
    expect(stats).toMatchObject({ attempted: 2, correct: 2, wrong: 0, unattempted: 0 });
    const [hist] = await db
      .select()
      .from(scoreHistogram)
      .where(eq(scoreHistogram.testId, testId));
    expect(hist?.count).toBe(1);

    const ownerRead = await getUserAttemptById(userId, first.data.attemptId, db);
    expect(ownerRead.ok).toBe(true);
    const otherRead = await getUserAttemptById(otherUserId, first.data.attemptId, db);
    expect(otherRead).toMatchObject({ ok: false, status: 404 });
  });

  it('makes /sync idempotent, clamps future submittedAt, and does not bump histogram', async () => {
    const futureIso = new Date(Date.now() + 86_400_000).toISOString();
    const payload = {
      testSlug,
      lang: 'hi' as const,
      partD: null,
      responses: {
        [q1Id]: { sel: 0 as const, t: 10, m: false },
      },
      timeTakenSec: 10,
      clientAttemptUid: '20000000-0000-4000-8000-000000000003',
      submittedAt: futureIso,
    };

    const first = await syncUserAttempt(userId, payload, db);
    const second = await syncUserAttempt(userId, payload, db);

    expect(first).toMatchObject({ ok: true, data: { synced: true } });
    expect(second).toMatchObject({ ok: true, data: { synced: false } });
    if (!first.ok || !second.ok) return;
    expect(second.data.attemptId).toBe(first.data.attemptId);

    const rows = await db.select().from(testAttempts);
    expect(rows).toHaveLength(1);
    const syncedRow = rows[0];
    if (!syncedRow) throw new Error('Expected synced attempt row.');
    expect(syncedRow.submittedAt.getTime()).toBeLessThanOrEqual(Date.now());

    const [stats] = await db
      .select()
      .from(userChapterStats)
      .where(eq(userChapterStats.userId, userId));
    expect(stats).toMatchObject({ attempted: 1, correct: 1, wrong: 0, unattempted: 1 });
    expect(await db.select().from(scoreHistogram)).toHaveLength(0);
  });
});
