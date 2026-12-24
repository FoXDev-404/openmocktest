import 'server-only';

import { and, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import type { DbClient } from '@/db/client';
import { profiles, scoreHistogram, testAttempts, userChapterStats } from '@/db/schema';
import { gradeAttempt, percentileFromHistogram } from '@/lib/grading';
import { datasetSlug } from '@/lib/validators/dataset';
import { withDb } from '@/server/http';
import { attemptPaper, reportPaper } from './paper-versions';
import { toPublicQuestion, type GradingPaper } from '@/server/papers';
import type {
  AttemptResponses,
  ChapterSummary,
  GradeResponse,
  Lang,
  PartDChoice,
  SolutionQuestion,
  SubmitAttemptResponse,
  SyncAttemptResponse,
} from '@/types/domain';

const optionIndexSchema = z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]);

export const responseEntrySchema = z.strictObject({
  sel: optionIndexSchema.nullable(),
  t: z.number().finite().min(0).max(86400).transform((seconds) => Math.round(seconds)),
  m: z.boolean(),
});

export const attemptPayloadSchema = z.strictObject({
  testSlug: datasetSlug,
  lang: z.enum(['en', 'hi']),
  partD: z.enum(['hindi', 'english']).nullable().optional().default(null),
  responses: z.record(z.uuid(), responseEntrySchema),
  timeTakenSec: z.number().int().min(0).max(86400),
  clientAttemptUid: z.uuid(),
});

export const syncAttemptPayloadSchema = attemptPayloadSchema.extend({
  submittedAt: z.iso.datetime({ offset: true }),
});

export type AttemptPayloadInput = z.infer<typeof attemptPayloadSchema>;
export type SyncAttemptPayloadInput = z.infer<typeof syncAttemptPayloadSchema>;

export type HistogramBucket = { bucket: number; count: number };

export type BuiltAttemptGrade = {
  response: GradeResponse;
  normalizedResponses: AttemptResponses;
  bucket: number;
  resolvedPartD: PartDChoice | null;
  clampedTimeTakenSec: number;
};

export type ServiceResult<T> =
  | { ok: true; data: T }
  | { ok: false; status: number; code: string; message: string };

/** Pure grading orchestration shared by guest grade, submit, sync, and attempt review. */
export function gradeAndBuild({
  paper,
  lang,
  partD,
  responses,
  timeTakenSec,
  buckets,
}: {
  paper: GradingPaper;
  lang: Lang;
  partD: PartDChoice | null;
  responses: Readonly<AttemptResponses>;
  timeTakenSec: number;
  buckets: readonly HistogramBucket[];
}): ServiceResult<BuiltAttemptGrade> {
  const hasVariants = paper.questions.some((question) => question.partDVariant !== null);
  let resolvedPartD: PartDChoice | null = null;
  if (hasVariants) {
    if (partD !== 'hindi' && partD !== 'english') {
      return {
        ok: false,
        status: 400,
        code: 'INVALID_PART_D',
        message: 'Part D variant (hindi or english) is required for this test.',
      };
    }
    resolvedPartD = partD;
  }

  const activeQuestions = hasVariants
    ? paper.questions.filter((q) => q.partDVariant === null || q.partDVariant === resolvedPartD)
    : paper.questions;

  // A cached paper can outlive its question IDs. Never count stale answers as skips.
  const paperIds = new Set(paper.questions.map((question) => question.id));
  if (Object.keys(responses).some((id) => !paperIds.has(id))) {
    return {
      ok: false,
      status: 409,
      code: 'PAPER_CHANGED',
      message: 'The paper has changed. Your responses could not be graded against this version.',
    };
  }
  const normalizedResponses: AttemptResponses = {};
  for (const question of activeQuestions) {
    const entry = responses[question.id];
    if (entry) normalizedResponses[question.id] = entry;
  }

  const grade = gradeAttempt({
    questions: activeQuestions.map((question) => ({
      id: question.id,
      correct_index: question.correctIndex,
      chapterId: question.chapterId,
      section: question.sectionCode,
      partDVariant: question.partDVariant,
    })),
    responses: normalizedResponses,
    marks: { correct: paper.marksCorrect, wrong: paper.marksWrong },
    chapters: paper.chapters,
  });

  const bucket = Math.round(grade.score);
  const percentile = percentileFromHistogram(buckets, bucket);
  const clampedTimeTakenSec = Math.max(0, Math.min(paper.durationSec, Math.round(timeTakenSec)));

  const solutions: SolutionQuestion[] = activeQuestions.map((question) => ({
    ...toPublicQuestion(question),
    selectedIndex: normalizedResponses[question.id]?.sel ?? null,
    markedForReview: normalizedResponses[question.id]?.m ?? false,
    timeSpentSec: normalizedResponses[question.id]?.t ?? 0,
    correctIndex: question.correctIndex,
    explanationEn: question.explanationEn,
    explanationHi: question.explanationHi,
    chapterId: question.chapterId,
    chapterSlug: question.chapterSlug,
    chapterNameEn: question.chapterNameEn,
    chapterNameHi: question.chapterNameHi,
    links: question.links,
  }));

  return {
    ok: true,
    data: {
      response: {
        ...grade,
        testSlug: paper.testSlug,
        lang,
        partD: resolvedPartD,
        timeTakenSec: clampedTimeTakenSec,
        cutoff: paper.cutoff,
        percentile,
        solutions,
        chapterLinks: paper.chapterLinks,
      },
      normalizedResponses,
      bucket,
      resolvedPartD,
      clampedTimeTakenSec,
    },
  };
}

type SqlExecutor = Pick<DbClient, 'select' | 'insert' | 'execute'>;

async function readHistogram(db: SqlExecutor, testId: string): Promise<HistogramBucket[]> {
  return db
    .select({ bucket: scoreHistogram.bucket, count: scoreHistogram.count })
    .from(scoreHistogram)
    .where(eq(scoreHistogram.testId, testId));
}

async function bumpScoreBucket(db: SqlExecutor, testId: string, bucket: number): Promise<void> {
  await db.execute(sql`select public.bump_score_bucket(${testId}::uuid, ${bucket}::integer)`);
}

export async function upsertChapterStats(
  db: SqlExecutor,
  userId: string,
  summaries: readonly ChapterSummary[],
  now: Date,
): Promise<void> {
  if (summaries.length === 0) return;

  const merged = new Map<
    string,
    {
      userId: string;
      chapterId: string;
      attempted: number;
      correct: number;
      wrong: number;
      unattempted: number;
      updatedAt: Date;
    }
  >();

  for (const chapter of summaries) {
    const existing = merged.get(chapter.chapterId);
    if (existing) {
      existing.attempted += chapter.attempted;
      existing.correct += chapter.right;
      existing.wrong += chapter.wrong;
      existing.unattempted += chapter.unattempted;
    } else {
      merged.set(chapter.chapterId, {
        userId,
        chapterId: chapter.chapterId,
        attempted: chapter.attempted,
        correct: chapter.right,
        wrong: chapter.wrong,
        unattempted: chapter.unattempted,
        updatedAt: now,
      });
    }
  }

  const rows = Array.from(merged.values());

  await db
    .insert(userChapterStats)
    .values(rows)
    .onConflictDoUpdate({
      target: [userChapterStats.userId, userChapterStats.chapterId],
      set: {
        attempted: sql`${userChapterStats.attempted} + excluded.attempted`,
        correct: sql`${userChapterStats.correct} + excluded.correct`,
        wrong: sql`${userChapterStats.wrong} + excluded.wrong`,
        unattempted: sql`${userChapterStats.unattempted} + excluded.unattempted`,
        updatedAt: sql`excluded.updated_at`,
      },
    });
}

async function lockProfileAndNextAttemptNo(
  tx: SqlExecutor,
  userId: string,
  testId: string,
): Promise<number | null> {
  const [profile] = await tx
    .select({ id: profiles.id })
    .from(profiles)
    .where(eq(profiles.id, userId))
    .for('update');
  if (!profile) return null;

  const [agg] = await tx
    .select({ maxNo: sql<number>`coalesce(max(${testAttempts.attemptNo}), 0)::int` })
    .from(testAttempts)
    .where(and(eq(testAttempts.userId, userId), eq(testAttempts.testId, testId)));
  return (agg?.maxNo ?? 0) + 1;
}

async function insertAttemptIdempotently(
  tx: SqlExecutor,
  {
    userId,
    paper,
    input,
    built,
    attemptNo,
    submittedAt,
  }: {
    userId: string;
    paper: GradingPaper & { versionId: string };
    input: AttemptPayloadInput;
    built: BuiltAttemptGrade;
    attemptNo: number;
    submittedAt: Date;
  },
): Promise<{
  inserted: boolean;
  id: string;
  attemptNo: number;
  submittedAt: Date;
  conflict: boolean;
}> {
  const { response, normalizedResponses, resolvedPartD, clampedTimeTakenSec } = built;
  const [inserted] = await tx
    .insert(testAttempts)
    .values({
      userId,
      testId: paper.testId,
      versionId: paper.versionId,
      clientAttemptUid: input.clientAttemptUid,
      lang: input.lang,
      partD: resolvedPartD,
      responsesJson: normalizedResponses,
      chapterSummaryJson: response.chapters,
      score: response.score.toFixed(2),
      correct: response.correct,
      wrong: response.wrong,
      unattempted: response.unattempted,
      accuracy: response.accuracy.toFixed(2),
      timeTakenSec: clampedTimeTakenSec,
      attemptNo,
      submittedAt,
    })
    .onConflictDoNothing({
      target: [testAttempts.userId, testAttempts.clientAttemptUid],
    })
    .returning({
      id: testAttempts.id,
      attemptNo: testAttempts.attemptNo,
      submittedAt: testAttempts.submittedAt,
    });

  if (inserted) {
    return {
      inserted: true,
      id: inserted.id,
      attemptNo: inserted.attemptNo,
      submittedAt: inserted.submittedAt,
      conflict: false,
    };
  }

  const [existing] = await tx
    .select({
      id: testAttempts.id,
      testId: testAttempts.testId,
      responses: testAttempts.responsesJson,
      partD: testAttempts.partD,
      score: testAttempts.score,
      elapsed: testAttempts.timeTakenSec,
      attemptNo: testAttempts.attemptNo,
      submittedAt: testAttempts.submittedAt,
    })
    .from(testAttempts)
    .where(
      and(
        eq(testAttempts.userId, userId),
        eq(testAttempts.clientAttemptUid, input.clientAttemptUid),
      ),
    );
  // Timer ticks may continue while a request is in flight. Compare actual
  // selections and flags, then replay the original timing on an identical retry.
  if (!existing || existing.testId !== paper.testId || existing.partD !== resolvedPartD ||
      Number(existing.score) !== response.score || paper.questions.some(({ id }) => {
        const first = existing.responses[id];
        const retry = normalizedResponses[id];
        return (first?.sel ?? null) !== (retry?.sel ?? null) || Boolean(first?.m) !== Boolean(retry?.m);
      })) {
    return { inserted: false, id: '', attemptNo: 0, submittedAt, conflict: true };
  }
  response.timeTakenSec = existing.elapsed;
  for (const solution of response.solutions) {
    solution.timeSpentSec = existing.responses[solution.id]?.t ?? 0;
  }
  return {
    inserted: false,
    id: existing.id,
    attemptNo: existing.attemptNo,
    submittedAt: existing.submittedAt,
    conflict: false,
  };
}

export interface GradeGuestOptions {
  /** Salted SHA-256 hash of the client IP (never a raw IP address). */
  clientKeyHash?: string;
  /** When false, skips score_histogram mutations while still grading and recording guest receipt. */
  allowHistogramBump?: boolean;
}

export async function gradeGuestAttempt(
  input: AttemptPayloadInput,
  dbOverride?: DbClient,
  options?: GradeGuestOptions,
): Promise<ServiceResult<GradeResponse>> {
  return withDb(async (db) => {
    const paper = await attemptPaper(db, input.testSlug, input.clientAttemptUid);
    if (!paper) {
      return { ok: false, status: 409, code: 'PAPER_CHANGED', message: 'This attempt has no verified paper version. Start a new attempt.' };
    }

    const initial = gradeAndBuild({
      paper,
      lang: input.lang,
      partD: input.partD,
      responses: input.responses,
      timeTakenSec: input.timeTakenSec,
      buckets: [],
    });
    if (!initial.ok) return initial;

    const allowHistogramBump = options?.allowHistogramBump ?? true;
    const clientKeyHash = options?.clientKeyHash;

    // Claim and count atomically, including concurrent retries from another tab.
    // Prune a bounded batch without storing raw guest IP, answers, or scores.
    if (!allowHistogramBump) {
      await db.execute(sql`
        with expired as (
          delete from public.guest_grade_receipts
          where (test_id, client_attempt_uid) in (
            select test_id, client_attempt_uid from public.guest_grade_receipts
            where received_at < now() - interval '24 hours'
            order by received_at limit 16 for update skip locked
          )
        )
        insert into public.guest_grade_receipts(test_id, client_attempt_uid)
        values (${paper.testId}::uuid, ${input.clientAttemptUid}::uuid)
        on conflict do nothing
      `);
    } else if (clientKeyHash) {
      await db.execute(sql`
        with expired_receipts as (
          delete from public.guest_grade_receipts
          where (test_id, client_attempt_uid) in (
            select test_id, client_attempt_uid from public.guest_grade_receipts
            where received_at < now() - interval '24 hours'
            order by received_at limit 16 for update skip locked
          )
        ), expired_quotas as (
          delete from public.guest_histogram_quotas
          where (test_id, client_key_hash, quota_day) in (
            select test_id, client_key_hash, quota_day from public.guest_histogram_quotas
            where created_at < now() - interval '48 hours'
            order by created_at limit 16 for update skip locked
          )
        ), claimed as (
          insert into public.guest_grade_receipts(test_id, client_attempt_uid)
          values (${paper.testId}::uuid, ${input.clientAttemptUid}::uuid)
          on conflict do nothing returning test_id
        ), quota_claimed as (
          insert into public.guest_histogram_quotas(test_id, client_key_hash, quota_day)
          select c.test_id, ${clientKeyHash}::text, (now() at time zone 'Asia/Kolkata')::date
          from claimed c
          on conflict do nothing returning test_id
        )
        select public.bump_score_bucket(test_id, ${initial.data.bucket}::integer) from quota_claimed
      `);
    } else {
      await db.execute(sql`
        with expired as (
          delete from public.guest_grade_receipts
          where (test_id, client_attempt_uid) in (
            select test_id, client_attempt_uid from public.guest_grade_receipts
            where received_at < now() - interval '24 hours'
            order by received_at limit 16 for update skip locked
          )
        ), claimed as (
          insert into public.guest_grade_receipts(test_id, client_attempt_uid)
          values (${paper.testId}::uuid, ${input.clientAttemptUid}::uuid)
          on conflict do nothing returning test_id
        )
        select public.bump_score_bucket(test_id, ${initial.data.bucket}::integer) from claimed
      `);
    }
    const buckets = await readHistogram(db, paper.testId);
    const percentile = percentileFromHistogram(buckets, initial.data.bucket);

    return {
      ok: true,
      data: {
        ...initial.data.response,
        summary: paper.summary,
        percentile,
      },
    };
  }, dbOverride);
}

export async function submitUserAttempt(
  userId: string,
  input: AttemptPayloadInput,
  dbOverride?: DbClient,
): Promise<ServiceResult<SubmitAttemptResponse>> {
  return withDb(async (db) => {
    const paper = await attemptPaper(db, input.testSlug, input.clientAttemptUid);
    if (!paper) {
      return { ok: false, status: 409, code: 'PAPER_CHANGED', message: 'This attempt has no verified paper version. Start a new attempt.' };
    }

    const built = gradeAndBuild({
      paper,
      lang: input.lang,
      partD: input.partD,
      responses: input.responses,
      timeTakenSec: input.timeTakenSec,
      buckets: [],
    });
    if (!built.ok) return built;

    const now = new Date();
    return db.transaction(async (tx) => {
      const nextAttemptNo = await lockProfileAndNextAttemptNo(tx, userId, paper.testId);
      if (nextAttemptNo === null) {
        return {
          ok: false,
          status: 404,
          code: 'PROFILE_NOT_FOUND',
          message: 'User profile not found.',
        } as const;
      }

      const saved = await insertAttemptIdempotently(tx, {
        userId,
        paper,
        input,
        built: built.data,
        attemptNo: nextAttemptNo,
        submittedAt: now,
      });
      if (saved.conflict) {
        return {
          ok: false,
          status: 409,
          code: 'ATTEMPT_CONFLICT',
          message: 'A different submission is already saved for this attempt ID.',
        } as const;
      }

      if (saved.inserted) {
        await upsertChapterStats(tx, userId, built.data.response.chapters, now);
        await bumpScoreBucket(tx, paper.testId, built.data.bucket);
      }

      const buckets = await readHistogram(tx, paper.testId);
      const percentile = percentileFromHistogram(buckets, built.data.bucket);

      return {
        ok: true,
        data: {
          ...built.data.response,
          summary: paper.summary,
          percentile,
          attemptId: saved.id,
          attemptNo: saved.attemptNo,
          submittedAt: saved.submittedAt.toISOString(),
        },
      } as const;
    });
  }, dbOverride);
}

export async function syncUserAttempt(
  userId: string,
  input: SyncAttemptPayloadInput,
  dbOverride?: DbClient,
): Promise<ServiceResult<SyncAttemptResponse>> {
  return withDb(async (db) => {
    const paper = await attemptPaper(db, input.testSlug, input.clientAttemptUid);
    if (!paper) {
      return { ok: false, status: 409, code: 'PAPER_CHANGED', message: 'This attempt has no verified paper version. Start a new attempt.' };
    }

    const built = gradeAndBuild({
      paper,
      lang: input.lang,
      partD: input.partD,
      responses: input.responses,
      timeTakenSec: input.timeTakenSec,
      buckets: [],
    });
    if (!built.ok) return built;

    const now = new Date();
    const parsedSubmittedAt = new Date(input.submittedAt);
    const clampedSubmittedAt = parsedSubmittedAt.getTime() > now.getTime() ? now : parsedSubmittedAt;

    return db.transaction(async (tx) => {
      const nextAttemptNo = await lockProfileAndNextAttemptNo(tx, userId, paper.testId);
      if (nextAttemptNo === null) {
        return {
          ok: false,
          status: 404,
          code: 'PROFILE_NOT_FOUND',
          message: 'User profile not found.',
        } as const;
      }

      const saved = await insertAttemptIdempotently(tx, {
        userId,
        paper,
        input,
        built: built.data,
        attemptNo: nextAttemptNo,
        submittedAt: clampedSubmittedAt,
      });
      if (saved.conflict) {
        return {
          ok: false,
          status: 409,
          code: 'ATTEMPT_CONFLICT',
          message: 'A different submission is already saved for this attempt ID.',
        } as const;
      }

      if (saved.inserted) {
        await upsertChapterStats(tx, userId, built.data.response.chapters, now);
      }

      return { ok: true, data: { synced: saved.inserted, attemptId: saved.id } } as const;
    });
  }, dbOverride);
}

export async function getUserAttemptById(
  userId: string,
  attemptId: string,
  dbOverride?: DbClient,
): Promise<ServiceResult<SubmitAttemptResponse>> {
  return withDb(async (db) => {
    const [attempt] = await db
      .select({
        id: testAttempts.id,
        testId: testAttempts.testId,
        versionId: testAttempts.versionId,
        score: testAttempts.score,
        lang: testAttempts.lang,
        partD: testAttempts.partD,
        responsesJson: testAttempts.responsesJson,
        timeTakenSec: testAttempts.timeTakenSec,
        attemptNo: testAttempts.attemptNo,
        submittedAt: testAttempts.submittedAt,
      })
      .from(testAttempts)
      .where(and(eq(testAttempts.id, attemptId), eq(testAttempts.userId, userId)));

    if (!attempt) {
      return { ok: false, status: 404, code: 'ATTEMPT_NOT_FOUND', message: 'Attempt not found.' };
    }

    if (!attempt.versionId) {
      return { ok: false, status: 409, code: 'HISTORICAL_SCORE_ONLY',
        message: 'Saved score: ' + attempt.score + '. Original paper unavailable. Detailed review is disabled.' };
    }
    const paper = await reportPaper(db, attempt.testId, attempt.versionId);
    if (!paper) {
      return { ok: false, status: 409, code: 'PAPER_CHANGED', message: 'This attempt has no verified paper version. Start a new attempt.' };
    }

    const buckets = await readHistogram(db, attempt.testId);
    const built = gradeAndBuild({
      paper,
      lang: attempt.lang,
      partD: attempt.partD,
      responses: attempt.responsesJson,
      timeTakenSec: attempt.timeTakenSec,
      buckets,
    });
    if (!built.ok) return built;

    return {
      ok: true,
      data: {
        ...built.data.response,
        summary: paper.summary,
        attemptId: attempt.id,
        attemptNo: attempt.attemptNo,
        submittedAt: attempt.submittedAt.toISOString(),
      },
    };
  }, dbOverride);
}
