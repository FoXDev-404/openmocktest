import { z } from 'zod';
import { EXAM_HUBS } from '@/config/exams';
import { ROUTES, resolvePublicExamHubSlug } from '@/config/routes';
import type { Lang, PublicQuestion, TestSummary } from '@/types/domain';

export const supportEmail = 'support@openmocktest.com';
export const issueTypes = [
  'Incorrect Answer Key', 'Incorrect Question', 'Missing Option', 'Duplicate Option',
  'Hindi / English Translation Issue', 'Missing / Unclear Diagram', 'Incorrect Explanation',
  'Formatting Issue', 'Wrong Topic', 'Other Feedback',
] as const;

export function questionReportHref(
  test: Pick<TestSummary, 'slug' | 'examSlug' | 'language'>,
  question: Pick<PublicQuestion, 'id' | 'externalId'> | null,
  number: number,
  lang: Lang,
) {
  const params = new URLSearchParams({
    exam: resolvePublicExamHubSlug(test.examSlug, test.slug),
    paper: test.slug,
    q: String(number),
    lang: test.language ?? lang,
  });
  if (question) {
    params.set('qid', question.id);
    if (question.externalId) params.set('source', question.externalId);
  }
  return ROUTES.contact + '?' + params.toString();
}

const sourceId = z.string().regex(/^[a-zA-Z0-9._-]{1,250}$/);
const paperName = z.string().trim().max(250).regex(/^[^\p{Cc}\p{Cs}\p{Zl}\p{Zp}]*$/u);
const questionNumber = z.string().regex(/^[1-9]\d{0,3}$/);
const validExam = (slug: string) =>
  slug === 'daily-quiz' || slug === 'other' || EXAM_HUBS.some((hub) => hub.id === slug);

const reportInputBase = z.strictObject({
  exam: z.string().max(100).refine(validExam), paper: paperName, questionNo: z.union([questionNumber, z.literal('')]),
  lang: z.enum(['en', 'hi']), issueType: z.enum(issueTypes),
  details: z.string().max(500).regex(/^[^\p{Cs}\u0000]*$/u).transform(v => v.trim().replace(/\s+/gu, ' ')),
  id: z.uuid().optional(), source: sourceId.optional(),
});

const hasRequiredReportTarget = (v: { exam: string; paper: string; questionNo: string; details: string }) =>
  v.exam === 'other' ? !!v.details : !!v.paper && !!v.questionNo;

export const reportInput = reportInputBase.refine(hasRequiredReportTarget);
export type ReportInput = z.infer<typeof reportInput>;

export const reportSubmissionInput = reportInputBase
  .extend({ turnstileToken: z.string().trim().min(1).max(2048).optional() })
  .refine(hasRequiredReportTarget);
export type ReportSubmissionInput = z.infer<typeof reportSubmissionInput>;

/**
 * Derive a rate-limit target key for a report, explicitly excluding `details`
 * so one-character edits in free text cannot bypass per-IP + target throttling.
 */
export function reportTargetKey(
  input: Pick<ReportInput, 'exam' | 'paper' | 'questionNo' | 'id'>,
): string {
  if (input.id) return `id:${input.id.toLowerCase()}`;
  const paper = input.paper.trim().toLowerCase().slice(0, 120);
  return `${input.exam}:${paper}:${input.questionNo || 'general'}`;
}
export const reportStates = ['new', 'reviewing', 'correction', 'resolved', 'dismissed'] as const;
export const inboxQuery = z.strictObject({
  state: z.enum(['all', ...reportStates]), page: z.int().min(0).max(100000),
  issue: z.enum(['all', ...issueTypes]),
});
export const reportAction = z.strictObject({
  id: z.uuid(), revision: z.int().min(0), action: z.enum(['reviewing', 'correction', 'resolved', 'dismissed', 'reopen']),
  note: z.string().trim().max(500),
}).refine(v => !['resolved', 'dismissed'].includes(v.action) || !!v.note);
export type ReportAction = z.infer<typeof reportAction>;
export const reportPageSize = 10;

export function reportContext(params: Pick<URLSearchParams, 'get'>) {
  const rawExam = params.get('exam') ?? 'rrb-ntpc';
  const rawPaper = params.get('paper') ?? '';
  const exam =
    rawExam === 'rrb-ntpc' ? resolvePublicExamHubSlug(rawExam, rawPaper) : rawExam;
  return {
    exam: validExam(exam) ? exam : 'other',
    paper: paperName.safeParse(rawPaper).data ?? '',
    questionNo: questionNumber.safeParse(params.get('q')).data ?? '',
    lang: params.get('lang') === 'hi' ? 'hi' : 'en',
    id: z.uuid().safeParse(params.get('qid')).data,
    source: sourceId.safeParse(params.get('source')).data,
  };
}

type Fields = Pick<ReturnType<typeof reportContext>, 'exam' | 'paper' | 'questionNo' | 'lang'> & {
  details: string;
  issueType: string;
};

export function buildQuestionReport(fields: Fields, context: ReturnType<typeof reportContext>) {
  const { exam, paper, questionNo, lang, issueType, details } = fields;
  if (!validExam(exam) || !z.enum(issueTypes).safeParse(issueType).success ||
      !paperName.safeParse(paper).success || (exam !== 'other' && !paper.trim()) ||
      ((questionNo || exam !== 'other') && !questionNumber.safeParse(questionNo).success) ||
      !z.string().max(500).regex(/^[^\p{Cs}]*$/u).safeParse(details).success ||
      (exam === 'other' && !details.trim())) return null;

  // Edited metadata must never carry a stale question ID from another paper.
  const original = exam === context.exam && paper === context.paper &&
    questionNo === context.questionNo && lang === context.lang;
  const examName = EXAM_HUBS.find((hub) => hub.id === exam)?.name ??
    (exam === 'daily-quiz' ? 'Daily Quiz' : 'Other / Site Issue');
  const shift = /-(\d{4}-\d{2}-\d{2})-shift-(\d+)-(en|hi)$/.exec(paper.trim());
  const lines = ['Exam: ' + examName];
  if (paper.trim()) lines.push('Paper: ' + paper.trim());
  if (shift && z.iso.date().safeParse(shift[1]).success) {
    lines.push('Date: ' + shift[1], 'Shift: ' + shift[2]);
  }
  if (questionNo) lines.push('Question #: ' + questionNo);
  if (original && context.id) lines.push('Question ID: ' + context.id);
  if (original && context.source) lines.push('Source ID: ' + context.source);
  lines.push('Language: ' + (lang === 'hi' ? 'Hindi (हिंदी)' : 'English'), 'Issue: ' + issueType);
  if (details.trim()) lines.push('Details: ' + details.trim().replace(/\s+/gu, ' '));

  const summary = lines.join('\n');
  const subject = '[OpenMockTest Correction] ' + examName + (questionNo ? ' Q' + questionNo : '') + ' — ' + issueType;
  const href = 'mailto:' + supportEmail + '?subject=' + encodeURIComponent(subject) +
    '&body=' + encodeURIComponent(lines.join('\r\n'));
  return { summary, href, input: { exam, paper, questionNo, lang, details, issueType, ...(original ? { id: context.id, source: context.source } : {}) } };
}
