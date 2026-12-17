import 'server-only';
import { eq } from 'drizzle-orm';
import { notFound, redirect } from 'next/navigation';
import { z } from 'zod';
import { profiles } from '@/db/schema';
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
import { loadPublishedPaperFromDb } from './papers';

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
    const paper = await loadPublishedPaperFromDb(attempt.data.testSlug, db);
    if (!paper) return null;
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
        previews: paper.previews,
      },
    };
  }, dbOverride);
}

export async function loadDashboardReport(rawAttemptId: string): Promise<DashboardReportData> {
  const auth = await requireUser();
  if (!auth.ok) {
    redirect(ROUTES.login + '?next=' + encodeURIComponent(reportPath(rawAttemptId)));
  }
  const built = await buildDashboardReport(auth.user.id, rawAttemptId);
  if (!built) notFound();
  return { view: 'report', profile: built.profile, report: built.report };
}
