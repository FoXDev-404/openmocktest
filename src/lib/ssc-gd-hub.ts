import { parseSscGdPaperSlug, sscGdPyqAttemptPath, sscGdPyqDetailPath } from '@/config/routes';
import { pickRelatedShifts } from '@/lib/ntpc-graduate';
import { SSC_GD_CHAPTERS, type SscGdChapter } from '@/lib/ssc-gd-chapters';
import type { CatalogTest } from '@/server/catalog';
import type { Lang, PaperPayload, SubjectKey } from '@/types/domain';

/** Full SSC GD CBT paper size including optional Part D (20 Qs). */
export const SSC_GD_FULL_QUESTIONS = 80;

const SSC_GD_SHIFT_SLUG =
  /^ssc-gd-(\d{4})-(\d{2})-(\d{2})-shift-(\d+)-(en|hi)$/;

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

export type SscGdShiftItem = {
  /** Date + shift key without the exam prefix, e.g. `2026-04-27-shift-2`. */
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
  enTotalQuestions: number | null;
  hiTotalQuestions: number | null;
  enDurationMin: number | null;
  hiDurationMin: number | null;
  enTotalMarks: number | null;
  hiTotalMarks: number | null;
  enHasPartD: boolean;
  hiHasPartD: boolean;
  isBoth80: boolean;
  hasFull80: boolean;
  enTest: CatalogTest | null;
  hiTest: CatalogTest | null;
};

export type SscGdCompletenessFilter = 'all' | 'en80' | 'hi80' | 'both80';

export type SscGdSectionSummary = {
  code: string;
  nameEn: string;
  nameHi: string;
  questionCount: number;
  maxMarks: number;
};

export type SscGdSyllabusGroupKey = 'reasoning' | 'gk' | 'maths' | 'english' | 'hindi';

export type SscGdSyllabusGroup = {
  key: SscGdSyllabusGroupKey;
  titleEn: string;
  titleHi: string;
  badgeEn: string;
  badgeHi: string;
  chapters: readonly SscGdChapter[];
};

export type SscGdPaperMeta = {
  test: CatalogTest | null;
  resolvedLang: Lang;
  totalQuestions: number;
  durationMin: number;
  totalMarks: number;
  hasPartD: boolean;
  partDLabelEn: string;
  partDLabelHi: string;
};

export type SscGdHubLocaleCopy = {
  bcHome: string;
  bcMockTests: string;
  bcSscGd: string;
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
  pyqTabEn80: string;
  pyqTabHi80: string;
  pyqTabBoth80: string;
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
    'questionLabel' | 'diagramLabel' | 'freePractice' | 'partDNote',
    string
  > & { patternCols: readonly [string, string, string, string] };
};

export function formatSscGdDateLabel(dateIso: string, lang: Lang): string {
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
 * Groups `ssc-gd-YYYY-MM-DD-shift-N-(en|hi)` rows into bilingual shift pairs
 * while preserving each language's own question count, duration, and marks
 * (asymmetric 60Q/45m vs 80Q/60m pairs are common in SSC GD 2026).
 */
export function parseSscGdShifts(tests: readonly CatalogTest[]): SscGdShiftItem[] {
  const map = new Map<string, SscGdShiftItem>();

  for (const test of tests) {
    if (test.kind !== 'pyq_shift') continue;
    const match = SSC_GD_SHIFT_SLUG.exec(test.slug);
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
      const dateLabelEn = formatSscGdDateLabel(dateIso, 'en');
      const dateLabelHi = formatSscGdDateLabel(dateIso, 'hi');
      entry = {
        baseSlug,
        dateIso,
        year,
        dateLabelEn,
        dateLabelHi,
        shiftNumber,
        titleEn: `${dateLabelEn} — Shift ${shiftNumber}`,
        titleHi: `${dateLabelHi} — शिफ्ट ${shiftNumber}`,
        fullTitleEn: `SSC GD Constable 2026 · ${dateLabelEn} (Shift ${shiftNumber})`,
        fullTitleHi: `SSC GD कांस्टेबल 2026 · ${dateLabelHi} (शिफ्ट ${shiftNumber})`,
        enTotalQuestions: null,
        hiTotalQuestions: null,
        enDurationMin: null,
        hiDurationMin: null,
        enTotalMarks: null,
        hiTotalMarks: null,
        enHasPartD: false,
        hiHasPartD: false,
        isBoth80: false,
        hasFull80: false,
        enTest: null,
        hiTest: null,
      };
      map.set(baseSlug, entry);
    }

    const durationMin = Math.max(1, Math.round(test.durationSec / 60));
    const totalMarks = Number(test.totalMarks);
    const hasPartD = test.totalQuestions >= SSC_GD_FULL_QUESTIONS;

    if (lang === 'hi') {
      entry.hiTest = test;
      entry.hiTotalQuestions = test.totalQuestions;
      entry.hiDurationMin = durationMin;
      entry.hiTotalMarks = totalMarks;
      entry.hiHasPartD = hasPartD;
    } else {
      entry.enTest = test;
      entry.enTotalQuestions = test.totalQuestions;
      entry.enDurationMin = durationMin;
      entry.enTotalMarks = totalMarks;
      entry.enHasPartD = hasPartD;
    }

    entry.isBoth80 = entry.enHasPartD && entry.hiHasPartD;
    entry.hasFull80 = entry.enHasPartD || entry.hiHasPartD;
  }

  return [...map.values()].sort(
    (a, b) =>
      b.dateIso.localeCompare(a.dateIso) ||
      a.shiftNumber - b.shiftNumber ||
      a.baseSlug.localeCompare(b.baseSlug),
  );
}

export function sscGdCompletenessMatches(
  item: Pick<SscGdShiftItem, 'enHasPartD' | 'hiHasPartD' | 'isBoth80'>,
  completeness: SscGdCompletenessFilter,
): boolean {
  if (completeness === 'en80') return item.enHasPartD;
  if (completeness === 'hi80') return item.hiHasPartD;
  if (completeness === 'both80') return item.isBoth80;
  return true;
}

export function filterSscGdShifts(
  shifts: readonly SscGdShiftItem[],
  options: {
    completeness?: SscGdCompletenessFilter;
    dateIso?: string;
    year?: string;
    shiftNumber?: number | 'all';
    query?: string;
  } = {},
): SscGdShiftItem[] {
  const completeness = options.completeness ?? 'all';
  const dateIso = options.dateIso ?? 'all';
  const query = options.query?.toLowerCase().trim().replace(/\s+/g, ' ') ?? '';

  return shifts.filter((item) => {
    if (!sscGdCompletenessMatches(item, completeness)) return false;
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

export function sscGdYears(shifts: readonly SscGdShiftItem[]): string[] {
  return [...new Set(shifts.map((item) => item.year))].sort((a, b) => b.localeCompare(a));
}

export function sscGdShiftNumbers(shifts: readonly SscGdShiftItem[]): number[] {
  return [...new Set(shifts.map((item) => item.shiftNumber))].sort((a, b) => a - b);
}

export function sscGdShiftDates(shifts: readonly SscGdShiftItem[]): string[] {
  return [...new Set(shifts.map((item) => item.dateIso))].sort((a, b) => b.localeCompare(a));
}

function resolveSscGdTest(
  item: Pick<SscGdShiftItem, 'enTest' | 'hiTest' | 'baseSlug'>,
  lang: Lang,
): { test: CatalogTest | null; resolvedLang: Lang } {
  const preferred = lang === 'hi' ? item.hiTest : item.enTest;
  if (preferred) return { test: preferred, resolvedLang: lang };
  if (lang === 'hi' && item.enTest) return { test: item.enTest, resolvedLang: 'en' };
  if (lang === 'en' && item.hiTest) return { test: item.hiTest, resolvedLang: 'hi' };
  return { test: null, resolvedLang: lang };
}

export function sscGdPaperMeta(item: SscGdShiftItem, lang: Lang): SscGdPaperMeta {
  const { test, resolvedLang } = resolveSscGdTest(item, lang);
  const totalQuestions =
    resolvedLang === 'hi'
      ? (item.hiTotalQuestions ?? item.enTotalQuestions ?? 0)
      : (item.enTotalQuestions ?? item.hiTotalQuestions ?? 0);
  const durationMin =
    resolvedLang === 'hi'
      ? (item.hiDurationMin ?? item.enDurationMin ?? 45)
      : (item.enDurationMin ?? item.hiDurationMin ?? 45);
  const totalMarks =
    resolvedLang === 'hi'
      ? (item.hiTotalMarks ?? item.enTotalMarks ?? 0)
      : (item.enTotalMarks ?? item.hiTotalMarks ?? 0);
  const hasPartD = totalQuestions >= SSC_GD_FULL_QUESTIONS;

  if (!hasPartD) {
    return {
      test,
      resolvedLang,
      totalQuestions,
      durationMin,
      totalMarks,
      hasPartD: false,
      partDLabelEn: `3 Sections (${totalQuestions} Q)`,
      partDLabelHi: `3 अनुभाग (${totalQuestions} प्रश्न)`,
    };
  }

  return resolvedLang === 'hi'
    ? {
        test,
        resolvedLang,
        totalQuestions,
        durationMin,
        totalMarks,
        hasPartD: true,
        partDLabelEn: 'Part D: Hindi (20 Q)',
        partDLabelHi: 'भाग D: हिंदी (20 प्रश्न)',
      }
    : {
        test,
        resolvedLang,
        totalQuestions,
        durationMin,
        totalMarks,
        hasPartD: true,
        partDLabelEn: 'Part D: English (20 Q)',
        partDLabelHi: 'भाग D: अंग्रेज़ी (20 प्रश्न)',
      };
}

export function sscGdShiftDetailHref(item: Pick<SscGdShiftItem, 'baseSlug'>): string {
  return sscGdPyqDetailPath(item.baseSlug);
}

/** Direct CBT launch (`?lang=...&start=1`) on the chosen paper language. */
export function sscGdShiftLaunchHref(
  item: Pick<SscGdShiftItem, 'enTest' | 'hiTest' | 'baseSlug'>,
  lang: Lang,
): string {
  const { resolvedLang } = resolveSscGdTest(item, lang);
  return sscGdPyqAttemptPath(item.baseSlug, resolvedLang, true);
}

export function resolveSscGdPaperSlug(shifts: readonly SscGdShiftItem[], rawSlug: string) {
  const parsed = parseSscGdPaperSlug(rawSlug);
  if (!parsed) return null;
  const item = shifts.find((shift) => shift.baseSlug === parsed.baseSlug);
  return item ? { item, requestedLang: parsed.lang } : null;
}

export function resolveSscGdAttemptTarget(
  shifts: readonly SscGdShiftItem[],
  rawSlug: string,
  queryLang: Lang | null,
) {
  const resolved = resolveSscGdPaperSlug(shifts, rawSlug);
  if (!resolved) return null;
  const { item, requestedLang } = resolved;
  const { test, resolvedLang } = resolveSscGdTest(item, queryLang ?? requestedLang ?? 'en');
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

export const pickRelatedSscGdShifts = pickRelatedShifts<SscGdShiftItem>;

export function computeSscGdSectionBreakdown(paper: PaperPayload, lang: Lang) {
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
  key: SscGdSyllabusGroupKey;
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
    titleHi: 'सामान्य बुद्धिमत्ता और तर्कशक्ति',
    badgeEn: '20 Questions · 40 Marks',
    badgeHi: '20 प्रश्न · 40 अंक',
  },
  {
    key: 'gk',
    subjectKey: 'gk',
    titleEn: 'General Knowledge & General Awareness',
    titleHi: 'सामान्य ज्ञान और सामान्य जागरूकता',
    badgeEn: '20 Questions · 40 Marks',
    badgeHi: '20 प्रश्न · 40 अंक',
  },
  {
    key: 'maths',
    subjectKey: 'maths',
    titleEn: 'Elementary Mathematics',
    titleHi: 'प्रारंभिक गणित',
    badgeEn: '20 Questions · 40 Marks',
    badgeHi: '20 प्रश्न · 40 अंक',
  },
  {
    key: 'english',
    subjectKey: 'english',
    titleEn: 'English (Part D Option)',
    titleHi: 'अंग्रेज़ी (भाग D विकल्प)',
    badgeEn: '20 Questions · 40 Marks',
    badgeHi: '20 प्रश्न · 40 अंक',
  },
  {
    key: 'hindi',
    subjectKey: 'hindi',
    titleEn: 'Hindi (Part D Option)',
    titleHi: 'हिंदी (भाग D विकल्प)',
    badgeEn: '20 Questions · 40 Marks',
    badgeHi: '20 प्रश्न · 40 अंक',
  },
];

/** All 68 canonical SSC GD 2026 chapters grouped into A, B, C, and Part D options. */
export function sscGdSyllabusGroups(): readonly SscGdSyllabusGroup[] {
  return SYLLABUS_GROUP_META.map((group) => ({
    key: group.key,
    titleEn: group.titleEn,
    titleHi: group.titleHi,
    badgeEn: group.badgeEn,
    badgeHi: group.badgeHi,
    chapters: SSC_GD_CHAPTERS.filter((chapter) => chapter.subjectKey === group.subjectKey),
  }));
}

/**
 * Builds the pattern table rows from the live exam_sections rows, with a bold
 * total row. Returns an empty list when the catalog has no section rows.
 */
export function sscGdPatternRows(
  sections: readonly SscGdSectionSummary[],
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
