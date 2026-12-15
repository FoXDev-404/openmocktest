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
  return { summary, href };
}
