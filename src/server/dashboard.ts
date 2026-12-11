import 'server-only';

import { asc, desc, eq, sql } from 'drizzle-orm';
import type { DbClient } from '@/db/client';
import { chapters, exams, mockTests, testAttempts, userChapterStats } from '@/db/schema';
import { withDb } from '@/server/http';
import type {
  DashboardAttemptSummary,
  DashboardBestScore,
  DashboardChapterStat,
  DashboardSummary,
} from '@/types/domain';

export async function getDashboardSummary(
  userId: string,
  dbOverride?: DbClient,
): Promise<DashboardSummary> {
  return withDb(async (db) => {
    const recentRows = await db
      .select({
        id: testAttempts.id,
        testSlug: mockTests.slug,
        setSlug: mockTests.setSlug,
        examSlug: exams.slug,
        kind: mockTests.kind,
        titleEn: mockTests.titleEn,
        titleHi: mockTests.titleHi,
        score: testAttempts.score,
        totalMarks: mockTests.totalMarks,
        correct: testAttempts.correct,
        wrong: testAttempts.wrong,
        unattempted: testAttempts.unattempted,
        accuracy: testAttempts.accuracy,
        timeTakenSec: testAttempts.timeTakenSec,
        attemptNo: testAttempts.attemptNo,
        lang: testAttempts.lang,
        partD: testAttempts.partD,
        submittedAt: testAttempts.submittedAt,
      })
      .from(testAttempts)
      .innerJoin(mockTests, eq(testAttempts.testId, mockTests.id))
      .innerJoin(exams, eq(mockTests.examId, exams.id))
      .where(eq(testAttempts.userId, userId))
      .orderBy(desc(testAttempts.submittedAt))
      .limit(30);

    const bestRows = await db
      .select({
        testSlug: mockTests.slug,
        setSlug: mockTests.setSlug,
        examSlug: exams.slug,
        kind: mockTests.kind,
        titleEn: mockTests.titleEn,
        titleHi: mockTests.titleHi,
        totalMarks: mockTests.totalMarks,
        bestScore: sql<string>`max(${testAttempts.score})`,
        attemptsCount: sql<number>`count(*)::int`,
        latestSubmittedAt: sql<Date>`max(${testAttempts.submittedAt})`,
      })
      .from(testAttempts)
      .innerJoin(mockTests, eq(testAttempts.testId, mockTests.id))
      .innerJoin(exams, eq(mockTests.examId, exams.id))
      .where(eq(testAttempts.userId, userId))
      .groupBy(
        mockTests.id,
        mockTests.slug,
        mockTests.setSlug,
        mockTests.titleEn,
        mockTests.titleHi,
        mockTests.kind,
        mockTests.totalMarks,
        exams.slug,
      )
      .orderBy(desc(sql`max(${testAttempts.submittedAt})`));

    const chapterRows = await db
      .select({
        chapterId: chapters.id,
        chapterSlug: chapters.slug,
        subjectKey: chapters.subjectKey,
        nameEn: chapters.nameEn,
        nameHi: chapters.nameHi,
        attempted: userChapterStats.attempted,
        correct: userChapterStats.correct,
        wrong: userChapterStats.wrong,
        unattempted: userChapterStats.unattempted,
        updatedAt: userChapterStats.updatedAt,
      })
      .from(userChapterStats)
      .innerJoin(chapters, eq(userChapterStats.chapterId, chapters.id))
      .where(eq(userChapterStats.userId, userId))
      .orderBy(asc(chapters.sortOrder));

    const recentAttempts: DashboardAttemptSummary[] = recentRows.map((row) => ({
      id: row.id,
      testSlug: row.testSlug,
      setSlug: row.setSlug,
      examSlug: row.examSlug,
      kind: row.kind,
      titleEn: row.titleEn,
      titleHi: row.titleHi,
      score: Number(row.score),
      totalMarks: Number(row.totalMarks),
      correct: row.correct,
      wrong: row.wrong,
      unattempted: row.unattempted,
      accuracy: Number(row.accuracy),
      timeTakenSec: row.timeTakenSec,
      attemptNo: row.attemptNo,
      lang: row.lang,
      partD: row.partD,
      submittedAt: row.submittedAt.toISOString(),
    }));

    const bestScores: DashboardBestScore[] = bestRows.map((row) => ({
      testSlug: row.testSlug,
      setSlug: row.setSlug,
      examSlug: row.examSlug,
      kind: row.kind,
      titleEn: row.titleEn,
      titleHi: row.titleHi,
      bestScore: Number(row.bestScore),
      totalMarks: Number(row.totalMarks),
      attemptsCount: row.attemptsCount,
      latestSubmittedAt: new Date(row.latestSubmittedAt).toISOString(),
    }));

    const chapterStats: DashboardChapterStat[] = chapterRows.map((row) => ({
      chapterId: row.chapterId,
      chapterSlug: row.chapterSlug,
      subjectKey: row.subjectKey,
      nameEn: row.nameEn,
      nameHi: row.nameHi,
      attempted: row.attempted,
      correct: row.correct,
      wrong: row.wrong,
      unattempted: row.unattempted,
      accuracy: row.attempted ? Math.round((row.correct * 10_000) / row.attempted) / 100 : 0,
      updatedAt: row.updatedAt.toISOString(),
    }));

    return { recentAttempts, bestScores, chapterStats };
  }, dbOverride);
}
