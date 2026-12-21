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
  guestGradeReceipts,
  mockTestQuestions,
  mockTests,
  profiles,
  questions,
  scoreHistogram,
  testAttempts,
  userChapterStats,
} from '@/db/schema';
import { POST as revisionPost } from '@/app/api/revision/route';
import {
  getUserAttemptById,
  gradeGuestAttempt,
  submitUserAttempt,
  syncUserAttempt,
} from '@/server/attempts';
import { openPaper } from '@/server/paper-versions';
import { buildDashboardReport } from '@/server/dashboard-report';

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
      for (const file of ['0001_init.sql', '0002_ntpc_language_and_precision.sql', '0003_guest_grade_receipts.sql', '0007_paper_versions.sql']) {
        const migrationSql = await readFile(path.join(process.cwd(), 'src/db/migrations', file), 'utf8');
        for (const statement of migrationSql.split('--> statement-breakpoint')) {
          const trimmed = statement.trim();
          if (trimmed) await db.execute(sql.raw(trimmed));
        }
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
    await db.execute(sql`select public.capture_paper_versions()`);
  });

  async function start() {
    const opened = await openPaper(db, testSlug);
    if (!opened) throw new Error('Expected a published version');
    return opened.clientAttemptUid;
  }

  it('pins start, guest resume, submit, delayed sync and reports through correction and withdrawal', async () => {
    const uid = await start();
    const before = await openPaper(db, testSlug, uid);
    expect(JSON.stringify(before)).not.toMatch(/correctIndex|explanation|sourceExam|snapshot|editorManaged/);
    const [original] = await db.select().from(questions).where(eq(questions.id, q1Id));
    if (!original) throw new Error('Missing fixture');
    const payload = { testSlug, clientAttemptUid: uid, lang: 'en' as const, partD: null,
      timeTakenSec: 12, responses: { [q1Id]: { sel: original.correctIndex, t: 12, m: false } } };
    try {
      await db.update(questions).set({ correctIndex: original.correctIndex === 0 ? 1 : 0,
        optionsEn: original.optionsEn?.slice().reverse() }).where(eq(questions.id, q1Id));
      await db.execute(sql`select public.capture_paper_versions()`);
      expect(await openPaper(db, testSlug, uid)).toEqual(before);
      await expect(db.transaction(async tx => {
        await tx.update(questions).set({ correctIndex: original.correctIndex }).where(eq(questions.id, q1Id));
        await tx.execute(sql`select public.capture_paper_versions(true)`);
      })).rejects.toThrow();
      const [unchanged] = await db.select().from(questions).where(eq(questions.id, q1Id));
      expect(unchanged?.correctIndex).not.toBe(original.correctIndex);
      const fresh = await submitUserAttempt(userId, { ...payload, clientAttemptUid: await start() }, db);
      expect(fresh).toMatchObject({ ok: true, data: { wrong: 1 } });
      await db.update(mockTests).set({ isPublished: false }).where(eq(mockTests.id, testId));
      expect(await openPaper(db, testSlug)).toBeNull();
      expect(await openPaper(db, testSlug, uid)).toEqual(before);
      expect(await gradeGuestAttempt(payload, db)).toMatchObject({ ok: true, data: { correct: 1 } });
      const synced = await syncUserAttempt(userId, { ...payload, submittedAt: new Date().toISOString() }, db);
      if (!synced.ok || !fresh.ok) throw new Error('Expected saved attempts');
      expect(await buildDashboardReport(userId, synced.data.attemptId, db))
        .toMatchObject({ report: { result: { correct: 1 } } });
      expect(await buildDashboardReport(userId, fresh.data.attemptId, db))
        .toMatchObject({ report: { result: { wrong: 1 } } });
      await db.update(testAttempts).set({ versionId: null }).where(eq(testAttempts.id, fresh.data.attemptId));
      expect(await getUserAttemptById(userId, fresh.data.attemptId, db))
        .toMatchObject({ ok: false, code: 'HISTORICAL_SCORE_ONLY' });
      expect(await gradeGuestAttempt({ ...payload, clientAttemptUid: crypto.randomUUID() }, db))
        .toMatchObject({ ok: false, status: 409 });
    } finally {
      await db.update(mockTests).set({ isPublished: true }).where(eq(mockTests.id, testId));
      await db.update(questions).set({ correctIndex: original.correctIndex, optionsEn: original.optionsEn })
        .where(eq(questions.id, q1Id));
      await db.execute(sql`select public.capture_paper_versions()`);
    }
  });

  it('keeps versions private, append-only and deduplicated', async () => {
    const rows = await db.execute(sql`
      select relrowsecurity as protected,
        has_table_privilege('anon', oid, 'select') as anon,
        has_table_privilege('authenticated', oid, 'select') as authenticated
      from pg_class where oid in ('public.paper_versions'::regclass, 'public.paper_starts'::regclass)
    `);
    expect(rows).toHaveLength(2);
    for (const row of rows) expect(row).toMatchObject({ protected: true, anon: false, authenticated: false });
    const [capture] = await db.execute(sql`select public.capture_paper_versions() as created`);
    expect(capture?.created).toBe(0);
    await expect(db.execute(sql`update public.paper_versions set snapshot = snapshot where test_id = ${testId}`))
      .rejects.toThrow();
  });

  beforeEach(async () => {
    await db.delete(guestGradeReceipts).where(eq(guestGradeReceipts.testId, testId));
    await db.delete(testAttempts).where(eq(testAttempts.userId, userId));
    await db.delete(userChapterStats).where(eq(userChapterStats.userId, userId));
    await db.delete(scoreHistogram).where(eq(scoreHistogram.testId, testId));
  });

  afterAll(async () => {
    await db?.$client.end();
  });

  it('rejects mixed stale and current IDs before recording any score or statistics', async () => {
    const payload = {
      testSlug, lang: 'en' as const, partD: null, clientAttemptUid: await start(),
      timeTakenSec: 10,
      responses: {
        [q1Id]: { sel: 0 as const, t: 5, m: false },
        [crypto.randomUUID()]: { sel: 2 as const, t: 5, m: false },
      },
    };
    for (const result of [
      await gradeGuestAttempt(payload, db),
      await submitUserAttempt(userId, payload, db),
      await syncUserAttempt(userId, { ...payload, submittedAt: new Date().toISOString() }, db),
    ]) {
      expect(result).toMatchObject({ ok: false, status: 409, code: 'PAPER_CHANGED' });
    }
    expect(await db.select().from(testAttempts).where(eq(testAttempts.userId, userId))).toHaveLength(0);
    expect(await db.select().from(userChapterStats).where(eq(userChapterStats.userId, userId))).toHaveLength(0);
    expect(await db.select().from(scoreHistogram).where(eq(scoreHistogram.testId, testId))).toHaveLength(0);
  });

  it('counts concurrent guest retries once and distinct attempts separately', async () => {
    const payload = {
      testSlug, lang: 'en' as const, partD: null, clientAttemptUid: await start(),
      timeTakenSec: 5, responses: { [q1Id]: { sel: 0 as const, t: 5, m: false } },
    };
    if (!testDatabaseUrl) throw new Error('Missing test database');
    const other = createDb(testDatabaseUrl);
    try {
      const results = await Promise.all([gradeGuestAttempt(payload, db), gradeGuestAttempt(payload, other)]);
      for (const result of results) expect(result).toMatchObject({ ok: true, data: { score: 2 } });
      expect(await gradeGuestAttempt({ ...payload, clientAttemptUid: await start() }, db)).toMatchObject({ ok: true });
      expect(await db.select().from(scoreHistogram).where(eq(scoreHistogram.testId, testId)))
        .toMatchObject([{ bucket: 2, count: 2 }]);
    } finally {
      await other.$client.end();
    }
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
        clientAttemptUid: await start(),
      },
      db,
    );

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.score).toBe(1.75);
    expect(await db.select().from(testAttempts).where(eq(testAttempts.userId, userId))).toHaveLength(0);
    expect(await db.select().from(userChapterStats).where(eq(userChapterStats.userId, userId))).toHaveLength(0);
    expect(await db.select().from(scoreHistogram).where(eq(scoreHistogram.testId, testId))).toHaveLength(1);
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
      clientAttemptUid: await start(),
    };

    const first = await submitUserAttempt(userId, payload, db);
    const second = await submitUserAttempt(userId, payload, db);

    expect(first.ok).toBe(true);
    expect(second.ok).toBe(true);
    if (!first.ok || !second.ok) return;
    expect(second.data.attemptId).toBe(first.data.attemptId);

    const delayed = await submitUserAttempt(userId, { ...payload, timeTakenSec: 23 }, db);
    expect(delayed).toMatchObject({ ok: true, data: { timeTakenSec: 17 } });
    const changed = { ...payload, responses: {} };
    for (const conflict of [
      await submitUserAttempt(userId, changed, db),
      await syncUserAttempt(userId, { ...changed, submittedAt: new Date().toISOString() }, db),
    ]) {
      expect(conflict).toMatchObject({ ok: false, code: 'ATTEMPT_CONFLICT', status: 409 });
    }

    expect(await db.select().from(testAttempts).where(eq(testAttempts.userId, userId))).toHaveLength(1);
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
      clientAttemptUid: await start(),
      submittedAt: futureIso,
    };

    const first = await syncUserAttempt(userId, payload, db);
    const second = await syncUserAttempt(userId, payload, db);

    expect(first).toMatchObject({ ok: true, data: { synced: true } });
    expect(second).toMatchObject({ ok: true, data: { synced: false } });
    if (!first.ok || !second.ok) return;
    expect(second.data.attemptId).toBe(first.data.attemptId);

    const rows = await db.select().from(testAttempts).where(eq(testAttempts.userId, userId));
    expect(rows).toHaveLength(1);
    const syncedRow = rows[0];
    if (!syncedRow) throw new Error('Expected synced attempt row.');
    expect(syncedRow.submittedAt.getTime()).toBeLessThanOrEqual(Date.now());

    const [stats] = await db
      .select()
      .from(userChapterStats)
      .where(eq(userChapterStats.userId, userId));
    expect(stats).toMatchObject({ attempted: 1, correct: 1, wrong: 0, unattempted: 1 });
    expect(await db.select().from(scoreHistogram).where(eq(scoreHistogram.testId, testId))).toHaveLength(0);
  });

  it('scopes portal report loading to the owner and rejects invalid attempt ids', async () => {
    const submitted = await submitUserAttempt(
      userId,
      {
        testSlug,
        lang: 'en',
        partD: null,
        responses: {
          [q1Id]: { sel: 0, t: 8, m: false },
          [q2Id]: { sel: 1, t: 9, m: false },
        },
        timeTakenSec: 17,
        clientAttemptUid: await start(),
      },
      db,
    );
    expect(submitted.ok).toBe(true);
    if (!submitted.ok) return;

    const owner = await buildDashboardReport(userId, submitted.data.attemptId, db);
    expect(owner).not.toBeNull();
    expect(owner?.profile).toEqual({ display_name: 'Test Aspirant', preferred_lang: 'en' });
    expect(owner?.report.attemptId).toBe(submitted.data.attemptId);
    expect(owner?.report.result.score).toBe(1.75);
    expect(owner?.report.result.percentile).toBeNull();
    expect(owner?.report.test.slug).toBe(testSlug);
    expect(owner?.report.sections.some((section) => section.code === 'A')).toBe(true);
    expect(owner?.report.result.solutions).toHaveLength(2);
    expect(owner?.report.result.solutions.map((question) => question.timeSpentSec)).toEqual([8, 9]);

    expect(await buildDashboardReport(otherUserId, submitted.data.attemptId, db)).toBeNull();
    expect(await buildDashboardReport(userId, 'not-a-uuid', db)).toBeNull();
    expect(
      await buildDashboardReport(userId, '99999999-9999-4999-8999-999999999999', db),
    ).toBeNull();
  });

  it('serves /api/revision prompts without answer keys and grades selected options', async () => {
    const previousDbUrl = process.env.DATABASE_URL;
    process.env.DATABASE_URL = testDatabaseUrl;
    try {
      const promptRes = await revisionPost(
        new Request('http://localhost/api/revision/', {
          method: 'POST',
          body: JSON.stringify({ testSlug, id: q1Id }),
        }),
      );
      expect(promptRes.status).toBe(200);
      const promptText = await promptRes.text();
      expect(promptText).not.toContain('correctIndex');
      expect(promptText).not.toContain('explanation');

      const gradeRes = await revisionPost(
        new Request('http://localhost/api/revision/', {
          method: 'POST',
          body: JSON.stringify({ testSlug, id: q1Id, selected: 0 }),
        }),
      );
      expect(gradeRes.status).toBe(200);
      expect(await gradeRes.json()).toMatchObject({
        ok: true,
        data: { answer: { correct: true, correctIndex: 0 } },
      });

      const missingRes = await revisionPost(
        new Request('http://localhost/api/revision/', {
          method: 'POST',
          body: JSON.stringify({ testSlug, id: '99999999-9999-4999-8999-999999999999' }),
        }),
      );
      expect(missingRes.status).toBe(404);
    } finally {
      if (previousDbUrl === undefined) delete process.env.DATABASE_URL;
      else process.env.DATABASE_URL = previousDbUrl;
    }
  });
});
