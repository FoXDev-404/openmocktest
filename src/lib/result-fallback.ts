import { EXAM_HUBS } from '@/config/exams';
import { setSlugFromTestSlug } from '@/config/routes';
import type { GradeResponse, TestSummary } from '@/types/domain';

const hubsByPrefix = [...EXAM_HUBS].sort((a, b) => b.id.length - a.id.length);
const legacyNtpcHub = EXAM_HUBS.find((hub) => hub.id === 'rrb-ntpc-graduate');

function titleCaseSlug(value: string): string {
  return value
    .split('-')
    .filter(Boolean)
    .map((part) => `${part[0]?.toUpperCase() ?? ''}${part.slice(1)}`)
    .join(' ');
}

export function deriveFallbackTestSummary(
  testSlug: string,
  result?: GradeResponse | null,
): TestSummary {
  const matchedHub =
    hubsByPrefix.find((hub) => testSlug.startsWith(`${hub.id}-`)) ?? null;
  const legacyNtpc = !matchedHub && testSlug.startsWith('rrb-ntpc-');
  const examSlug = matchedHub?.id ?? (legacyNtpc ? legacyNtpcHub?.id ?? 'rrb-ntpc-graduate' : 'ssc-gd');
  const examNameEn =
    matchedHub?.name ??
    (legacyNtpc ? legacyNtpcHub?.name ?? 'RRB NTPC Graduate' : titleCaseSlug(examSlug));
  const setSlug = matchedHub
    ? setSlugFromTestSlug(matchedHub.id, testSlug)
    : legacyNtpc
      ? testSlug.slice('rrb-ntpc-'.length)
      : testSlug;
  const totalQuestions = result
    ? result.correct + result.wrong + result.unattempted || result.solutions.length || 80
    : 80;
  const totalMarks = result?.totalMarks ?? totalQuestions;
  const marksCorrect =
    totalQuestions > 0 ? Number((totalMarks / totalQuestions).toFixed(2)) : 1;

  const examLanguage = testSlug.endsWith('-hi')
    ? 'hi'
    : testSlug.endsWith('-en')
      ? 'en'
      : null;

  return {
    slug: testSlug,
    setSlug,
    examSlug,
    language: examLanguage,
    examNameEn,
    examNameHi: examNameEn,
    titleEn: titleCaseSlug(setSlug),
    titleHi: titleCaseSlug(setSlug),
    kind: setSlug.startsWith('chapter-')
      ? 'pyq_chapter'
      : /pyq|shift-?\d+/i.test(setSlug)
        ? 'pyq_shift'
        : 'full',
    durationSec: 3600,
    totalQuestions,
    totalMarks,
    marksCorrect,
    marksWrong: result?.wrong
      ? Number(((result.correct * marksCorrect - result.score) / result.wrong).toFixed(2))
      : 0,
    cutoff: result?.cutoff ?? null,
    youtubeUrl: null,
    sourceLabel: null,
    startsAt: null,
  };
}
