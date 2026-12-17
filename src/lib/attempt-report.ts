import { scoreBand } from '@/lib/grading';
import type {
  ExamPatternSection,
  Lang,
  MockTestKind,
  ScoreBand,
  SolutionQuestion,
  TestSummary,
} from '@/types/domain';

export const REPORT_TABS = ['result', 'review', 'solutions'] as const;
export type ReportTab = (typeof REPORT_TABS)[number];

export type ReportSolutionInput = Pick<
  SolutionQuestion,
  'sectionCode' | 'selectedIndex' | 'correctIndex' | 'timeSpentSec'
>;

export type ReportSectionInput = Pick<
  ExamPatternSection,
  'code' | 'nameEn' | 'nameHi' | 'sortOrder'
>;

export type ReportSubject = {
  code: string;
  nameEn: string | null;
  nameHi: string | null;
  correct: number;
  total: number;
  attempted: number;
  accuracy: number | null;
  timeSpentSec: number;
};

export type ReportSubjectSummary = {
  subjects: ReportSubject[];
  hasTiming: boolean;
};

function isSelectedOption(value: ReportSolutionInput['selectedIndex']): boolean {
  return value === 0 || value === 1 || value === 2 || value === 3;
}

/**
 * Groups graded solutions by exam section so both the Performance Overview and
 * Subject-wise Time Analysis tables use one consistent, paper-derived row set.
 */
export function buildReportSubjects(
  solutions: readonly ReportSolutionInput[],
  sections: readonly ReportSectionInput[],
): ReportSubjectSummary {
  const stats = new Map<
    string,
    { correct: number; total: number; attempted: number; timeSpentSec: number }
  >();
  let hasTiming = false;
  for (const question of solutions) {
    let entry = stats.get(question.sectionCode);
    if (!entry) {
      entry = { correct: 0, total: 0, attempted: 0, timeSpentSec: 0 };
      stats.set(question.sectionCode, entry);
    }
    entry.total += 1;
    if (isSelectedOption(question.selectedIndex)) {
      entry.attempted += 1;
      if (question.selectedIndex === question.correctIndex) entry.correct += 1;
    }
    const seconds = question.timeSpentSec;
    if (typeof seconds === 'number' && Number.isFinite(seconds)) {
      hasTiming = true;
      if (seconds > 0) entry.timeSpentSec += seconds;
    }
  }

  const sectionByCode = new Map(sections.map((section) => [section.code, section]));
  const subjects: ReportSubject[] = [...stats.entries()].map(([code, entry]) => {
    const section = sectionByCode.get(code);
    return {
      code,
      nameEn: section?.nameEn ?? null,
      nameHi: section?.nameHi ?? null,
      correct: entry.correct,
      total: entry.total,
      attempted: entry.attempted,
      accuracy:
        entry.attempted > 0 ? Math.round((entry.correct * 1000) / entry.attempted) / 10 : null,
      timeSpentSec: entry.timeSpentSec,
    };
  });
  subjects.sort((a, b) => {
    const orderA = sectionByCode.get(a.code)?.sortOrder;
    const orderB = sectionByCode.get(b.code)?.sortOrder;
    if (orderA !== undefined && orderB !== undefined) return orderA - orderB || a.code.localeCompare(b.code);
    if (orderA !== undefined) return -1;
    if (orderB !== undefined) return 1;
    return a.code.localeCompare(b.code);
  });
  return { subjects, hasTiming };
}

export type ReportKpi =
  | { key: 'score'; score: number; totalMarks: number }
  | { key: 'accuracy'; accuracy: number; attempted: number }
  | { key: 'percentile'; percentile: number }
  | { key: 'time'; timeTakenSec: number }
  | { key: 'band'; band: ScoreBand };

/**
 * Four report KPI cards in mockup order. Panel 4's rank has no backing data, so
 * the third card shows the real percentile when the histogram has enough attempts
 * and otherwise falls back to time taken.
 */
export function buildReportKpis(input: {
  score: number;
  totalMarks: number;
  accuracy: number;
  attempted: number;
  percentile: number | null;
  timeTakenSec: number;
}): ReportKpi[] {
  return [
    { key: 'score', score: input.score, totalMarks: input.totalMarks },
    { key: 'accuracy', accuracy: input.accuracy, attempted: input.attempted },
    input.percentile !== null
      ? { key: 'percentile', percentile: input.percentile }
      : { key: 'time', timeTakenSec: input.timeTakenSec },
    { key: 'band', band: scoreBand(input.score, input.totalMarks) },
  ];
}

export type ReportBandCopyKey = 'reportBandHigh' | 'reportBandMid' | 'reportBandLow';

export function reportBandKey(band: ScoreBand): ReportBandCopyKey {
  if (band === 'high') return 'reportBandHigh';
  if (band === 'mid') return 'reportBandMid';
  return 'reportBandLow';
}

export type ReportKindCopyKey =
  | 'reportKindMock'
  | 'reportKindSubject'
  | 'reportKindPyqShift'
  | 'reportKindPyqSubject'
  | 'reportKindPyqChapter';

const KIND_KEYS: Record<MockTestKind, ReportKindCopyKey> = {
  full: 'reportKindMock',
  subject: 'reportKindSubject',
  pyq_shift: 'reportKindPyqShift',
  pyq_subject: 'reportKindPyqSubject',
  pyq_chapter: 'reportKindPyqChapter',
};

export function reportKindKey(kind: MockTestKind): ReportKindCopyKey {
  return KIND_KEYS[kind];
}

export function reportTitle(
  test: Pick<TestSummary, 'titleEn' | 'titleHi' | 'examNameEn' | 'examNameHi'>,
  lang: Lang,
): string {
  const title = (lang === 'hi' ? test.titleHi : test.titleEn).trim();
  const exam = (lang === 'hi' ? test.examNameHi : test.examNameEn).trim();
  if (!exam) return title;
  const lowerTitle = title.toLowerCase();
  const alreadyPrefixed =
    lowerTitle.startsWith(exam.toLowerCase()) ||
    lowerTitle.startsWith(test.examNameEn.trim().toLowerCase());
  return alreadyPrefixed ? title : `${exam} – ${title}`;
}

export function formatReportPercent(value: number): string {
  if (!Number.isFinite(value)) return '—';
  const rounded = Math.round(value * 10) / 10;
  return `${Number.isInteger(rounded) ? rounded : rounded.toFixed(1)}%`;
}

export function formatReportMinutes(seconds: number): number {
  if (!Number.isFinite(seconds) || seconds <= 0) return 0;
  return Math.round(seconds / 60);
}

export function formatReportTimestamp(iso: string, lang: Lang): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  const datePart = new Intl.DateTimeFormat(lang === 'hi' ? 'hi-IN' : 'en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  }).format(date);
  const timePart = new Intl.DateTimeFormat('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone: 'Asia/Kolkata',
  })
    .format(date)
    .toLowerCase()
    .replace(/\s+/g, ' ');
  return `${datePart}, ${timePart} IST`;
}
