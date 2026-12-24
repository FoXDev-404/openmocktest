import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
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
  testAttempts,
} from '@/db/schema';
import { compareAttempts } from '@/lib/dashboard';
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
import { accuracyImprovement, paceBuckets } from '@/lib/dashboard-progress';
import type { AttemptResponses, ChapterSummary } from '@/types/domain';
import { ensureAttemptSchema } from '../support/attempt-schema';

const testDatabaseUrl = process.env.TEST_DATABASE_URL?.trim();

if (!testDatabaseUrl) {
  console.info('Skipping dashboard RPC integration tests: set TEST_DATABASE_URL to run.');
}

type RpcSummary = {
  count: number;
  accuracy: number | null;
  avgAccuracyRecent10: number | null;
  avgAccuracyAll: number | null;
  bestAccuracyInt: number | null;
  bestAccuracy: number | null;
  questionsPractised: number;
  thisWeek: number;
  streak: number;
  bestStreak: number;
  improvement: number | null;
  targetExamAttempted: number;
  subjects: Array<{
    code: string;
    nameEn: string | null;
    nameHi: string | null;
    right: number;
    attempted: number;
    accuracy: number;
  }>;
  trend: Array<{
    id: string;
    accuracy: number;
    titleEn: string;
    titleHi: string;
    submittedAt: string;
  }>;
};

type RpcHistoryItem = {
  id: string;
  test_id: string;
  score: number;
  accuracy: number;
  correct: number;
  wrong: number;
  unattempted: number;
  attempt_no: number;
  submitted_at: string;
  delta: number | null;
  exam_slug: string | null;
  mock_tests: {
    slug: string;
    title_en: string;
    title_hi: string;
    total_marks: number;
    exam_id: string;
    kind: string;
  };
};

type RpcHistory = {
  items: RpcHistoryItem[];
  hasNext: boolean;
  hasPrev: boolean;
};

type RpcTimeAnalysis = {
  summary: {
    totalTimeSec: number;
    avgPerTestSec: number | null;
    avgPerQuestionSec: number | null;
    totalQuestions: number;
  };
  pace: Array<{ key: string; count: number }>;
  perAttempt: Array<{
    id: string;
    titleEn: string;
    titleHi: string;
    submittedAt: string;
    timeTakenSec: number;
    questionCount: number;
    avgSecPerQuestion: number | null;
  }>;
};

function makeChapterSummary(entries: Array<{ sectionCode: string; attempted: number; right: number }>): ChapterSummary[] {
  return entries.map((entry, idx) => ({
    chapterId: `00000000-0000-4000-8000-00000000000${idx + 1}`,
    chapterSlug: `ch-${idx + 1}`,
    nameEn: `Chapter ${idx + 1}`,
    nameHi: `अध्याय ${idx + 1}`,
    sectionCode: entry.sectionCode,
    total: entry.attempted,
    attempted: entry.attempted,
    right: entry.right,
    wrong: entry.attempted - entry.right,
    unattempted: 0,
    maxMarks: entry.attempted,
    netMarks: entry.right,
    accuracy: entry.attempted > 0 ? Math.round((10000 * entry.right) / entry.attempted) / 100 : 0,
    status: 'average',
  }));
}

function makeResponses(times: number[]): AttemptResponses {
  const out: AttemptResponses = {};
  times.forEach((t, i) => {
    out[`q${i + 1}`] = { sel: 0, m: false, t };
  });
  return out;
}

async function callAsUser<T>(db: DbClient, userId: string, query: ReturnType<typeof sql>): Promise<T> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`set local role authenticated`);
    await tx.execute(sql`select set_config('request.jwt.claim.sub', ${userId}, true)`);
    const rows = await tx.execute(query);
    const first = rows[0] as Record<string, unknown> | undefined;
    if (!first) throw new Error('Expected RPC row');
    return Object.values(first)[0] as T;
  });
}

describe.skipIf(!testDatabaseUrl)('dashboard Postgres RPCs parity, RLS, pagination, and scale', () => {
  let db: DbClient;

  const userA = '20000000-0000-4000-8000-000000000001';
  const userB = '20000000-0000-4000-8000-000000000002';
  const emptyUser = '20000000-0000-4000-8000-000000000003';

  let ntpcExamId = '';
  let sscExamId = '';
  let ntpcGradEnTestId = '';
  let ntpcGradHiTestId = '';
  let ntpcUgEnTestId = '';
  let sscTestId = '';

  beforeAll(async () => {
    if (!testDatabaseUrl) throw new Error('TEST_DATABASE_URL is required.');
    db = createDb(testDatabaseUrl);
    await ensureAttemptSchema(db);

    await db.execute(sql`
      insert into auth.users (id, raw_user_meta_data)
      values (${userA}::uuid, '{"full_name":"User A"}'::jsonb),
             (${userB}::uuid, '{"full_name":"User B"}'::jsonb),
             (${emptyUser}::uuid, '{"full_name":"Empty User"}'::jsonb)
      on conflict (id) do nothing
    `);
    await db
      .insert(profiles)
      .values([
        { id: userA, displayName: 'User A', targetExamSlug: 'rrb-ntpc-graduate' },
        { id: userB, displayName: 'User B', targetExamSlug: 'ssc-gd' },
        { id: emptyUser, displayName: 'Empty User' },
      ])
      .onConflictDoNothing();

    const [ntpcExam] = await db
      .insert(exams)
      .values({
        slug: 'rrb-ntpc',
        nameEn: 'RRB NTPC',
        nameHi: 'आरआरबी एनटीपीसी',
        groupName: 'Railways',
        defaultDurationSec: 5400,
        defaultMarksCorrect: '1.00',
        defaultMarksWrong: '0.33',
        isActive: true,
        sortOrder: 1,
      })
      .onConflictDoUpdate({ target: exams.slug, set: { isActive: true } })
      .returning({ id: exams.id });
    if (!ntpcExam) throw new Error('Failed to seed rrb-ntpc exam');
    ntpcExamId = ntpcExam.id;

    const [sscExam] = await db
      .insert(exams)
      .values({
        slug: 'ssc-gd-rpc-test',
        nameEn: 'SSC GD RPC',
        nameHi: 'एसएससी जीडी',
        groupName: 'SSC',
        defaultDurationSec: 3600,
        defaultMarksCorrect: '2.00',
        defaultMarksWrong: '0.25',
        isActive: true,
        sortOrder: 2,
      })
      .onConflictDoUpdate({ target: exams.slug, set: { isActive: true } })
      .returning({ id: exams.id });
    if (!sscExam) throw new Error('Failed to seed ssc exam');
    sscExamId = sscExam.id;

    const upsertSection = async (
      examId: string,
      code: 'A' | 'B',
      subjectKey: 'gk' | 'maths' | 'reasoning',
      nameEn: string,
      nameHi: string,
      topicsEn: string,
      topicsHi: string,
      sortOrder: number,
      questionCount: number,
    ) => {
      const [existing] = await db.execute(
        sql`select id from public.exam_sections where exam_id = ${examId}::uuid and code = ${code}::public.section_code limit 1`,
      );
      if (existing && typeof existing.id === 'string') return existing.id;
      const [created] = await db
        .insert(examSections)
        .values({
          examId,
          code,
          subjectKey,
          nameEn,
          nameHi,
          topicsEn,
          topicsHi,
          sortOrder,
          questionCount,
        })
        .returning({ id: examSections.id });
      if (!created) throw new Error(`Failed to seed section ${code}`);
      return created.id;
    };

    const ntpcSectionAId = await upsertSection(
      ntpcExamId,
      'A',
      'gk',
      'General Awareness',
      'सामान्य जागरूकता',
      'History',
      'इतिहास',
      1,
      40,
    );
    await upsertSection(
      ntpcExamId,
      'B',
      'maths',
      'Mathematics',
      'गणित',
      'Arithmetic',
      'अंकगणित',
      2,
      30,
    );
    const sscSectionAId = await upsertSection(
      sscExamId,
      'A',
      'reasoning',
      'General Intelligence',
      'सामान्य बुद्धिमत्ता',
      'Logic',
      'तर्क',
      1,
      20,
    );

    const [rpcChapter] = await db
      .insert(chapters)
      .values({
        slug: 'dashboard-rpc-test-chapter',
        subjectKey: 'gk',
        nameEn: 'RPC Test Chapter',
        nameHi: 'आरपीसी अध्याय',
        sortOrder: 99,
      })
      .onConflictDoUpdate({ target: chapters.slug, set: { nameEn: 'RPC Test Chapter' } })
      .returning({ id: chapters.id });
    if (!rpcChapter) throw new Error('Failed to seed chapter');

    const [rpcQuestion] = await db
      .insert(questions)
      .values({
        externalId: 'dashboard-rpc-test-q1',
        chapterId: rpcChapter.id,
        textEn: 'Sample question',
        textHi: 'नमूना प्रश्न',
        optionsEn: ['A', 'B', 'C', 'D'],
        optionsHi: ['ए', 'बी', 'सी', 'डी'],
        correctIndex: 0,
        explanationEn: 'Sample explanation',
        explanationHi: 'नमूना व्याख्या',
        status: 'published',
      })
      .onConflictDoUpdate({ target: questions.externalId, set: { status: 'published' } })
      .returning({ id: questions.id });
    if (!rpcQuestion) throw new Error('Failed to seed question');

    const upsertTest = async (slug: string, examId: string, titleEn: string, titleHi: string) => {
      const sectionId = examId === sscExamId ? sscSectionAId : ntpcSectionAId;
      return db.transaction(async (tx) => {
        const [row] = await tx
          .insert(mockTests)
          .values({
            examId,
            slug,
            setSlug: slug,
            titleEn,
            titleHi,
            kind: 'pyq_shift',
            durationSec: 5400,
            totalQuestions: 100,
            totalMarks: '100.00',
            marksCorrect: '1.00',
            marksWrong: '0.33',
            isPublished: true,
          })
          .onConflictDoUpdate({ target: mockTests.slug, set: { isPublished: true } })
          .returning({ id: mockTests.id });
        if (!row) throw new Error(`Failed to seed test ${slug}`);
        await tx
          .insert(mockTestQuestions)
          .values({ testId: row.id, questionId: rpcQuestion.id, sectionId, position: 1 })
          .onConflictDoNothing();
        return row.id;
      });
    };

    ntpcGradEnTestId = await upsertTest(
      'rrb-ntpc-graduate-2026-03-16-shift-1-en',
      ntpcExamId,
      'NTPC Grad Shift 1 EN',
      'एनटीपीसी स्नातक शिफ्ट 1',
    );
    ntpcGradHiTestId = await upsertTest(
      'rrb-ntpc-graduate-2026-03-16-shift-1-hi',
      ntpcExamId,
      'NTPC Grad Shift 1 HI',
      'एनटीपीसी स्नातक शिफ्ट 1 हिंदी',
    );
    ntpcUgEnTestId = await upsertTest(
      'rrb-ntpc-undergraduate-2026-03-16-shift-1-en',
      ntpcExamId,
      'NTPC UG Shift 1 EN',
      'एनटीपीसी स्नातकपूर्व शिफ्ट 1',
    );
    sscTestId = await upsertTest(
      'ssc-gd-rpc-test-2026-01-01-shift-1-en',
      sscExamId,
      'SSC GD Shift 1',
      'एसएससी जीडी शिफ्ट 1',
    );
  });

  beforeEach(async () => {
    await db.execute(
      sql`delete from public.test_attempts where user_id in (${userA}::uuid, ${userB}::uuid, ${emptyUser}::uuid)`,
    );
  });

  afterAll(async () => {
    if (db) {
      await db.execute(
        sql`delete from public.test_attempts where user_id in (${userA}::uuid, ${userB}::uuid, ${emptyUser}::uuid)`,
      );
    }
  });

  it('matches TypeScript helpers identically across edge cases and enforces RLS', async () => {
    const nowIso = '2026-12-16T10:00:00Z';
    const seedRows = [
      // Oldest: 2026-12-01 IST (part of 3-day best streak Dec 1-3)
      {
        id: '30000000-0000-4000-8000-000000000001',
        userId: userA,
        testId: ntpcGradEnTestId,
        examSlug: 'rrb-ntpc',
        testSlug: 'rrb-ntpc-graduate-2026-03-16-shift-1-en',
        examId: ntpcExamId,
        score: 40.0,
        accuracy: 40.0,
        timeTakenSec: 1800,
        attemptNo: 1,
        submittedAt: '2026-12-01T05:00:00Z',
        chapters: [
          { sectionCode: 'A', attempted: 10, right: 6 },
          { sectionCode: 'B', attempted: 5, right: 2 },
        ],
        times: [15, 29.9, 30],
      },
      {
        id: '30000000-0000-4000-8000-000000000002',
        userId: userA,
        testId: ntpcGradHiTestId,
        examSlug: 'rrb-ntpc',
        testSlug: 'rrb-ntpc-graduate-2026-03-16-shift-1-hi',
        examId: ntpcExamId,
        score: 50.5,
        accuracy: 50.5,
        timeTakenSec: 2100,
        attemptNo: 1,
        submittedAt: '2026-12-02T05:00:00Z',
        chapters: [{ sectionCode: 'A', attempted: 10, right: 7 }],
        times: [59.9, 60],
      },
      {
        id: '30000000-0000-4000-8000-000000000003',
        userId: userA,
        testId: ntpcUgEnTestId,
        examSlug: 'rrb-ntpc',
        testSlug: 'rrb-ntpc-undergraduate-2026-03-16-shift-1-en',
        examId: ntpcExamId,
        score: 55.25,
        accuracy: 55.25,
        timeTakenSec: 2000,
        attemptNo: 1,
        submittedAt: '2026-12-03T05:00:00Z',
        chapters: [{ sectionCode: 'B', attempted: 8, right: 5 }],
        times: [89.9, 90, 120],
      },
      // Gap, then Dec 14, Dec 15, and UTC evening Dec 15 20:30Z => Dec 16 IST (current streak = 3)
      {
        id: '30000000-0000-4000-8000-000000000004',
        userId: userA,
        testId: sscTestId,
        examSlug: 'ssc-gd-rpc-test',
        testSlug: 'ssc-gd-rpc-test-2026-01-01-shift-1-en',
        examId: sscExamId,
        score: 62.33,
        accuracy: 66.6,
        timeTakenSec: 1500,
        attemptNo: 1,
        submittedAt: '2026-12-14T06:00:00Z',
        chapters: [{ sectionCode: 'A', attempted: 5, right: 4 }],
        times: [],
      },
      {
        id: '30000000-0000-4000-8000-000000000005',
        userId: userA,
        testId: ntpcGradEnTestId,
        examSlug: 'rrb-ntpc',
        testSlug: 'rrb-ntpc-graduate-2026-03-16-shift-1-en',
        examId: ntpcExamId,
        score: 70.0,
        accuracy: 70.0,
        timeTakenSec: 2400,
        attemptNo: 2,
        submittedAt: '2026-12-15T10:00:00Z',
        chapters: [{ sectionCode: 'A', attempted: 10, right: 8 }],
        times: [25, 45, 75, 95],
      },
      // Tie on submitted_at with attemptNo 3 vs 2, UTC evening rolls to 2026-12-16 IST
      {
        id: '30000000-0000-4000-8000-000000000006',
        userId: userA,
        testId: ntpcGradEnTestId,
        examSlug: 'rrb-ntpc',
        testSlug: 'rrb-ntpc-graduate-2026-03-16-shift-1-en',
        examId: ntpcExamId,
        score: 68.67,
        accuracy: 78.46,
        timeTakenSec: 2500,
        attemptNo: 3,
        submittedAt: '2026-12-15T20:30:00Z',
        chapters: [{ sectionCode: 'A', attempted: 10, right: 9 }],
        times: [40, 50],
      },
    ];

    // Insert userA attempts + 1 attempt for userB to verify RLS isolation
    await db.insert(testAttempts).values([
      ...seedRows.map((row) => ({
        id: row.id,
        userId: row.userId,
        testId: row.testId,
        clientAttemptUid: randomUUID(),
        lang: 'en' as const,
        responsesJson: makeResponses(row.times),
        chapterSummaryJson: makeChapterSummary(row.chapters),
        score: row.score.toFixed(2),
        correct: 50,
        wrong: 10,
        unattempted: 40,
        accuracy: row.accuracy.toFixed(2),
        timeTakenSec: row.timeTakenSec,
        attemptNo: row.attemptNo,
        submittedAt: new Date(row.submittedAt),
      })),
      {
        id: '30000000-0000-4000-8000-000000000099',
        userId: userB,
        testId: sscTestId,
        clientAttemptUid: randomUUID(),
        lang: 'en' as const,
        responsesJson: makeResponses([10, 10, 10]),
        chapterSummaryJson: makeChapterSummary([{ sectionCode: 'A', attempted: 100, right: 100 }]),
        score: '99.00',
        correct: 99,
        wrong: 0,
        unattempted: 1,
        accuracy: '99.00',
        timeTakenSec: 9999,
        attemptNo: 1,
        submittedAt: new Date('2026-12-16T09:00:00Z'),
      },
    ]);

    const summary = await callAsUser<RpcSummary>(
      db,
      userA,
      sql`select public.dashboard_summary('rrb-ntpc-graduate', ${nowIso}::timestamptz)`,
    );
    const history = await callAsUser<RpcHistory>(
      db,
      userA,
      sql`select public.dashboard_attempt_history(20, 'after', null, null, null)`,
    );
    const timeAnalysis = await callAsUser<RpcTimeAnalysis>(
      db,
      userA,
      sql`select public.dashboard_time_analysis()`,
    );

    // Reference TS computations on newest-first rows
    const newestFirst = [...seedRows].sort(
      (a, b) =>
        new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime() ||
        b.attemptNo - a.attemptNo ||
        a.id.localeCompare(b.id),
    );
    const accuracies = newestFirst.map((r) => r.accuracy);
    const days = newestFirst.map((r) => istDate(r.submittedAt));
    const cutoff = new Date(nowIso).getTime() - 7 * 86_400_000;

    expect(summary.count).toBe(newestFirst.length);
    expect(summary.accuracy).toBe(
      Math.round(accuracies.reduce((s, v) => s + v, 0) / accuracies.length),
    );
    expect(summary.avgAccuracyRecent10).toBe(averageAccuracy(accuracies, 10));
    expect(summary.avgAccuracyAll).toBe(averageAccuracy(accuracies, accuracies.length));
    expect(summary.bestAccuracyInt).toBe(Math.round(Math.max(...accuracies)));
    expect(summary.bestAccuracy).toBe(Math.round(Math.max(...accuracies) * 10) / 10);
    expect(summary.questionsPractised).toBe(
      newestFirst.reduce((sum, r) => sum + r.chapters.reduce((s, c) => s + c.attempted, 0), 0),
    );
    expect(summary.thisWeek).toBe(
      newestFirst.filter((r) => new Date(r.submittedAt).getTime() >= cutoff).length,
    );
    expect(summary.streak).toBe(studyStreak(days, nowIso));
    expect(summary.bestStreak).toBe(bestStreak(days));
    expect(summary.improvement).toBe(
      accuracyImprovement(newestFirst.slice().reverse().map((r) => r.accuracy)),
    );

    // Coverage: ntpcGradEn + ntpcGradHi share the same baseTestSlug => 1 distinct test, ntpcUg is excluded
    const expectedAttemptedSlugs = newestFirst
      .filter((r) => publicExamSlug(r.examSlug, r.testSlug) === 'rrb-ntpc-graduate')
      .map((r) => r.testSlug);
    expect(summary.targetExamAttempted).toBe(new Set(expectedAttemptedSlugs.map(baseTestSlug)).size);
    expect(summary.targetExamAttempted).toBe(1);
    expect(coveragePercent(expectedAttemptedSlugs, 10)).toBe(
      Math.round((100 * summary.targetExamAttempted) / 10),
    );

    // Subjects: Section A practised 40 times in NTPC vs 5 times in SSC => NTPC label wins
    const expectedSubjects = subjectAccuracy(
      newestFirst.flatMap((r) => r.chapters),
    ).sort((a, b) => a.sectionCode.localeCompare(b.sectionCode) || b.attempted - a.attempted);
    expect(summary.subjects).toEqual([
      {
        code: 'A',
        nameEn: 'General Awareness',
        nameHi: 'सामान्य जागरूकता',
        right: expectedSubjects[0]!.right,
        attempted: expectedSubjects[0]!.attempted,
        accuracy: expectedSubjects[0]!.accuracy,
      },
      {
        code: 'B',
        nameEn: 'Mathematics',
        nameHi: 'गणित',
        right: expectedSubjects[1]!.right,
        attempted: expectedSubjects[1]!.attempted,
        accuracy: expectedSubjects[1]!.accuracy,
      },
    ]);

    // History delta parity
    const expectedWithDelta = compareAttempts(
      newestFirst.map((r) => ({ id: r.id, test_id: r.testId, score: r.score })),
    );
    expect(history.items.map((r) => ({ id: r.id, delta: r.delta }))).toEqual(
      expectedWithDelta.map((r) => ({ id: r.id, delta: r.delta })),
    );
    expect(history.hasNext).toBe(false);
    expect(history.hasPrev).toBe(false);

    // Time analysis parity
    const allTimes = newestFirst.flatMap((r) => r.times);
    const totalTimeSec = newestFirst.reduce((sum, r) => sum + r.timeTakenSec, 0);
    expect(timeAnalysis.summary.totalTimeSec).toBe(totalTimeSec);
    expect(timeAnalysis.summary.avgPerTestSec).toBeCloseTo(totalTimeSec / newestFirst.length, 6);
    expect(timeAnalysis.summary.totalQuestions).toBe(allTimes.length);
    expect(timeAnalysis.summary.avgPerQuestionSec).toBeCloseTo(
      allTimes.reduce((s, v) => s + v, 0) / allTimes.length,
      6,
    );
    expect(timeAnalysis.pace).toEqual(paceBuckets(allTimes));
    expect(timeAnalysis.perAttempt).toHaveLength(newestFirst.length);
    // Ensure empty responses_json attempt has questionCount 0 and null avg
    const emptyTimeRow = timeAnalysis.perAttempt.find(
      (r) => r.id === '30000000-0000-4000-8000-000000000004',
    );
    expect(emptyTimeRow).toMatchObject({ questionCount: 0, avgSecPerQuestion: null });

    // Empty user returns clean nulls/zeros without errors
    const emptySummary = await callAsUser<RpcSummary>(
      db,
      emptyUser,
      sql`select public.dashboard_summary(null, ${nowIso}::timestamptz)`,
    );
    expect(emptySummary).toEqual({
      count: 0,
      accuracy: null,
      avgAccuracyRecent10: null,
      avgAccuracyAll: null,
      bestAccuracyInt: null,
      bestAccuracy: null,
      questionsPractised: 0,
      thisWeek: 0,
      streak: 0,
      bestStreak: 0,
      improvement: null,
      targetExamAttempted: 0,
      subjects: [],
      trend: [],
    });

    // Anon role cannot execute any of the new RPCs
    await expect(
      db.transaction(async (tx) => {
        await tx.execute(sql`set local role anon`);
        await tx.execute(sql`select public.dashboard_summary(null, now())`);
      }),
    ).rejects.toThrow();
  });

  it('paginates 1,000 synthetic attempts with bounded transfer, accurate cross-page deltas, and parity', async () => {
    const TOTAL = 1000;
    const baseMs = Date.parse('2026-01-01T00:00:00Z');
    const testIds = [ntpcGradEnTestId, ntpcGradHiTestId, sscTestId];
    const synthetic: Array<{
      id: string;
      testId: string;
      score: number;
      accuracy: number;
      attemptNo: number;
      submittedAt: Date;
      timeTakenSec: number;
      times: number[];
    }> = [];

    const attemptNoByTest = new Map<string, number>();
    for (let i = 0; i < TOTAL; i += 1) {
      const testId = testIds[i % testIds.length]!;
      const nextAttemptNo = (attemptNoByTest.get(testId) ?? 0) + 1;
      attemptNoByTest.set(testId, nextAttemptNo);
      const score = Number(((i % 80) + 10.25).toFixed(2));
      const accuracy = Number(((i % 70) + 25.5).toFixed(2));
      synthetic.push({
        id: randomUUID(),
        testId,
        score,
        accuracy,
        attemptNo: nextAttemptNo,
        submittedAt: new Date(baseMs + i * 3_600_000),
        timeTakenSec: 1200 + (i % 600),
        times: [15 + (i % 20), 45, 75, 100],
      });
    }

    // Batch insert 1,000 rows
    for (let offset = 0; offset < synthetic.length; offset += 200) {
      const chunk = synthetic.slice(offset, offset + 200);
      await db.insert(testAttempts).values(
        chunk.map((row) => ({
          id: row.id,
          userId: userA,
          testId: row.testId,
          clientAttemptUid: randomUUID(),
          lang: 'en' as const,
          responsesJson: makeResponses(row.times),
          chapterSummaryJson: makeChapterSummary([{ sectionCode: 'A', attempted: 4, right: 3 }]),
          score: row.score.toFixed(2),
          correct: 3,
          wrong: 1,
          unattempted: 0,
          accuracy: row.accuracy.toFixed(2),
          timeTakenSec: row.timeTakenSec,
          attemptNo: row.attemptNo,
          submittedAt: row.submittedAt,
        })),
      );
    }

    // Verify composite index exists
    const [idxRow] = await db.execute(
      sql`select indexname from pg_indexes where schemaname = 'public' and tablename = 'test_attempts' and indexname = 'test_attempts_user_submitted_attempt_id_idx'`,
    );
    expect(idxRow).toBeTruthy();

    const nowIso = new Date(baseMs + TOTAL * 3_600_000).toISOString();
    const summary = await callAsUser<RpcSummary>(
      db,
      userA,
      sql`select public.dashboard_summary('rrb-ntpc-graduate', ${nowIso}::timestamptz)`,
    );
    expect(summary.count).toBe(TOTAL);
    expect(summary.questionsPractised).toBe(TOTAL * 4);
    expect(summary.trend).toHaveLength(10);

    // Bounded time-analysis payload: 10 recent attempts, lifetime totals over 1,000 * 4 = 4,000 questions
    const timeAnalysis = await callAsUser<RpcTimeAnalysis>(
      db,
      userA,
      sql`select public.dashboard_time_analysis()`,
    );
    expect(timeAnalysis.summary.totalQuestions).toBe(TOTAL * 4);
    expect(timeAnalysis.perAttempt).toHaveLength(10);

    // Reference newest-first list with deltas
    const newestFirst = [...synthetic].sort(
      (a, b) =>
        b.submittedAt.getTime() - a.submittedAt.getTime() ||
        b.attemptNo - a.attemptNo ||
        a.id.localeCompare(b.id),
    );
    const expectedAll = compareAttempts(
      newestFirst.map((r) => ({ id: r.id, test_id: r.testId, score: r.score })),
    );

    // Page 1 (clamped to 20 even if caller requests 100)
    const page1 = await callAsUser<RpcHistory>(
      db,
      userA,
      sql`select public.dashboard_attempt_history(100, 'after', null, null, null)`,
    );
    expect(page1.items).toHaveLength(20);
    expect(page1.hasPrev).toBe(false);
    expect(page1.hasNext).toBe(true);
    expect(page1.items.map((r) => ({ id: r.id, delta: r.delta }))).toEqual(
      expectedAll.slice(0, 20).map((r) => ({ id: r.id, delta: r.delta })),
    );

    // Page 2 using keyset cursor from last item of page 1
    const last1 = page1.items[page1.items.length - 1]!;
    const page2 = await callAsUser<RpcHistory>(
      db,
      userA,
      sql`select public.dashboard_attempt_history(
        20,
        'after',
        ${last1.submitted_at}::timestamptz,
        ${last1.attempt_no}::smallint,
        ${last1.id}::uuid
      )`,
    );
    expect(page2.items).toHaveLength(20);
    expect(page2.hasPrev).toBe(true);
    expect(page2.hasNext).toBe(true);
    expect(page2.items.map((r) => ({ id: r.id, delta: r.delta }))).toEqual(
      expectedAll.slice(20, 40).map((r) => ({ id: r.id, delta: r.delta })),
    );

    // Navigate back to Page 1 using 'before' cursor from first item of page 2
    const first2 = page2.items[0]!;
    const backToPage1 = await callAsUser<RpcHistory>(
      db,
      userA,
      sql`select public.dashboard_attempt_history(
        20,
        'before',
        ${first2.submitted_at}::timestamptz,
        ${first2.attempt_no}::smallint,
        ${first2.id}::uuid
      )`,
    );
    expect(backToPage1.items.map((r) => r.id)).toEqual(page1.items.map((r) => r.id));
    expect(backToPage1.hasPrev).toBe(false);
    expect(backToPage1.hasNext).toBe(true);
  });
});
