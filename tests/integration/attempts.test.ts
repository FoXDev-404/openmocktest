import { ensureAttemptSchema } from '../support/attempt-schema';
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

    await ensureAttemptSchema(db);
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

  it('batches multi-chapter stats into one upsert, accumulates across attempts, and skips on replay', async () => {
    const [exam] = await db.select({ id: exams.id }).from(exams).where(eq(exams.slug, 'ssc-gd-int'));
    if (!exam) throw new Error('Expected seeded exam.');
    const [section] = await db
      .select({ id: examSections.id })
      .from(examSections)
      .where(eq(examSections.examId, exam.id));
    if (!section) throw new Error('Expected seeded section.');

    const batchSlug = 'ssc-gd-multi-chapter-batch-set';
    const [batchPaper] = await db
      .insert(mockTests)
      .values({
        examId: exam.id,
        slug: batchSlug,
        setSlug: 'multi-chapter-batch-set',
        titleEn: 'Multi-Chapter Batch Set',
        titleHi: 'मल्टी-चैप्टर बैच सेट',
        kind: 'full',
        durationSec: 600,
        totalQuestions: 3,
        totalMarks: '6.00',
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
    if (!batchPaper) throw new Error('Failed to seed multi-chapter test.');

    const chapterRows = await db
      .insert(chapters)
      .values([
        { slug: 'int-batch-ch-1', subjectKey: 'reasoning', nameEn: 'Batch Ch 1', nameHi: 'अध्याय 1', sortOrder: 11 },
        { slug: 'int-batch-ch-2', subjectKey: 'reasoning', nameEn: 'Batch Ch 2', nameHi: 'अध्याय 2', sortOrder: 12 },
        { slug: 'int-batch-ch-3', subjectKey: 'reasoning', nameEn: 'Batch Ch 3', nameHi: 'अध्याय 3', sortOrder: 13 },
      ])
      .onConflictDoUpdate({
        target: chapters.slug,
        set: { subjectKey: 'reasoning' },
      })
      .returning({ id: chapters.id, slug: chapters.slug });

    const bySlug = new Map(chapterRows.map((row) => [row.slug, row.id]));
    const bCh1 = bySlug.get('int-batch-ch-1');
    const bCh2 = bySlug.get('int-batch-ch-2');
    const bCh3 = bySlug.get('int-batch-ch-3');
    if (!bCh1 || !bCh2 || !bCh3) throw new Error('Failed to seed batch chapters.');

    const insertedBatchQs = await db
      .insert(questions)
      .values([
        {
          externalId: 'int-batch-q-1',
          chapterId: bCh1,
          textEn: 'Batch Q1',
          optionsEn: ['A', 'B', 'C', 'D'],
          correctIndex: 0,
          status: 'published',
        },
        {
          externalId: 'int-batch-q-2',
          chapterId: bCh2,
          textEn: 'Batch Q2',
          optionsEn: ['A', 'B', 'C', 'D'],
          correctIndex: 1,
          status: 'published',
        },
        {
          externalId: 'int-batch-q-3',
          chapterId: bCh3,
          textEn: 'Batch Q3',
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

    const qMap = new Map(insertedBatchQs.map((q) => [q.externalId, q.id]));
    const bQ1 = qMap.get('int-batch-q-1');
    const bQ2 = qMap.get('int-batch-q-2');
    const bQ3 = qMap.get('int-batch-q-3');
    if (!bQ1 || !bQ2 || !bQ3) throw new Error('Failed to seed batch questions.');

    await db.delete(mockTestQuestions).where(eq(mockTestQuestions.testId, batchPaper.id));
    await db.insert(mockTestQuestions).values([
      { testId: batchPaper.id, questionId: bQ1, sectionId: section.id, position: 1 },
      { testId: batchPaper.id, questionId: bQ2, sectionId: section.id, position: 2 },
      { testId: batchPaper.id, questionId: bQ3, sectionId: section.id, position: 3 },
    ]);
    await db.execute(sql`select public.capture_paper_versions()`);

    let chapterStatsInserts = 0;
    const instrumentTx = <T extends object>(target: T): T =>
      new Proxy(target, {
        get(obj, prop, receiver) {
          if (prop === 'insert') {
            return (table: unknown) => {
              if (table === userChapterStats) chapterStatsInserts += 1;
              return (obj as unknown as DbClient).insert(table as never);
            };
          }
          if (prop === 'transaction') {
            return (fn: (tx: DbClient) => Promise<unknown>, config?: unknown) =>
              (obj as unknown as DbClient).transaction(
                (tx) => fn(instrumentTx(tx as unknown as DbClient)),
                config as never,
              );
          }
          const value = Reflect.get(obj, prop, receiver);
          return typeof value === 'function' ? value.bind(obj) : value;
        },
      });
    const instrumentedDb = instrumentTx(db);

    const openBatch = async () => {
      const opened = await openPaper(db, batchSlug);
      if (!opened) throw new Error('Expected published batch paper.');
      return opened.clientAttemptUid;
    };

    const uid1 = await openBatch();
    const firstPayload = {
      testSlug: batchSlug,
      lang: 'en' as const,
      partD: null,
      responses: {
        [bQ1]: { sel: 0 as const, t: 5, m: false },
        [bQ2]: { sel: 0 as const, t: 5, m: false },
      },
      timeTakenSec: 10,
      clientAttemptUid: uid1,
    };

    const first = await submitUserAttempt(userId, firstPayload, instrumentedDb);
    expect(first.ok).toBe(true);
    expect(chapterStatsInserts).toBe(1);

    // Replay same clientAttemptUid -> 0 chapter stats queries and unchanged rows.
    chapterStatsInserts = 0;
    const replay = await submitUserAttempt(userId, firstPayload, instrumentedDb);
    expect(replay.ok).toBe(true);
    expect(chapterStatsInserts).toBe(0);

    // Second submission -> 1 chapter stats query and accumulated counts across all 3 chapters.
    chapterStatsInserts = 0;
    const second = await submitUserAttempt(
      userId,
      {
        testSlug: batchSlug,
        lang: 'en' as const,
        partD: null,
        responses: {
          [bQ1]: { sel: 0 as const, t: 4, m: false },
          [bQ2]: { sel: 1 as const, t: 4, m: false },
          [bQ3]: { sel: 2 as const, t: 4, m: false },
        },
        timeTakenSec: 12,
        clientAttemptUid: await openBatch(),
      },
      instrumentedDb,
    );
    expect(second.ok).toBe(true);
    expect(chapterStatsInserts).toBe(1);

    const statRows = await db
      .select()
      .from(userChapterStats)
      .where(eq(userChapterStats.userId, userId));
    const statByChapter = new Map(statRows.map((row) => [row.chapterId, row]));
    expect(statByChapter.get(bCh1)).toMatchObject({ attempted: 2, correct: 2, wrong: 0, unattempted: 0 });
    expect(statByChapter.get(bCh2)).toMatchObject({ attempted: 2, correct: 1, wrong: 1, unattempted: 0 });
    expect(statByChapter.get(bCh3)).toMatchObject({ attempted: 1, correct: 1, wrong: 0, unattempted: 1 });

    // Sync also uses 1 chapter stats query on a new attempt and 0 on replay.
    chapterStatsInserts = 0;
    const syncUid = await openBatch();
    const syncPayload = {
      testSlug: batchSlug,
      lang: 'hi' as const,
      partD: null,
      responses: {
        [bQ3]: { sel: 2 as const, t: 6, m: false },
      },
      timeTakenSec: 6,
      clientAttemptUid: syncUid,
      submittedAt: new Date().toISOString(),
    };
    const synced = await syncUserAttempt(userId, syncPayload, instrumentedDb);
    expect(synced).toMatchObject({ ok: true, data: { synced: true } });
    expect(chapterStatsInserts).toBe(1);

    chapterStatsInserts = 0;
    const syncedReplay = await syncUserAttempt(userId, syncPayload, instrumentedDb);
    expect(syncedReplay).toMatchObject({ ok: true, data: { synced: false } });
    expect(chapterStatsInserts).toBe(0);
  });
});
