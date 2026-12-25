import 'server-only';
import { cache } from 'react';
import { and, eq, isNull } from 'drizzle-orm';
import { notFound, redirect } from 'next/navigation';
import { z } from 'zod';
import { profiles, mockTests, testAttempts } from '@/db/schema';
import type { DbClient } from '@/db/client';
import { ROUTES, reportPath } from '@/config/routes';
import type {
  ExamPatternSection,
  Lang,
  ResultPreviews,
  SubmitAttemptResponse,
  TestSummary,
} from '@/types/domain';
import { requireUser } from './auth';
import { getUserAttemptById } from './attempts';
import { withDb } from './http';
import { loadResultPreviews } from './papers';

export type ReportProfile = {
  display_name: string | null;
  preferred_lang: Lang;
};

export type DashboardReport = {
  attemptId: string;
  attemptNo: number;
  submittedAt: string;
  result: SubmitAttemptResponse;
  test: TestSummary;
  sections: ExamPatternSection[];
  previews: ResultPreviews | undefined;
};

export type DashboardReportData = {
  view: 'report';
  profile: ReportProfile;
  report: DashboardReport;
};

const attemptIdSchema = z.uuid();

/**
 * Loads one owner-scoped attempt report. Every DB call runs sequentially inside a
 * single request-scoped connection for the max:1 Supavisor pooler.
 */
export async function buildDashboardReport(
  userId: string,
  attemptId: string,
  dbOverride?: DbClient,
): Promise<{ profile: ReportProfile; report: DashboardReport } | null> {
  const parsedId = attemptIdSchema.safeParse(attemptId);
  if (!parsedId.success) return null;
  return withDb(async (db) => {
    const attempt = await getUserAttemptById(userId, parsedId.data, db);
    if (!attempt.ok) return null;
    const paper = attempt.data.summary;
    if (!paper) return null;
    const [test] = await db.select({ examId: mockTests.examId }).from(mockTests)
      .where(eq(mockTests.slug, attempt.data.testSlug));
    const [profile] = await db
      .select({
        display_name: profiles.displayName,
        preferred_lang: profiles.preferredLang,
      })
      .from(profiles)
      .where(eq(profiles.id, userId))
      .limit(1);
    if (!profile) throw new Error('Profile unavailable');

    return {
      profile,
      report: {
        attemptId: attempt.data.attemptId,
        attemptNo: attempt.data.attemptNo,
        submittedAt: attempt.data.submittedAt,
        result: attempt.data,
        test: paper.test,
        sections: paper.sections,
        previews: test ? await loadResultPreviews(db, test.examId, attempt.data.testSlug) : undefined,
      },
    };
  }, dbOverride);
}

export const loadDashboardReport = cache(async function loadDashboardReport(
  rawAttemptId: string,
): Promise<DashboardReportData | { view: 'historical'; score: string; lang: Lang }> {
  const auth = await requireUser();
  if (!auth.ok) {
    redirect(ROUTES.login + '?next=' + encodeURIComponent(reportPath(rawAttemptId)));
  }
  const built = await buildDashboardReport(auth.user.id, rawAttemptId);
  if (!built) {
    if (!attemptIdSchema.safeParse(rawAttemptId).success) notFound();
    const [legacy] = await withDb(db => db.select({ score: testAttempts.score, lang: testAttempts.lang })
      .from(testAttempts).where(and(eq(testAttempts.id, rawAttemptId),
        eq(testAttempts.userId, auth.user.id), isNull(testAttempts.versionId))));
    if (!legacy) notFound();
    return { view: 'historical', ...legacy };
  }
  return { view: 'report', profile: built.profile, report: built.report };
});
