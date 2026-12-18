import { parseSscCglPaperSlug, sscCglPyqAttemptPath, sscCglPyqDetailPath } from '@/config/routes';
import { pickRelatedShifts } from '@/lib/ntpc-graduate';
import { SSC_CGL_CHAPTERS, type SscCglChapter } from '@/lib/ssc-cgl-chapters';
import type { CatalogTest } from '@/server/catalog';
import type { Lang, PaperPayload, SubjectKey } from '@/types/domain';

/** Official Tier 1 paper size used to flag the seven short source shifts. */
export const SSC_CGL_FULL_QUESTIONS = 100;

const SSC_CGL_SHIFT_SLUG =
  /^ssc-cgl-(\d{4})-(\d{2})-(\d{2})-shift-(\d+)-(en|hi)$/;

const MONTHS_EN = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

const MONTHS_HI = [
  'जनवरी',
  'फरवरी',
  'मार्च',
  'अप्रैल',
  'मई',
  'जून',
  'जुलाई',
  'अगस्त',
  'सितंबर',
  'अक्टूबर',
  'नवंबर',
  'दिसंबर',
] as const;

export type SscCglShiftItem = {
  /** Date + shift key without the exam prefix, e.g. `2025-09-12-shift-1`. */
  baseSlug: string;
  dateIso: string;
  year: string;
  dateLabelEn: string;
  dateLabelHi: string;
  shiftNumber: number;
  titleEn: string;
  titleHi: string;
  fullTitleEn: string;
  fullTitleHi: string;
  totalQuestions: number;
  durationMin: number;
  totalMarks: number;
  isComplete: boolean;
  enTest: CatalogTest | null;
  hiTest: CatalogTest | null;
};

export type SscCglCompletenessFilter = 'all' | 'full' | 'short';

export type SscCglSectionSummary = {
  code: string;
  nameEn: string;
  nameHi: string;
  questionCount: number;
  maxMarks: number;
};

export type SscCglSyllabusGroupKey = 'reasoning' | 'gk' | 'maths' | 'english';

export type SscCglSyllabusGroup = {
  key: SscCglSyllabusGroupKey;
  titleEn: string;
  titleHi: string;
  badgeEn: string;
  badgeHi: string;
  chapters: readonly SscCglChapter[];
};

export type SscCglHubLocaleCopy = {
  bcHome: string;
  bcMockTests: string;
  bcSscCgl: string;
  authority: string;
  heroTitle: string;
  heroSubtitle: string;
  heroDesc: string;
  chips: readonly string[];
  highlightsTitle: string;
  highlights: readonly (readonly [string, string])[];
  navTabs: readonly { id: string; label: string }[];
  practiceHeading: string;
  practiceSub: string;
  pyqTitle: string;
  pyqSub: string;
  pyqTabAll: string;
  pyqTabFull: string;
  pyqTabShort: string;
  pyqDateLabel: string;
  allDates: string;
  yearGroupSuffix: string;
  shiftWord: string;
  attemptBtn: string;
  resumeBtn: string;
  langEn: string;
  langHi: string;
  viewAllPyqs: string;
  viewAllMocks: string;
  pyqEmpty: string;
  resetFilters: string;
  mockTitle: string;
  mockSub: string;
  mockEmptyTitle: string;
  mockEmptyDesc: string;
  mockFallbackLink: string;
  aboutTitle: string;
  aboutDesc: string;
  aboutRows: readonly (readonly [string, string])[];
  patternTitle: string;
  patternSub: string;
  patternCols: readonly [string, string, string];
  patternRows: readonly (readonly [string, string, string])[];
  patternTotalLabel: string;
  patternNote: string;
  syllabusTitle: string;
  syllabusSub: string;
  syllabusTopicBadge: string;
  selectionTitle: string;
  selectionSub: string;
  selectionSteps: readonly { label: string; sub: string }[];
  selectionNote: string;
  strategyTitle: string;
  strategySub: string;
  strategyPoints: readonly string[];
  strategyLinks: { revision: string; typing: string };
  faqTitle: string;
  faqs: readonly (readonly [string, string])[];
  questionsWord: string;
  minWord: string;
  marksWord: string;
  partialBadge: string;
  listing: Record<
    'pyqListHeading' | 'pyqListSub' | 'backToHub' | 'filterYear' | 'allYears' |
    'filterShift' | 'allShifts' | 'filterCompleteness' | 'searchLabel' | 'searchPlaceholder' |
    'pyqRowLabel' | 'showingRange' | 'paginationLabel' | 'previousPage' | 'nextPage' | 'pageLabel' |
    'emptyResults' | 'clearFilters' | 'paperColumn' | 'dateColumn' | 'shiftColumn',
    string
  >;
  detail: Record<
    'backToPapers' | 'paperLabel' | 'patternTitle' | 'previewTitle' | 'previewSub' | 'previewEmpty' |
    'relatedTitle' | 'relatedSub' | 'attemptEnglish' | 'attemptHindi' | 'availableLanguages' |
    'paperLanguage' | 'paperLength' | 'correctMark' | 'wrongMark' | 'durationLabel' |
    'questionLabel' | 'diagramLabel' | 'freePractice',
    string
  > & { patternCols: readonly [string, string, string, string] };
};

export function formatSscCglDateLabel(dateIso: string, lang: Lang): string {
  const parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateIso);
  if (!parts) return dateIso;
  const year = Number(parts[1]);
  const monthIdx = Number(parts[2]) - 1;
  const day = Number(parts[3]);
  const monthName = (lang === 'hi' ? MONTHS_HI : MONTHS_EN)[monthIdx];
  if (!monthName || !Number.isInteger(year) || !Number.isInteger(day) || day < 1 || day > 31) {
    return dateIso;
  }
  const probe = new Date(Date.UTC(year, monthIdx, day));
  if (
    probe.getUTCFullYear() !== year ||
    probe.getUTCMonth() !== monthIdx ||
    probe.getUTCDate() !== day
  ) {
    return dateIso;
  }
  return `${day} ${monthName} ${year}`;
}

/**
 * Groups the reviewed `ssc-cgl-YYYY-MM-DD-shift-N-(en|hi)` rows into 46 bilingual
 * shift pairs. Newest date first, then shift number ascending, matching the NTPC hubs.
 */
export function parseSscCglShifts(tests: readonly CatalogTest[]): SscCglShiftItem[] {
  const map = new Map<string, SscCglShiftItem>();

  for (const test of tests) {
    if (test.kind !== 'pyq_shift') continue;
    const match = SSC_CGL_SHIFT_SLUG.exec(test.slug);
    if (!match) continue;
    const year = match[1] ?? '';
    const month = match[2] ?? '';
    const day = match[3] ?? '';
    const shiftNumber = Number(match[4] ?? '0');
    const lang: Lang = match[5] === 'hi' ? 'hi' : 'en';
    if (!year || !month || !day || !Number.isInteger(shiftNumber) || shiftNumber <= 0) continue;

    const dateIso = `${year}-${month}-${day}`;
    const baseSlug = `${dateIso}-shift-${shiftNumber}`;
    let entry = map.get(baseSlug);
    if (!entry) {
      const dateLabelEn = formatSscCglDateLabel(dateIso, 'en');
      const dateLabelHi = formatSscCglDateLabel(dateIso, 'hi');
      entry = {
        baseSlug,
        dateIso,
        year,
        dateLabelEn,
        dateLabelHi,
        shiftNumber,
        titleEn: `${dateLabelEn} — Shift ${shiftNumber}`,
        titleHi: `${dateLabelHi} — शिफ्ट ${shiftNumber}`,
        fullTitleEn: `SSC CGL Tier 1 2025 · ${dateLabelEn} (Shift ${shiftNumber})`,
        fullTitleHi: `SSC CGL टियर 1 2025 · ${dateLabelHi} (शिफ्ट ${shiftNumber})`,
        totalQuestions: test.totalQuestions,
        durationMin: Math.max(1, Math.round(test.durationSec / 60)),
        totalMarks: Number(test.totalMarks),
        isComplete: test.totalQuestions >= SSC_CGL_FULL_QUESTIONS,
        enTest: null,
        hiTest: null,
      };
      map.set(baseSlug, entry);
    }

    if (lang === 'hi') entry.hiTest = test;
    else entry.enTest = test;
  }

  return [...map.values()].sort(
    (a, b) =>
      b.dateIso.localeCompare(a.dateIso) ||
      a.shiftNumber - b.shiftNumber ||
      a.baseSlug.localeCompare(b.baseSlug),
  );
}

export function filterSscCglShifts(
  shifts: readonly SscCglShiftItem[],
  options: {
    completeness?: SscCglCompletenessFilter;
    dateIso?: string;
    year?: string;
    shiftNumber?: number | 'all';
    query?: string;
  } = {},
): SscCglShiftItem[] {
  const completeness = options.completeness ?? 'all';
  const dateIso = options.dateIso ?? 'all';
  const query = options.query?.toLowerCase().trim().replace(/\s+/g, ' ') ?? '';

  return shifts.filter((item) => {
    if (completeness === 'full' && !item.isComplete) return false;
    if (completeness === 'short' && item.isComplete) return false;
    if (dateIso !== 'all' && item.dateIso !== dateIso) return false;
    if (options.year && options.year !== 'all' && item.year !== options.year) return false;
    if (typeof options.shiftNumber === 'number' && item.shiftNumber !== options.shiftNumber) {
      return false;
    }
    return [
      item.dateIso, item.baseSlug, item.titleEn, item.titleHi, item.fullTitleEn, item.fullTitleHi,
      item.enTest?.slug, item.hiTest?.slug,
    ].some((value) => value?.toLowerCase().includes(query));
  });
}

export function sscCglYears(shifts: readonly SscCglShiftItem[]): string[] {
  return [...new Set(shifts.map((item) => item.year))].sort((a, b) => b.localeCompare(a));
}

export function sscCglShiftNumbers(shifts: readonly SscCglShiftItem[]): number[] {
  return [...new Set(shifts.map((item) => item.shiftNumber))].sort((a, b) => a - b);
}

export function sscCglShiftDates(shifts: readonly SscCglShiftItem[]): string[] {
  return [...new Set(shifts.map((item) => item.dateIso))].sort((a, b) => b.localeCompare(a));
}

function resolveSscCglTest(
  item: Pick<SscCglShiftItem, 'enTest' | 'hiTest' | 'baseSlug'>,
  lang: Lang,
): { test: CatalogTest | null; resolvedLang: Lang } {
  const preferred = lang === 'hi' ? item.hiTest : item.enTest;
  if (preferred) return { test: preferred, resolvedLang: lang };
  if (lang === 'hi' && item.enTest) return { test: item.enTest, resolvedLang: 'en' };
  if (lang === 'en' && item.hiTest) return { test: item.hiTest, resolvedLang: 'hi' };
  return { test: null, resolvedLang: lang };
}

export function sscCglShiftDetailHref(
  item: Pick<SscCglShiftItem, 'baseSlug'>,
): string {
  return sscCglPyqDetailPath(item.baseSlug);
}

/** Direct CBT launch (`?lang=...&start=1`) on the chosen paper language. */
export function sscCglShiftLaunchHref(
  item: Pick<SscCglShiftItem, 'enTest' | 'hiTest' | 'baseSlug'>,
  lang: Lang,
): string {
  const { resolvedLang } = resolveSscCglTest(item, lang);
  return sscCglPyqAttemptPath(item.baseSlug, resolvedLang, true);
}

export function resolveSscCglPaperSlug(shifts: readonly SscCglShiftItem[], rawSlug: string) {
  const parsed = parseSscCglPaperSlug(rawSlug);
  if (!parsed) return null;
  const item = shifts.find((shift) => shift.baseSlug === parsed.baseSlug);
  return item ? { item, requestedLang: parsed.lang } : null;
}

export function resolveSscCglAttemptTarget(
  shifts: readonly SscCglShiftItem[],
  rawSlug: string,
  queryLang: Lang | null,
) {
  const resolved = resolveSscCglPaperSlug(shifts, rawSlug);
  if (!resolved) return null;
  const { item, requestedLang } = resolved;
  const { test, resolvedLang } = resolveSscCglTest(item, queryLang ?? requestedLang ?? 'en');
  if (!test) return null;
  return {
    initialLang: resolvedLang,
    testSlug: test.slug,
    alternateTestSlug: (resolvedLang === 'en' ? item.hiTest : item.enTest)?.slug ?? null,
    canonicalSlug: item.baseSlug,
    totalQuestions: test.totalQuestions,
    durationMin: Math.max(1, Math.round(test.durationSec / 60)),
    marksCorrect: Number(test.marksCorrect),
    marksWrong: Number(test.marksWrong),
    titleEn: item.fullTitleEn,
    titleHi: item.fullTitleHi,
  };
}

export const pickRelatedSscCglShifts = pickRelatedShifts<SscCglShiftItem>;

export function computeSscCglSectionBreakdown(paper: PaperPayload, lang: Lang) {
  const totalQuestions = paper.questions.length;
  if (totalQuestions === 0) return [];
  return paper.sections.slice().sort((a, b) => a.sortOrder - b.sortOrder).flatMap((section) => {
    const questions = paper.questions.filter((question) => question.sectionCode === section.code);
    if (questions.length === 0) return [];
    const topics = new Set<string>();
    for (const { topic } of questions) {
      const label = lang === 'hi' ? topic?.nameHi || topic?.nameEn : topic?.nameEn;
      if (label) topics.add(label);
    }
    return [{
      code: section.code,
      name: lang === 'hi' ? section.nameHi : section.nameEn,
      questionCount: questions.length,
      maxMarks: Number((questions.length * paper.test.marksCorrect).toFixed(2)),
      sharePercent: Math.round(100 * questions.length / totalQuestions),
      topics: [...topics],
    }];
  });
}

const SYLLABUS_GROUP_META: ReadonlyArray<{
  key: SscCglSyllabusGroupKey;
  subjectKey: SubjectKey;
  titleEn: string;
  titleHi: string;
  badgeEn: string;
  badgeHi: string;
}> = [
  {
    key: 'reasoning',
    subjectKey: 'reasoning',
    titleEn: 'General Intelligence & Reasoning',
    titleHi: 'सामान्य बुद्धिमत्ता एवं तर्कशक्ति',
    badgeEn: '25 Questions · 50 Marks',
    badgeHi: '25 प्रश्न · 50 अंक',
  },
  {
    key: 'gk',
    subjectKey: 'gk',
    titleEn: 'General Awareness',
    titleHi: 'सामान्य जागरूकता',
    badgeEn: '25 Questions · 50 Marks',
    badgeHi: '25 प्रश्न · 50 अंक',
  },
  {
    key: 'maths',
    subjectKey: 'maths',
    titleEn: 'Quantitative Aptitude',
    titleHi: 'मात्रात्मक योग्यता',
    badgeEn: '25 Questions · 50 Marks',
    badgeHi: '25 प्रश्न · 50 अंक',
  },
  {
    key: 'english',
    subjectKey: 'english',
    titleEn: 'English Comprehension',
    titleHi: 'अंग्रेज़ी समझ',
    badgeEn: '25 Questions · 50 Marks',
    badgeHi: '25 प्रश्न · 50 अंक',
  },
];

/** All 63 reviewed Tier 1 chapters grouped into the four official sections. */
export function sscCglSyllabusGroups(): readonly SscCglSyllabusGroup[] {
  return SYLLABUS_GROUP_META.map((group) => ({
    key: group.key,
    titleEn: group.titleEn,
    titleHi: group.titleHi,
    badgeEn: group.badgeEn,
    badgeHi: group.badgeHi,
    chapters: SSC_CGL_CHAPTERS.filter((chapter) => chapter.subjectKey === group.subjectKey),
  }));
}

/**
 * Builds the pattern table rows from the live exam_sections rows, with a bold
 * total row. Returns an empty list when the catalog has no section rows.
 */
export function sscCglPatternRows(
  sections: readonly SscCglSectionSummary[],
  lang: Lang,
  totalLabel: string,
): Array<readonly [string, string, string]> {
  if (sections.length === 0) return [];
  const ordered = sections.slice().sort((a, b) => a.code.localeCompare(b.code));
  const rows: Array<readonly [string, string, string]> = ordered.map((section) => [
    lang === 'hi' ? section.nameHi : section.nameEn,
    String(section.questionCount),
    String(section.maxMarks),
  ]);
  const totalQuestions = ordered.reduce((sum, section) => sum + section.questionCount, 0);
  const totalMarks = ordered.reduce((sum, section) => sum + section.maxMarks, 0);
  rows.push([totalLabel, String(totalQuestions), String(totalMarks)]);
  return rows;
}
