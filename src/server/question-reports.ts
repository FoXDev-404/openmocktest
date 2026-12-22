import 'server-only';
import { createHash } from 'node:crypto';
import { and, desc, eq, sql } from 'drizzle-orm';
import { resolvePublicExamHubSlug } from '@/config/routes';
import type { DbClient } from '@/db/client';
import { catalogEvents, exams, mockTests, mockTestQuestions, questionReports, questions } from '@/db/schema';
import { inboxQuery, reportAction, reportPageSize, type ReportInput } from '@/lib/question-report';
import { bankQuestion } from '@/lib/question-bank';
import { istDateString } from './daily-quiz';
import { withDb } from './http';
import { member, questionDetail } from './question-bank';

async function matchQuestion(db: DbClient, report: ReportInput) {
  if (!report.id || !report.paper || !report.questionNo) return null;
  const [row] = await db.select({ id: questions.id, source: questions.externalId, exam: exams.slug, language: mockTests.language })
    .from(mockTestQuestions)
    .innerJoin(questions, eq(questions.id, mockTestQuestions.questionId))
    .innerJoin(mockTests, eq(mockTests.id, mockTestQuestions.testId))
    .innerJoin(exams, eq(exams.id, mockTests.examId))
    .where(and(eq(questions.id, report.id), eq(questions.status, 'published'), eq(mockTests.slug, report.paper),
      eq(mockTests.isPublished, true), eq(mockTestQuestions.position, Number(report.questionNo))));
  if (!row || (report.source && row.source !== report.source) || (row.language && row.language !== report.lang) ||
      resolvePublicExamHubSlug(row.exam, report.paper) !== report.exam) return null;
  return row.id;
}

export async function submitReport(report: ReportInput, override?: DbClient) {
  return withDb(async db => {
    const questionId = await matchQuestion(db, report);
    const { exam, paper, questionNo, issueType, lang, details } = report;
    const payload = { exam, paper, questionNo, issueType, lang, details,
      ...(questionId ? { id: questionId, source: report.source } : {}) };
    const fingerprint = createHash('sha256').update(JSON.stringify([istDateString(), payload])).digest('hex');
    await db.insert(questionReports).values({ report: payload, questionId, fingerprint }).onConflictDoNothing();
  }, override);
}

export async function reportInbox(actor: string, input: unknown, override?: DbClient) {
  const parsed = inboxQuery.safeParse(input);
  if (!parsed.success) return null;
  const { state, page, issue } = parsed.data;
  return withDb(async db => {
    const role = await member(db, actor);
    if (!role) return null;
    const rows = await db.select().from(questionReports).where(and(
      state === 'all' ? undefined : eq(questionReports.state, state),
      issue === 'all' ? undefined : sql`${questionReports.report}->>'issueType' = ${issue}`,
    )).orderBy(desc(questionReports.createdAt), desc(questionReports.id)).limit(reportPageSize + 1).offset(page * reportPageSize);
    return { more: rows.length > reportPageSize, canManage: role !== 'reviewer',
      canDraft: role === 'question_manager' || role === 'super_admin',
      items: rows.slice(0, reportPageSize).map(({ id, state, report, revision, questionId, draftId, note, createdAt }) =>
        ({ id, state, report, revision, questionId, draftId, note, createdAt: createdAt.toISOString() })) };
  }, override);
}

export async function manageReport(actor: string, input: unknown, override?: DbClient) {
  const parsed = reportAction.safeParse(input);
  if (!parsed.success) return 'invalid' as const;
  const cmd = parsed.data;
  return withDb(db => db.transaction(async tx => {
    const role = await member(tx, actor);
    if (!role || role === 'reviewer' || (cmd.action === 'correction' && role !== 'question_manager' && role !== 'super_admin')) {
      return 'forbidden' as const;
    }
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext('openmocktest:catalog-review'))`);
    const [row] = await tx.select().from(questionReports).where(eq(questionReports.id, cmd.id)).for('update');
    if (!row || row.revision !== cmd.revision) return 'conflict' as const;
    const closed = row.state === 'resolved' || row.state === 'dismissed';
    if (closed !== (cmd.action === 'reopen') || (cmd.action === 'reviewing' && row.state !== 'new')) return 'invalid' as const;
    let draftId = row.draftId;
    if (cmd.action === 'correction') {
      if (!row.questionId || draftId) return 'invalid' as const;
      const scoped = Object.assign(tx, { $client: db.$client });
      if (await matchQuestion(scoped, row.report) !== row.questionId) return 'unmatched' as const;
      const detail = await questionDetail(actor, row.questionId, scoped);
      if (!detail?.original) return 'unmatched' as const;
      if (detail.expected && !['publish', 'direct'].includes(detail.history[0]?.action ?? '')) return 'pending' as const;
      const question = bankQuestion.safeParse(detail.original);
      if (!question.success) return 'unmatched' as const;
      // Student text is evidence only. Seed the editor from the current question, never the complaint.
      const [draft] = await tx.insert(catalogEvents).values({
        targetId: row.questionId, action: 'save', actorId: actor, authorId: actor,
        sequence: (detail.history[0]?.sequence ?? 0) + 1, baseline: detail.baseline,
        content: { kind: 'question', id: row.questionId, question: question.data, reportId: row.id, needsEdit: true },
      }).returning({ id: catalogEvents.id });
      if (!draft) throw new Error('Missing correction draft');
      draftId = draft.id;
    }
    await tx.update(questionReports).set({ state: cmd.action === 'reopen' ? (draftId ? 'correction' : 'reviewing') : cmd.action,
      actorId: actor, revision: row.revision + 1, draftId, note: cmd.note || row.note, updatedAt: new Date() })
      .where(eq(questionReports.id, row.id));
    return 'saved' as const;
  }), override);
}
