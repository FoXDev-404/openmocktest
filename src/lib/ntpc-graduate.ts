import {
  ntpcTrackChapterPath,
  ntpcTrackMockAttemptPath,
  ntpcTrackPyqAttemptPath,
} from '@/config/routes';
import { formatMarkNumber } from '@/lib/cbt';
import { topics } from '@/lib/i18n';
import {
  formatCanonicalPyqBaseSlug,
  normalizeNtpcMockBaseSlug,
  parseNtpcShiftSlug,
  type NtpcStage,
  type NtpcTrack,
} from '@/lib/ntpc-slugs';
import type { CatalogTest } from '@/server/catalog';
import type { Lang, PaperPayload, PublicQuestion, SubjectKey } from '@/types/domain';

export type { NtpcStage, NtpcTrack };
export type GraduateStage = NtpcStage;
export type GraduateStatusFilter = 'all' | 'not_started' | 'in_progress' | 'completed';

export type GraduateShiftItem = {
  track: NtpcTrack;
  baseSlug: string;
  year: string;
  dateIso: string;
  dateLabelEn: string;
  dateLabelHi: string;
  shiftNumber: number;
  stage: NtpcStage;
  titleEn: string;
  titleHi: string;
  fullTitleEn: string;
  fullTitleHi: string;
  totalQuestions: number;
  durationMin: number;
  totalMarks: number;
  enTest: CatalogTest | null;
  hiTest: CatalogTest | null;
};

export type GraduateMockItem = {
  track: NtpcTrack;
  baseSlug: string;
  stage: NtpcStage;
  kind: 'full' | 'subject';
  titleEn: string;
  titleHi: string;
  totalQuestions: number;
  durationMin: number;
  totalMarks: number;
  enTest: CatalogTest | null;
  hiTest: CatalogTest | null;
  bilingualTest: CatalogTest | null;
};

export type GraduateResolvedPaper<T> = {
  item: T;
  requestedLang: Lang | null;
};

export type PublicSectionSummary = {
  code: string;
  subjectKey: SubjectKey;
  name: string;
  questionCount: number;
  maxMarks: number;
  sharePercent: number;
  chapters: Array<{ name: string; slug: string | null }>;
};

export const DETAIL_PREVIEW_QUESTION_LIMIT = 20;

export type NtpcPaperPreview = {
  testSlug: string;
  language: Lang;
  totalQuestions: number;
  marksCorrect: number;
  marksWrong: number;
  sections: PublicSectionSummary[];
  questions: PublicQuestion[];
};

const GRADUATE_SHIFT_SLUG =
  /^rrb-ntpc-graduate-(\d{4})-(\d{2})-(\d{2})-shift-(\d+)-(en|hi)$/;
const UNDERGRADUATE_SHIFT_SLUG =
  /^rrb-ntpc-undergraduate-(\d{4})-(\d{2})-(\d{2})-shift-(\d+)-(en|hi)$/;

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

const MONTHS_EN_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

const MONTHS_HI_SHORT = [
  'जन॰',
  'फ़र॰',
  'मार्च',
  'अप्रैल',
  'मई',
  'जून',
  'जुल॰',
  'अग॰',
  'सित॰',
  'अक्तू॰',
  'नव॰',
  'दिस॰',
] as const;

export function formatIsoDateLabel(dateIso: string, lang: Lang): string {
  const parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateIso);
  if (!parts) return dateIso;
  const year = parts[1];
  const monthIdx = Number(parts[2]) - 1;
  const day = Number(parts[3]);
  const months = lang === 'hi' ? MONTHS_HI : MONTHS_EN;
  const monthName = months[monthIdx];
  if (!monthName || !year || Number.isNaN(day)) return dateIso;
  return `${day} ${monthName} ${year}`;
}

export function formatIsoDateLabelShort(dateIso: string, lang: Lang): string {
  const parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateIso);
  if (!parts) return dateIso;
  const year = Number(parts[1]);
  const monthIdx = Number(parts[2]) - 1;
  const day = Number(parts[3]);
  const monthName = (lang === 'hi' ? MONTHS_HI_SHORT : MONTHS_EN_SHORT)[monthIdx];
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

function detectStage(slug: string, titleEn: string): NtpcStage {
  return /cbt[ -]?2\b/i.test(`${slug} ${titleEn}`) ? 'cbt2' : 'cbt1';
}

export function parseTrackShifts(
  tests: readonly CatalogTest[],
  track: NtpcTrack,
): GraduateShiftItem[] {
  const pattern = track === 'undergraduate' ? UNDERGRADUATE_SHIFT_SLUG : GRADUATE_SHIFT_SLUG;
  const map = new Map<string, GraduateShiftItem>();

  for (const test of tests) {
    if (test.kind !== 'pyq_shift') continue;
    const match = pattern.exec(test.slug);
    if (!match) continue;
    const year = match[1] ?? '';
    const month = match[2] ?? '';
    const day = match[3] ?? '';
    const shiftNumber = Number(match[4] ?? '0');
    const lang = (match[5] ?? 'en') as Lang;
    if (!year || !month || !day || shiftNumber <= 0) continue;

    const dateIso = `${year}-${month}-${day}`;
    const stage = detectStage(test.slug, test.titleEn);
    const canonicalSlug = formatCanonicalPyqBaseSlug(stage, dateIso, shiftNumber);

    let entry = map.get(canonicalSlug);
    if (!entry) {
      const dateLabelEn = formatIsoDateLabel(dateIso, 'en');
      const dateLabelHi = formatIsoDateLabel(dateIso, 'hi');
      const stageLabel = stage === 'cbt2' ? 'CBT 2' : 'CBT 1';
      const trackNameEn =
        track === 'undergraduate' ? 'RRB NTPC Undergraduate' : 'RRB NTPC Graduate';
      const trackNameHi =
        track === 'undergraduate' ? 'आरआरबी एनटीपीसी अंडरग्रेजुएट (10+2)' : 'आरआरबी एनटीपीसी स्नातक';
      entry = {
        track,
        baseSlug: canonicalSlug,
        year,
        dateIso,
        dateLabelEn,
        dateLabelHi,
        shiftNumber,
        stage,
        titleEn: `${dateLabelEn} — Shift ${shiftNumber}`,
        titleHi: `${dateLabelHi} — शिफ्ट ${shiftNumber}`,
        fullTitleEn: `${trackNameEn} ${stageLabel} · ${dateLabelEn} (Shift ${shiftNumber})`,
        fullTitleHi: `${trackNameHi} ${stageLabel} · ${dateLabelHi} (शिफ्ट ${shiftNumber})`,
        totalQuestions: test.totalQuestions,
        durationMin: Math.max(1, Math.round(test.durationSec / 60)),
        totalMarks: Number(test.totalMarks),
        enTest: null,
        hiTest: null,
      };
      map.set(canonicalSlug, entry);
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

export function parseGraduateShifts(tests: readonly CatalogTest[]): GraduateShiftItem[] {
  return parseTrackShifts(tests, 'graduate');
}

export function parseTrackMocks(
  tests: readonly CatalogTest[],
  track: NtpcTrack,
): GraduateMockItem[] {
  const map = new Map<string, GraduateMockItem>();

  for (const test of tests) {
    if (test.kind !== 'full' && test.kind !== 'subject') continue;
    const { baseSlug, langSuffix, track: detectedTrack } = normalizeNtpcMockBaseSlug(test.slug);
    if (detectedTrack && detectedTrack !== track) continue;
    if (!detectedTrack && track === 'undergraduate') continue;
    const stage = detectStage(test.slug, test.titleEn);

    let entry = map.get(baseSlug);
    if (!entry) {
      entry = {
        track,
        baseSlug,
        stage,
        kind: test.kind,
        titleEn: test.titleEn.replace(/\s*\((?:English|Hindi|हिंदी)\)\s*$/i, '').trim(),
        titleHi: test.titleHi.replace(/\s*\((?:English|Hindi|हिंदी)\)\s*$/i, '').trim(),
        totalQuestions: test.totalQuestions,
        durationMin: Math.max(1, Math.round(test.durationSec / 60)),
        totalMarks: Number(test.totalMarks),
        enTest: null,
        hiTest: null,
        bilingualTest: null,
      };
      map.set(baseSlug, entry);
    }

    if (langSuffix === 'en') entry.enTest = test;
    else if (langSuffix === 'hi') entry.hiTest = test;
    else entry.bilingualTest = test;
  }

  return [...map.values()].sort((a, b) => a.titleEn.localeCompare(b.titleEn));
}

export function parseGraduateMocks(tests: readonly CatalogTest[]): GraduateMockItem[] {
  return parseTrackMocks(tests, 'graduate');
}

export function resolveGraduatePyqSlug(
  shifts: readonly GraduateShiftItem[],
  rawSlug: string,
): GraduateResolvedPaper<GraduateShiftItem> | null {
  const clean = rawSlug.trim().toLowerCase().replace(/^\/+|\/+$/g, '');
  const parsed = parseNtpcShiftSlug(clean);
  const found = shifts.find(
    (item) =>
      item.baseSlug === clean ||
      (parsed !== null &&
        item.dateIso === parsed.dateIso &&
        item.shiftNumber === parsed.shiftNumber &&
        item.stage === parsed.stage) ||
      item.enTest?.slug === clean ||
      item.hiTest?.slug === clean,
  );
  if (!found) return null;
  return { item: found, requestedLang: parsed?.lang ?? null };
}

export function resolveGraduateMockSlug(
  mocks: readonly GraduateMockItem[],
  rawSlug: string,
): GraduateResolvedPaper<GraduateMockItem> | null {
  const clean = rawSlug.trim().toLowerCase().replace(/^\/+|\/+$/g, '');
  const { baseSlug, langSuffix } = normalizeNtpcMockBaseSlug(clean);
  const exact = mocks.find(
    (item) =>
      item.baseSlug === baseSlug ||
      item.baseSlug === clean ||
      item.enTest?.slug === clean ||
      item.hiTest?.slug === clean ||
      item.bilingualTest?.slug === clean ||
      item.enTest?.setSlug === clean ||
      item.hiTest?.setSlug === clean ||
      item.bilingualTest?.setSlug === clean,
  );
  if (!exact) return null;
  return { item: exact, requestedLang: langSuffix };
}

export function pickPaperTestForLang(
  item: {
    enTest: CatalogTest | null;
    hiTest: CatalogTest | null;
    bilingualTest?: CatalogTest | null;
  },
  lang: Lang,
): { test: CatalogTest | null; isBilingualSingle: boolean; resolvedLang: Lang } {
  const preferred = lang === 'hi' ? item.hiTest : item.enTest;
  if (preferred) {
    return { test: preferred, isBilingualSingle: false, resolvedLang: lang };
  }
  if (item.bilingualTest) {
    return { test: item.bilingualTest, isBilingualSingle: true, resolvedLang: lang };
  }
  const fallback = item.enTest ?? item.hiTest ?? null;
  const fallbackLang: Lang = item.enTest ? 'en' : 'hi';
  return { test: fallback, isBilingualSingle: false, resolvedLang: fallbackLang };
}

function isMockItem(item: object): boolean {
  return 'bilingualTest' in item;
}

export function resolveDirectLaunchHref(
  item:
    | GraduateShiftItem
    | GraduateMockItem
    | {
        track?: NtpcTrack;
        baseSlug: string;
        enTest: CatalogTest | null;
        hiTest: CatalogTest | null;
        bilingualTest?: CatalogTest | null;
      },
  lang: Lang,
): string | null {
  const picked = pickPaperTestForLang(item, lang);
  if (!picked.test) return null;
  const track: NtpcTrack = item.track ?? (picked.test.slug.includes('-undergraduate-') ? 'undergraduate' : 'graduate');
  if (isMockItem(item) || picked.test.kind === 'full' || picked.test.kind === 'subject') {
    return ntpcTrackMockAttemptPath(track, item.baseSlug, picked.resolvedLang, true);
  }
  return ntpcTrackPyqAttemptPath(track, item.baseSlug, picked.resolvedLang, true);
}

export function availableLanguages(item: {
  enTest: CatalogTest | null;
  hiTest: CatalogTest | null;
  bilingualTest?: CatalogTest | null;
}): { en: boolean; hi: boolean } {
  if (item.bilingualTest) return { en: true, hi: true };
  return { en: Boolean(item.enTest), hi: Boolean(item.hiTest) };
}

const MONTH_ALIASES: Record<string, string[]> = {
  '03': ['march', 'mar', 'मार्च'],
  '04': ['april', 'apr', 'अप्रैल'],
  '08': ['august', 'aug', 'अगस्त'],
  '09': ['september', 'sep', 'सितंबर'],
};

function matchesShiftQuery(item: GraduateShiftItem, query: string): boolean {
  const trimmed = query.trim().toLowerCase();
  if (!trimmed) return true;
  const monthCode = item.dateIso.slice(5, 7);
  const aliases = MONTH_ALIASES[monthCode]?.join(' ') ?? '';
  const haystack = [
    item.baseSlug,
    item.titleEn,
    item.titleHi,
    item.dateIso,
    item.year,
    `shift ${item.shiftNumber}`,
    `शिफ्ट ${item.shiftNumber}`,
    item.stage === 'cbt2' ? 'cbt 2 cbt2' : 'cbt 1 cbt1',
    aliases,
  ]
    .join(' ')
    .toLowerCase();

  const normalized = trimmed
    .replace(/\bmar\b/g, 'march')
    .replace(/\baug\b/g, 'august')
    .replace(/\bsep\b/g, 'september')
    .replace(/मार्च/g, 'march')
    .replace(/अगस्त/g, 'august')
    .replace(/सितंबर/g, 'september')
    .replace(/शिफ्ट/g, 'shift')
    .replace(/\bcbt[- ]?([12])\b/g, 'cbt $1')
    .replace(/\bshift[- ]?([1-3])\b/g, 'shift $1');

  return normalized
    .split(/\s+/)
    .filter(Boolean)
    .every((token) => haystack.includes(token));
}

export function filterGraduateShifts(
  shifts: readonly GraduateShiftItem[],
  options: {
    stage?: NtpcStage | 'all';
    year?: string;
    dateIso?: string;
    shiftNumber?: number | 'all';
    query?: string;
  },
): GraduateShiftItem[] {
  const stage = options.stage ?? 'all';
  const year = options.year ?? 'all';
  const dateIso = options.dateIso ?? 'all';
  const shiftNumber = options.shiftNumber ?? 'all';
  const query = options.query ?? '';

  return shifts.filter((item) => {
    if (stage !== 'all' && item.stage !== stage) return false;
    if (year !== 'all' && item.year !== year) return false;
    if (dateIso !== 'all' && item.dateIso !== dateIso) return false;
    if (shiftNumber !== 'all' && item.shiftNumber !== shiftNumber) return false;
    return matchesShiftQuery(item, query);
  });
}

export function groupShiftsByDate(
  shifts: readonly GraduateShiftItem[],
): Array<{ dateIso: string; dateLabelEn: string; dateLabelHi: string; year: string; items: GraduateShiftItem[] }> {
  const groups = new Map<
    string,
    { dateIso: string; dateLabelEn: string; dateLabelHi: string; year: string; items: GraduateShiftItem[] }
  >();

  for (const item of shifts) {
    let group = groups.get(item.dateIso);
    if (!group) {
      group = {
        dateIso: item.dateIso,
        dateLabelEn: item.dateLabelEn,
        dateLabelHi: item.dateLabelHi,
        year: item.year,
        items: [],
      };
      groups.set(item.dateIso, group);
    }
    group.items.push(item);
  }

  return [...groups.values()];
}

export function computePublicSectionBreakdown(
  paper: PaperPayload,
  lang: Lang,
): PublicSectionSummary[] {
  const totalQuestions = Math.max(1, paper.questions.length || paper.test.totalQuestions);
  const marksPerQuestion = paper.test.marksCorrect || 1;
  const chapterSlugByTitle = new Map<string, string>();
  for (const list of Object.values(topics)) {
    for (const topic of list) {
      chapterSlugByTitle.set(topic.name.toLowerCase(), topic.chapterSlug);
    }
  }

  return paper.sections
    .slice()
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((section) => {
      const qs = paper.questions.filter((q) => q.sectionCode === section.code);
      const count = qs.length || section.questionCount;
      const topicSeen = new Map<string, string | null>();
      for (const question of qs) {
        const topicName = lang === 'hi' ? question.topic?.nameHi || question.topic?.nameEn : question.topic?.nameEn;
        if (!topicName) continue;
        if (!topicSeen.has(topicName)) {
          const fallbackSlug = question.topic?.nameEn
            ? chapterSlugByTitle.get(question.topic.nameEn.toLowerCase()) ?? null
            : null;
          topicSeen.set(topicName, fallbackSlug);
        }
      }
      return {
        code: section.code,
        subjectKey: section.subjectKey,
        name: lang === 'hi' ? section.nameHi : section.nameEn,
        questionCount: count,
        maxMarks: Number((count * marksPerQuestion).toFixed(2)),
        sharePercent: Math.round((count / totalQuestions) * 100),
        chapters: [...topicSeen.entries()].map(([name, slug]) => ({ name, slug })),
      };
    })
    .filter((row) => row.questionCount > 0);
}

export function buildNtpcPaperPreview(
  paper: PaperPayload,
  lang: Lang,
  limit = DETAIL_PREVIEW_QUESTION_LIMIT,
): NtpcPaperPreview {
  return {
    testSlug: paper.test.slug,
    language: lang,
    totalQuestions: paper.questions.length || paper.test.totalQuestions,
    marksCorrect: paper.test.marksCorrect,
    marksWrong: paper.test.marksWrong,
    sections: computePublicSectionBreakdown(paper, lang),
    questions: paper.questions.slice(0, Math.max(0, limit)),
  };
}

export function pickRelatedShifts<T extends { baseSlug: string }>(
  shifts: readonly T[],
  currentBaseSlug: string,
  limit = 6,
): T[] {
  const idx = shifts.findIndex((item) => item.baseSlug === currentBaseSlug);
  if (idx === -1) return shifts.slice(0, limit);
  const others: T[] = [];
  for (let offset = 1; others.length < limit && (idx - offset >= 0 || idx + offset < shifts.length); offset += 1) {
    const newer = shifts[idx - offset];
    if (newer) others.push(newer);
    if (others.length >= limit) break;
    const older = shifts[idx + offset];
    if (older) others.push(older);
  }
  return others;
}

export function formatMarksRule(marksCorrect: number, marksWrong: number, lang: Lang): string {
  const right = `+${formatMarkNumber(marksCorrect)}`;
  const wrong = `-${formatMarkNumber(marksWrong)}`;
  return lang === 'hi' ? `${right} सही · ${wrong} गलत` : `${right} / ${wrong}`;
}

export function defaultSyllabusLinks(track: NtpcTrack = 'graduate'): ReadonlyArray<{
  key: keyof typeof topics;
  titleEn: string;
  titleHi: string;
  badgeEn: string;
  badgeHi: string;
  items: ReadonlyArray<{ name: string; yieldLabel: string; href: string }>;
}> {
  return [
    {
      key: 'math',
      titleEn: 'Mathematics',
      titleHi: 'गणित',
      badgeEn: 'CBT 1: 30 Qs · CBT 2: 35 Qs',
      badgeHi: 'CBT 1: 30 प्रश्न · CBT 2: 35 प्रश्न',
      items: topics.math.map((item) => ({
        name: item.name,
        yieldLabel: item.yield,
        href: ntpcTrackChapterPath(track, item.chapterSlug),
      })),
    },
    {
      key: 'reasoning',
      titleEn: 'General Intelligence & Reasoning',
      titleHi: 'सामान्य बुद्धिमत्ता एवं तर्कशक्ति',
      badgeEn: 'CBT 1: 30 Qs · CBT 2: 35 Qs',
      badgeHi: 'CBT 1: 30 प्रश्न · CBT 2: 35 प्रश्न',
      items: topics.reasoning.map((item) => ({
        name: item.name,
        yieldLabel: item.yield,
        href: ntpcTrackChapterPath(track, item.chapterSlug),
      })),
    },
    {
      key: 'ga',
      titleEn: 'General Awareness',
      titleHi: 'सामान्य जागरूकता',
      badgeEn: 'CBT 1: 40 Qs · CBT 2: 50 Qs',
      badgeHi: 'CBT 1: 40 प्रश्न · CBT 2: 50 प्रश्न',
      items: topics.ga.map((item) => ({
        name: item.name,
        yieldLabel: item.yield,
        href: ntpcTrackChapterPath(track, item.chapterSlug),
      })),
    },
  ];
}

export const graduateHubCopy = {
  en: {
    bcHome: 'Home',
    bcRailways: 'Mock Tests',
    bcGraduate: 'RRB NTPC Graduate',
    bcPyqs: 'Previous Year Papers',
    bcMocks: 'Mock Test Series',
    authority: 'Railway Recruitment Board · CEN 06/2025',
    heroTitle: 'RRB NTPC Graduate',
    heroSubtitle: 'Non-Technical Popular Categories (Graduate Level)',
    heroDesc:
      'Prepare for RRB NTPC Graduate (CBT 1 & CBT 2) with shift-wise previous year question papers, exam-calibrated practice sets, syllabus breakdowns, and direct Hindi / English CBT launch.',
    chips: ['100% Free', 'Real Exam Interface', 'Shift-wise PYQs', 'Hindi & English'],
    highlightsTitle: 'Exam Highlights',
    highlights: [
      ['Mode of Exam', 'Computer Based Test (CBT)'],
      ['Total Stages', 'CBT 1, CBT 2 & Post Skill / CBAT'],
      ['Questions (CBT 1)', '100 Questions (100 Marks)'],
      ['Duration', '90 Minutes'],
      ['Negative Marking', '1/3 (0.33) per wrong answer'],
    ],
    navTabs: [
      { id: 'practice-papers', label: 'Practice Papers' },
      { id: 'exam-overview', label: 'Exam Overview' },
      { id: 'exam-pattern', label: 'Exam Pattern' },
      { id: 'syllabus', label: 'Syllabus' },
      { id: 'selection-process', label: 'Selection Process' },
      { id: 'preparation-strategy', label: 'Preparation Strategy' },
      { id: 'faqs', label: 'FAQs' },
    ],
    practiceHeading: 'Practice for RRB NTPC Graduate',
    practiceSub:
      'Pick English or Hindi beside any paper to start the CBT timer immediately, or click a paper title to inspect shift details and questions first.',
    pyqTitle: 'Previous Year Question Papers',
    pyqSub: 'Reviewed shift papers from CEN 06/2025 organized by year, date, and shift.',
    mockTitle: 'Mock Test Series',
    mockSub: 'Full-length tests & topic drills aligned to the CBT 1 and CBT 2 blueprint.',
    cbt1Tab: 'CBT 1',
    cbt2Tab: 'CBT 2',
    allYears: 'All Years',
    yearGroupSuffix: 'Previous Year Papers',
    attemptBtn: 'Attempt',
    resumeBtn: 'Resume',
    startTestBtn: 'Start Test',
    langEn: 'English',
    langHi: 'हिन्दी',
    viewAllPyqs: 'View All Previous Year Papers',
    viewAllMocks: 'View All Mock Tests',
    cbt1PyqEmpty: 'Official RRB NTPC Graduate CBT 1 shift papers have not been released in this archive yet.',
    cbt2PyqEmpty: 'Official RRB NTPC Graduate CBT 2 shift papers have not been released in this archive yet.',
    filteredPyqEmpty: 'No RRB NTPC Graduate shift papers match the selected year.',
    resetYearFilter: 'Show All Years',
    backToCbt1: 'Switch to CBT 1 Papers',
    backToCbt2: 'Switch to CBT 2 Papers',
    mockEmptyTitle: 'Graduate full-length mock series is being curated',
    mockEmptyDesc:
      'Zero placeholder mocks are listed here. While full-length mock sets are finalized, launch live chapter drills extracted from reviewed CEN 06/2025 papers below.',
    drillsFallbackLabel: 'Live NTPC Chapter Drills',
    openDrillBtn: 'Practice Drill',
    aboutTitle: 'About RRB NTPC Graduate',
    aboutDesc:
      'The Railway Recruitment Boards (RRBs) conduct CEN 06/2025 Graduate Level recruitment across 5,810 posts including Station Master, Goods Train Manager, Chief Commercial cum Ticket Supervisor, and Senior Clerk.',
    aboutRows: [
      ['Conducting Authority', 'Railway Recruitment Boards (RRB)'],
      ['Qualification', 'Graduation from Recognized University'],
      ['Examination Mode', 'Computer Based Test (CBT)'],
      ['Recruitment Stages', 'CBT 1, CBT 2, Skill/CBAT, DV & Medical'],
      ['Question Type', 'Objective MCQs (100 / 120 Qs)'],
      ['Vacancies (CEN 06/2025)', '5,810 Graduate Level Posts'],
      ['Official Website', 'rrbcdg.gov.in'],
    ],
    patternTitle: 'Exam Pattern',
    patternSub: 'Subject-wise distribution of questions and marks for CBT 1 and CBT 2.',
    patternRows: [
      ['General Awareness', '40', '50'],
      ['Mathematics', '30', '35'],
      ['General Intelligence & Reasoning', '30', '35'],
      ['Total Questions', '100', '120'],
      ['Duration', '90 min', '90 min'],
      ['Negative Marking', '1/3 (−0.33)', '1/3 (−0.33)'],
    ],
    patternCols: ['Subject', 'CBT 1', 'CBT 2'],
    syllabusTitle: 'Syllabus',
    syllabusSub: 'High-yield CEN 06/2025 chapters linked directly to live practice drills.',
    selectionTitle: 'Selection Process',
    selectionSub: 'RRB NTPC Graduate CEN 06/2025 follows a multi-stage merit and verification process:',
    selectionSteps: [
      { label: 'CBT 1', sub: 'Screening (100 Qs)' },
      { label: 'CBT 2', sub: 'Merit Stage (120 Qs)' },
      { label: 'Skill / Aptitude', sub: 'CBAT or Typing (Post-wise)' },
      { label: 'Document Verification', sub: 'Original Certificates' },
      { label: 'Medical Examination', sub: 'A-2 / B-2 / C-2 Standards' },
    ],
    selectionNote:
      'CBAT applies to Station Master and Traffic Assistant posts. Typing Skill Test applies to Senior Clerk cum Typist and Junior Account Assistant cum Typist.',
    strategyTitle: 'Preparation Strategy',
    strategySub: 'Focused routine to convert speed into net accuracy under −⅓ negative marking:',
    strategyPoints: [
      'Lock in core formulas across Percentages, Ratio, Time & Work, and Number System first.',
      'Solve actual 2026 CEN 06/2025 shift papers under a strict 90-minute CBT clock.',
      'Finish General Awareness in 15–18 minutes so Maths and Reasoning stay unhurried.',
      'Skip ambiguous guesses early — every three wrong answers erase one correct mark.',
      'Re-attempt every mistake and marked question from your Revision Notebook.',
    ],
    strategyLinks: {
      revision: 'Open Revision Notebook',
      typing: 'Practice Typing Skill Test',
    },
    faqTitle: 'Frequently Asked Questions',
    faqs: [
      ['Are RRB NTPC Graduate mock tests and shift PYQs free on OpenMockTest?', 'Yes. All shift-wise previous year papers, chapter drills, detailed scorecards, and CBT practice runs are 100% free with zero login or OTP required.'],
      ['Can I switch between English and Hindi before or during a test?', 'Yes. Use the compact English / हिन्दी toggle beside any paper card to start directly in your preferred language, or switch question language anytime inside the CBT toolbar.'],
      ['How is the negative marking calculated in RRB NTPC Graduate?', 'Each correct answer awards 1 mark and every wrong answer deducts 1/3 (0.33) mark. Unattempted questions carry zero penalty.'],
      ['What is the difference between CBT 1 and CBT 2 exam patterns?', 'CBT 1 is a screening exam with 100 questions (40 GA, 30 Maths, 30 Reasoning) in 90 minutes. CBT 2 decides post merit with 120 questions (50 GA, 35 Maths, 35 Reasoning) in 90 minutes.'],
      ['Can I launch a shift paper directly without opening the paper info page?', 'Yes. Clicking English or हिन्दी and then pressing Attempt launches the CBT interface immediately, while clicking the paper title opens the SEO detail & question preview page.'],
      ['Does clicking a paper detail page show answer keys before I attempt the test?', 'No. To protect exam integrity, public preview pages display the full question paper, pattern, and chapter tags without spoiling answer keys. Instant scoring and full explanations appear right after submitting your attempt.'],
    ],
    listing: {
      pyqPageTitle: 'RRB NTPC Graduate Previous Year Papers',
      pyqPageDesc:
        'Browse every reviewed CEN 06/2025 Graduate CBT 1 shift paper by date, shift number, and device status. Pick English or Hindi to start CBT directly.',
      mockPageTitle: 'RRB NTPC Graduate Mock Tests',
      mockPageDesc:
        'Browse published Graduate CBT 1 & CBT 2 full mocks and subject-wise chapter drills extracted from reviewed CEN 06/2025 papers.',
      pyqListHeading: 'Previous Year Questions (PYQs)',
      pyqListSub: 'Practise real RRB NTPC questions from past years and get exam-ready.',
      pyqRowLabel: 'RRB NTPC Graduate – PYQ ({year})',
      filterExam: 'Exam',
      filterYear: 'Year',
      filterStatus: 'Status',
      colExamYear: 'Exam / Year',
      colDate: 'Date',
      colQuestions: 'Questions',
      colAction: 'Action',
      showingRange: 'Showing {start}–{end} of {total} PYQs',
      goToPage: 'Go to page {page}',
      paginationLabel: 'PYQ pages',
      prevPage: 'Previous page',
      nextPage: 'Next page',
      noMatchingPyq: 'No PYQ papers match these filters.',
      searchPlaceholder: 'Search by date, month (e.g. 16 March), or shift...',
      allShifts: 'All Shifts',
      shiftPrefix: 'Shift',
      statusAll: 'All Status',
      statusNotStarted: 'Not Attempted',
      statusInProgress: 'In Progress',
      statusCompleted: 'Completed',
      resetFilters: 'Reset Filters',
      chaptersHeading: 'Subject-Wise NTPC Chapter Drills',
      chaptersSub: 'Practise individual high-weightage syllabus chapters directly in CBT mode.',
      backToHub: 'Back to RRB NTPC Graduate Hub',
      attemptedBadge: 'Attempted',
      inProgressBadge: 'In Progress',
      viewResult: 'Result',
    },
    detail: {
      attemptDirect: 'Attempt Paper in CBT',
      resumeDirect: 'Resume In-Progress CBT',
      savedResultCta: 'View Last Saved Result',
      questionsHeading: 'Available Public Questions Preview',
      questionsNotice:
        'Questions and options below match the exam paper for preview and revision planning. Correct answers and step-by-step explanations unlock cleanly upon CBT submission so scores stay authentic.',
      allSections: 'All Sections',
      searchQuestions: 'Filter preview questions or chapters...',
      loadMore: 'Load More Questions',
      loadingFullPaper: 'Loading full paper...',
      loadPaperError: 'Could not load the full paper. Please try again.',
      retryLoad: 'Retry',
      patternBoxTitle: 'Subject-Wise Distribution',
      patternCols: ['Section', 'Questions', 'Max Marks', 'Weightage'],
      relatedTitle: 'Related RRB NTPC Graduate Shifts',
      backToAllPyqs: 'All Graduate PYQs',
      backToAllMocks: 'All Graduate Mock Tests',
    },
  },
  hi: {
    bcHome: 'होम',
    bcRailways: 'मॉक टेस्ट',
    bcGraduate: 'आरआरबी एनटीपीसी स्नातक',
    bcPyqs: 'पिछले वर्ष के प्रश्न पत्र',
    bcMocks: 'मॉक टेस्ट सीरीज़',
    authority: 'रेलवे भर्ती बोर्ड · CEN 06/2025',
    heroTitle: 'RRB NTPC Graduate',
    heroSubtitle: 'नॉन-टेक्निकल पॉपुलर कैटेगरी (स्नातक स्तर)',
    heroDesc:
      'शिफ्ट-वार पिछले वर्ष के प्रश्न पत्रों, परीक्षा पैटर्न, अध्याय-वार पाठ्यक्रम और हिंदी / अंग्रेज़ी में डायरेक्ट CBT लॉन्च के साथ RRB NTPC Graduate (CBT 1 एवं CBT 2) की तैयारी करें।',
    chips: ['100% मुफ्त', 'असली CBT इंटरफ़ेस', 'शिफ्ट-वार PYQs', 'हिंदी एवं अंग्रेज़ी'],
    highlightsTitle: 'मुख्य परीक्षा विवरण',
    highlights: [
      ['परीक्षा का माध्यम', 'कंप्यूटर आधारित टेस्ट (CBT)'],
      ['कुल चरण', 'CBT 1, CBT 2 एवं स्किल / CBAT'],
      ['प्रश्न (CBT 1)', '100 प्रश्न (100 अंक)'],
      ['कुल समय', '90 मिनट'],
      ['नकारात्मक अंकन', 'प्रत्येक गलत उत्तर पर 1/3 (0.33)'],
    ],
    navTabs: [
      { id: 'practice-papers', label: 'अभ्यास पेपर' },
      { id: 'exam-overview', label: 'परीक्षा विवरण' },
      { id: 'exam-pattern', label: 'परीक्षा पैटर्न' },
      { id: 'syllabus', label: 'पाठ्यक्रम' },
      { id: 'selection-process', label: 'चयन प्रक्रिया' },
      { id: 'preparation-strategy', label: 'तैयारी रणनीति' },
      { id: 'faqs', label: 'सामान्य प्रश्न' },
    ],
    practiceHeading: 'RRB NTPC Graduate के लिए अभ्यास करें',
    practiceSub:
      'किसी भी पेपर के साथ अंग्रेज़ी या हिंदी चुनकर तुरंत CBT शुरू करें, या विवरण व प्रश्न देखने के लिए पेपर शीर्षक पर क्लिक करें।',
    pyqTitle: 'पिछले वर्ष के प्रश्न पत्र',
    pyqSub: 'CEN 06/2025 की समीक्षा की गई शिफ्ट पेपर वर्ष, तिथि और शिफ्ट के अनुसार।',
    mockTitle: 'मॉक टेस्ट सीरीज़',
    mockSub: 'CBT 1 और CBT 2 पैटर्न पर आधारित फुल टेस्ट व विषय-वार अभ्यास।',
    cbt1Tab: 'CBT 1',
    cbt2Tab: 'CBT 2',
    allYears: 'सभी वर्ष',
    yearGroupSuffix: 'पिछले वर्ष के प्रश्न पत्र',
    attemptBtn: 'शुरू करें',
    resumeBtn: 'जारी रखें',
    startTestBtn: 'टेस्ट शुरू करें',
    langEn: 'English',
    langHi: 'हिन्दी',
    viewAllPyqs: 'सभी पिछले वर्ष के पेपर देखें',
    viewAllMocks: 'सभी मॉक टेस्ट देखें',
    cbt1PyqEmpty: 'इस संग्रह में अभी RRB NTPC Graduate CBT 1 की आधिकारिक शिफ्ट पेपर उपलब्ध नहीं हैं।',
    cbt2PyqEmpty: 'इस संग्रह में अभी RRB NTPC Graduate CBT 2 की आधिकारिक शिफ्ट पेपर उपलब्ध नहीं हैं।',
    filteredPyqEmpty: 'चुने गए वर्ष के लिए RRB NTPC Graduate की कोई शिफ्ट पेपर उपलब्ध नहीं है।',
    resetYearFilter: 'सभी वर्ष देखें',
    backToCbt1: 'CBT 1 पेपर देखें',
    backToCbt2: 'CBT 2 पेपर देखें',
    mockEmptyTitle: 'स्नातक फुल मॉक टेस्ट सीरीज़ तैयार की जा रही है',
    mockEmptyDesc:
      'यहाँ कोई नकली टेस्ट नहीं दिखाया जाता। फुल मॉक तैयार होने तक, नीचे असली CEN 06/2025 स्नातक पेपरों से बने लाइव अध्याय अभ्यास हल करें।',
    drillsFallbackLabel: 'लाइव एनटीपीसी अध्याय अभ्यास',
    openDrillBtn: 'अभ्यास खोलें',
    aboutTitle: 'RRB NTPC Graduate परीक्षा परिचय',
    aboutDesc:
      'रेलवे भर्ती बोर्ड (RRB) CEN 06/2025 के तहत स्टेशन मास्टर, गुड्स ट्रेन मैनेजर, चीफ कमर्शियल कम टिकट सुपरवाइजर और सीनियर क्लर्क सहित 5,810 स्नातक पदों पर भर्ती आयोजित करता है।',
    aboutRows: [
      ['आयोजक संस्था', 'रेलवे भर्ती बोर्ड (RRB)'],
      ['न्यूनतम योग्यता', 'मान्यता प्राप्त विश्वविद्यालय से स्नातक'],
      ['परीक्षा माध्यम', 'कंप्यूटर आधारित टेस्ट (CBT)'],
      ['चयन चरण', 'CBT 1, CBT 2, स्किल/CBAT, DV व मेडिकल'],
      ['प्रश्न प्रकार', 'वस्तुनिष्ठ प्रश्न (100 / 120 प्रश्न)'],
      ['कुल पद (CEN 06/2025)', '5,810 स्नातक स्तरीय पद'],
      ['आधिकारिक वेबसाइट', 'rrbcdg.gov.in'],
    ],
    patternTitle: 'परीक्षा पैटर्न',
    patternSub: 'CBT 1 और CBT 2 में विषय-वार प्रश्नों और अंकों का पूरा विवरण।',
    patternRows: [
      ['सामान्य जागरूकता (GA)', '40', '50'],
      ['गणित (Mathematics)', '30', '35'],
      ['सामान्य बुद्धिमत्ता व तर्कशक्ति', '30', '35'],
      ['कुल प्रश्न', '100', '120'],
      ['कुल समय', '90 मिनट', '90 मिनट'],
      ['नकारात्मक अंकन', '1/3 (−0.33)', '1/3 (−0.33)'],
    ],
    patternCols: ['विषय', 'CBT 1', 'CBT 2'],
    syllabusTitle: 'पाठ्यक्रम (Syllabus)',
    syllabusSub: 'CEN 06/2025 के प्रमुख अध्याय सीधे लाइव अभ्यास ड्रिल्स से जुड़े हैं।',
    selectionTitle: 'चयन प्रक्रिया',
    selectionSub: 'RRB NTPC Graduate CEN 06/2025 में चयन निम्न चरणों से होता है:',
    selectionSteps: [
      { label: 'CBT 1', sub: 'प्रारंभिक (100 प्रश्न)' },
      { label: 'CBT 2', sub: 'मुख्य मेरिट (120 प्रश्न)' },
      { label: 'स्किल / एप्टीट्यूड', sub: 'CBAT या टाइपिंग (पद अनुसार)' },
      { label: 'दस्तावेज़ सत्यापन', sub: 'मूल प्रमाण पत्र जांच' },
      { label: 'मेडिकल परीक्षा', sub: 'A-2 / B-2 / C-2 मानक' },
    ],
    selectionNote:
      'स्टेशन मास्टर और ट्रैफिक असिस्टेंट के लिए CBAT अनिवार्य है। सीनियर क्लर्क एवं अकाउंट असिस्टेंट के लिए टाइपिंग टेस्ट लागू होता है।',
    strategyTitle: 'तैयारी की रणनीति',
    strategySub: '−⅓ नकारात्मक अंकन के बीच गति और सटीकता सुधारने का व्यावहारिक क्रम:',
    strategyPoints: [
      'प्रतिशत, अनुपात, समय एवं कार्य तथा संख्या प्रणाली के मूल सूत्र पहले पक्के करें।',
      '90 मिनट के सख्त टाइमर में 2026 CEN 06/2025 के वास्तविक शिफ्ट पेपर हल करें।',
      'सामान्य जागरूकता 15–18 मिनट में पूरा करें ताकि गणित व तर्कशक्ति के लिए समय बचे।',
      'अनुमान लगाने से बचें — हर तीन गलत उत्तर एक सही अंक काट लेते हैं।',
      'रिवीज़न नोटबुक से अपने गलत व चिन्हित प्रश्नों का नियमित दोहराव करें।',
    ],
    strategyLinks: {
      revision: 'रिवीज़न नोटबुक खोलें',
      typing: 'टाइपिंग स्किल अभ्यास',
    },
    faqTitle: 'अक्सर पूछे जाने वाले प्रश्न',
    faqs: [
      ['क्या OpenMockTest पर RRB NTPC Graduate के टेस्ट मुफ्त हैं?', 'हाँ। सभी शिफ्ट-वार PYQs, अध्याय अभ्यास, स्कोरकार्ड और CBT अभ्यास 100% मुफ्त हैं — बिना किसी लॉगिन या OTP के।'],
      ['क्या मैं पेपर शुरू करने से पहले या दौरान भाषा बदल सकता हूँ?', 'हाँ। किसी भी पेपर कार्ड पर बने English / हिन्दी बटन से अपनी पसंदीदा भाषा में सीधा टेस्ट खोलें या CBT टूलबार से भाषा बदलें।'],
      ['RRB NTPC Graduate में नकारात्मक अंकन कैसे गिना जाता है?', 'प्रत्येक सही उत्तर के लिए +1 अंक मिलता है और प्रत्येक गलत उत्तर पर 1/3 (0.33) अंक कटते हैं। अनुत्तरित प्रश्नों पर कोई कटौती नहीं होती।'],
      ['CBT 1 और CBT 2 के पैटर्न में क्या अंतर है?', 'CBT 1 क्वालीफाइंग चरण है (100 प्रश्न, 90 मिनट), जबकि CBT 2 में 120 प्रश्न (GA 50, Maths 35, Reasoning 35) 90 मिनट में हल करने होते हैं।'],
      ['क्या मैं डिटेल्स पेज खोले बिना सीधा टेस्ट शुरू कर सकता हूँ?', 'हाँ। English या हिन्दी चुनकर "शुरू करें" पर क्लिक करते ही CBT टाइमर के साथ खुल जाता है, जबकि शीर्षक पर क्लिक करके आप विवरण पृष्ठ देख सकते हैं।'],
      ['क्या विवरण पृष्ठ पर टेस्ट देने से पहले उत्तर कुंजी दिखती है?', 'नहीं। परीक्षा की निष्पक्षता बनाए रखने के लिए सार्वजनिक विवरण पृष्ठ केवल प्रश्न और पैटर्न दिखाता है; सटीक स्कोर व हल टेस्ट सबमिट करने पर तुरंत मिलते हैं।'],
    ],
    listing: {
      pyqPageTitle: 'RRB NTPC Graduate पिछले वर्ष के सभी प्रश्न पत्र (वर्ष व शिफ्ट वार)',
      pyqPageDesc:
        'तिथि, शिफ्ट नंबर और डिवाइस प्रगति के अनुसार सभी समीक्षा किए गए CEN 06/2025 स्नातक CBT 1 पेपर देखें।',
      mockPageTitle: 'RRB NTPC Graduate मॉक टेस्ट सीरीज़ एवं विषय अभ्यास',
      mockPageDesc:
        'CEN 06/2025 स्नातक पैटर्न पर आधारित मॉक टेस्ट और विषय-वार अध्याय अभ्यास देखें।',
      pyqListHeading: 'पिछले वर्षों के प्रश्न (PYQs)',
      pyqListSub: 'पिछले वर्षों के वास्तविक RRB NTPC प्रश्नों का अभ्यास करें और परीक्षा के लिए तैयार हों।',
      pyqRowLabel: 'आरआरबी एनटीपीसी स्नातक – PYQ ({year})',
      filterExam: 'परीक्षा',
      filterYear: 'वर्ष',
      filterStatus: 'स्थिति',
      colExamYear: 'परीक्षा / वर्ष',
      colDate: 'तिथि',
      colQuestions: 'प्रश्न',
      colAction: 'कार्रवाई',
      showingRange: 'कुल {total} PYQs में से {start}–{end} दिख रहे हैं',
      goToPage: 'पृष्ठ {page} पर जाएँ',
      paginationLabel: 'PYQ पृष्ठ',
      prevPage: 'पिछला पृष्ठ',
      nextPage: 'अगला पृष्ठ',
      noMatchingPyq: 'इन फ़िल्टरों से मेल खाता कोई PYQ पेपर नहीं मिला।',
      searchPlaceholder: 'तिथि, माह (जैसे 16 March) या शिफ्ट खोजें...',
      allShifts: 'सभी शिफ्ट',
      shiftPrefix: 'शिफ्ट',
      statusAll: 'सभी स्थिति',
      statusNotStarted: 'शुरू नहीं',
      statusInProgress: 'जारी',
      statusCompleted: 'पूर्ण',
      resetFilters: 'फ़िल्टर रीसेट',
      chaptersHeading: 'विषय-वार एनटीपीसी अध्याय अभ्यास',
      chaptersSub: 'CBT मोड में सीधे उच्च-भार वाले अध्यायों का अभ्यास करें।',
      backToHub: 'RRB NTPC Graduate हब पर वापस जाएँ',
      attemptedBadge: 'पूर्ण',
      inProgressBadge: 'जारी',
      viewResult: 'परिणाम',
    },
    detail: {
      attemptDirect: 'सीधे CBT में हल करें',
      resumeDirect: 'अधूरा CBT जारी रखें',
      savedResultCta: 'अंतिम सहेजा परिणाम देखें',
      questionsHeading: 'उपलब्ध प्रश्न पूर्वावलोकन',
      questionsNotice:
        'नीचे दिए गए प्रश्न व विकल्प समीक्षा और पैटर्न समझने के लिए हैं। सही उत्तर और विस्तृत व्याख्या CBT सबमिट करने के तुरंत बाद उपलब्ध होती है।',
      allSections: 'सभी अनुभाग',
      searchQuestions: 'प्रश्न या अध्याय खोजें...',
      loadMore: 'और प्रश्न दिखाएँ',
      loadingFullPaper: 'पूरा प्रश्न पत्र लोड हो रहा है...',
      loadPaperError: 'पूरा प्रश्न पत्र लोड नहीं हो सका। कृपया पुनः प्रयास करें।',
      retryLoad: 'पुनः प्रयास करें',
      patternBoxTitle: 'विषय-वार प्रश्न विभाजन',
      patternCols: ['अनुभाग', 'प्रश्न', 'अधिकतम अंक', 'प्रतिशत'],
      relatedTitle: 'अन्य RRB NTPC Graduate शिफ्ट पेपर',
      backToAllPyqs: 'सभी Graduate PYQs',
      backToAllMocks: 'सभी Graduate मॉक टेस्ट',
    },
  },
} as const;

export type NtpcHubLocaleCopy = {
  bcHome: string;
  bcRailways: string;
  bcGraduate: string;
  bcPyqs: string;
  bcMocks: string;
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
  mockTitle: string;
  mockSub: string;
  cbt1Tab: string;
  cbt2Tab: string;
  allYears: string;
  yearGroupSuffix: string;
  attemptBtn: string;
  resumeBtn: string;
  startTestBtn: string;
  langEn: string;
  langHi: string;
  viewAllPyqs: string;
  viewAllMocks: string;
  cbt1PyqEmpty: string;
  cbt2PyqEmpty: string;
  filteredPyqEmpty: string;
  resetYearFilter: string;
  backToCbt1: string;
  backToCbt2: string;
  mockEmptyTitle: string;
  mockEmptyDesc: string;
  drillsFallbackLabel: string;
  openDrillBtn: string;
  aboutTitle: string;
  aboutDesc: string;
  aboutRows: readonly (readonly [string, string])[];
  patternTitle: string;
  patternSub: string;
  patternRows: readonly (readonly [string, string, string])[];
  patternCols: readonly [string, string, string];
  syllabusTitle: string;
  syllabusSub: string;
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
  listing: {
    pyqPageTitle: string;
    pyqPageDesc: string;
    mockPageTitle: string;
    mockPageDesc: string;
    pyqListHeading: string;
    pyqListSub: string;
    pyqRowLabel: string;
    filterExam: string;
    filterYear: string;
    filterStatus: string;
    colExamYear: string;
    colDate: string;
    colQuestions: string;
    colAction: string;
    showingRange: string;
    goToPage: string;
    paginationLabel: string;
    prevPage: string;
    nextPage: string;
    noMatchingPyq: string;
    searchPlaceholder: string;
    allShifts: string;
    shiftPrefix: string;
    statusAll: string;
    statusNotStarted: string;
    statusInProgress: string;
    statusCompleted: string;
    resetFilters: string;
    chaptersHeading: string;
    chaptersSub: string;
    backToHub: string;
    attemptedBadge: string;
    inProgressBadge: string;
    viewResult: string;
  };
  detail: {
    attemptDirect: string;
    resumeDirect: string;
    savedResultCta: string;
    questionsHeading: string;
    questionsNotice: string;
    allSections: string;
    searchQuestions: string;
    loadMore: string;
    loadingFullPaper: string;
    loadPaperError: string;
    retryLoad: string;
    patternBoxTitle: string;
    patternCols: readonly [string, string, string, string];
    relatedTitle: string;
    backToAllPyqs: string;
    backToAllMocks: string;
  };
};

const undergraduateHubCopy: Record<Lang, NtpcHubLocaleCopy> = {
  en: {
    ...graduateHubCopy.en,
    bcGraduate: 'RRB NTPC Undergraduate',
    authority: 'Railway Recruitment Board · CEN 06/2024',
    heroTitle: 'RRB NTPC Undergraduate',
    heroSubtitle: 'Non-Technical Popular Categories (10+2 Level)',
    heroDesc:
      'Prepare for RRB NTPC Undergraduate (CEN 06/2024 CBT 1 & CBT 2) with 57 August–September 2025 shift papers, topic drills, full syllabus breakdown, and direct Hindi / English CBT launch.',
    highlights: [
      ['Mode of Exam', 'Computer Based Test (CBT)'],
      ['Total Stages', 'CBT 1, CBT 2 & Typing Skill Test'],
      ['Questions (CBT 1)', '100 Questions (100 Marks)'],
      ['Duration', '90 Minutes'],
      ['Negative Marking', '1/3 (0.33) per wrong answer'],
    ],
    practiceHeading: 'Practice for RRB NTPC Undergraduate',
    pyqSub: '57 CBT-1 shift papers (August–September 2025) from CEN 06/2024 organized by date and shift.',
    cbt1PyqEmpty: 'Official RRB NTPC Undergraduate CBT 1 shift papers have not been released in this archive yet.',
    cbt2PyqEmpty: 'Official RRB NTPC Undergraduate CBT 2 shift papers have not been released in this archive yet.',
    filteredPyqEmpty: 'No RRB NTPC Undergraduate shift papers match the selected year.',
    mockEmptyTitle: 'Undergraduate full-length mock series is being curated',
    mockEmptyDesc:
      'Zero placeholder mocks are listed here. While full-length 10+2 mock sets are finalized, launch live chapter drills extracted from reviewed NTPC shift papers below.',
    aboutTitle: 'About RRB NTPC Undergraduate',
    aboutDesc:
      'The Railway Recruitment Boards (RRBs) conduct CEN 06/2024 Undergraduate Level (12th / +2 stage) recruitment for non-technical categories including Commercial cum Ticket Clerk, Accounts Clerk cum Typist, Junior Clerk cum Typist, and Trains Clerk.',
    aboutRows: [
      ['Conducting Authority', 'Railway Recruitment Boards (RRB)'],
      ['Qualification', '12th (+2 Stage) or Equivalent from Recognized Board'],
      ['Examination Mode', 'Computer Based Test (CBT)'],
      ['Recruitment Stages', 'CBT 1, CBT 2, Typing Skill Test, DV & Medical'],
      ['Question Type', 'Objective MCQs (100 / 120 Qs)'],
      ['Notification Reference', 'CEN 06/2024 (10+2 Undergraduate)'],
      ['Official Website', 'rrbcdg.gov.in'],
    ],
    syllabusSub: 'High-yield 10+2 level chapters linked directly to live practice drills.',
    selectionSub: 'RRB NTPC Undergraduate CEN 06/2024 follows a multi-stage screening, merit, and verification process:',
    selectionSteps: [
      { label: 'CBT 1', sub: 'Screening (100 Qs)' },
      { label: 'CBT 2', sub: 'Merit Stage (120 Qs)' },
      { label: 'Typing Skill Test', sub: 'Post-wise Qualification' },
      { label: 'Document Verification', sub: 'Original Certificates' },
      { label: 'Medical Examination', sub: 'B-2 / C-2 Standards' },
    ],
    selectionNote:
      'Typing Skill Test (English 30 WPM or Hindi 25 WPM) applies to Accounts Clerk cum Typist and Junior Clerk cum Typist posts.',
    strategyPoints: [
      'Master core arithmetic and reasoning speed traps first — 60 of 100 CBT 1 questions come from Maths & Reasoning.',
      'Solve real August–September 2025 CEN 06/2024 shift papers under a strict 90-minute CBT timer.',
      'Complete General Awareness concisely in 15–18 minutes to leave steady calculation time.',
      'Skip uncertain guesses early — −1/3 negative marking makes accuracy decisive.',
      'Track mistakes and revise weak chapters using your Revision Notebook.',
    ],
    faqs: [
      ['Are RRB NTPC Undergraduate mock tests and shift PYQs free on OpenMockTest?', 'Yes. All 57 CEN 06/2024 CBT-1 shift papers (English and Hindi), chapter drills, and detailed scorecards are 100% free with zero login or OTP.'],
      ['Can I switch between English and Hindi before or during a test?', 'Yes. Choose English or हिन्दी beside any paper card to launch directly in that language, or toggle question language in the CBT header where supported.'],
      ['How is negative marking calculated in RRB NTPC Undergraduate?', 'Each correct response awards +1 mark and every wrong answer deducts 1/3 (0.33) mark. Unattempted questions have zero penalty.'],
      ['What is the difference between CBT 1 and CBT 2 exam patterns?', 'CBT 1 screens candidates via 100 questions (40 GA, 30 Maths, 30 Reasoning) in 90 minutes, while CBT 2 determines final merit via 120 questions (50 GA, 35 Maths, 35 Reasoning) in 90 minutes.'],
      ['Can I launch a shift paper directly without opening the details page?', 'Yes. Pick English or हिन्दी beside any shift and click Attempt to open the timed CBT runner immediately; click any paper title to preview questions first.'],
      ['Does opening a PYQ detail page leak answer keys before submission?', 'No. Public paper preview pages show the authentic questions, pattern, and chapter distribution without answer keys until your attempt is submitted.'],
    ],
    listing: {
      ...graduateHubCopy.en.listing,
      pyqPageTitle: 'RRB NTPC UG Previous Year Papers',
      pyqPageDesc:
        'Browse all 57 reviewed CEN 06/2024 Undergraduate CBT 1 shift papers from August–September 2025 by date, shift, and status.',
      mockPageTitle: 'RRB NTPC UG Mock Tests',
      mockPageDesc:
        'Browse published Undergraduate CBT 1 & CBT 2 full mocks and subject-wise chapter drills.',
      searchPlaceholder: 'Search by date, month (e.g. 7 August), or shift...',
      pyqRowLabel: 'RRB NTPC Undergraduate – PYQ ({year})',
      backToHub: 'Back to RRB NTPC Undergraduate Hub',
    },
    detail: {
      ...graduateHubCopy.en.detail,
      relatedTitle: 'Related RRB NTPC Undergraduate Shifts',
      backToAllPyqs: 'All Undergraduate PYQs',
      backToAllMocks: 'All Undergraduate Mock Tests',
    },
  },
  hi: {
    ...graduateHubCopy.hi,
    bcGraduate: 'आरआरबी एनटीपीसी अंडरग्रेजुएट (10+2)',
    authority: 'रेलवे भर्ती बोर्ड · CEN 06/2024',
    heroTitle: 'RRB NTPC Undergraduate',
    heroSubtitle: 'नॉन-टेक्निकल पॉपुलर कैटेगरी (10+2 / 12वीं स्तर)',
    heroDesc:
      'अगस्त–सितंबर 2025 की 57 वास्तविक CBT-1 शिफ्ट पेपरों, अध्याय-वार अभ्यास, विस्तृत परीक्षा पैटर्न और हिंदी / अंग्रेज़ी में डायरेक्ट CBT लॉन्च के साथ RRB NTPC Undergraduate (CEN 06/2024) की तैयारी करें।',
    highlights: [
      ['परीक्षा का माध्यम', 'कंप्यूटर आधारित टेस्ट (CBT)'],
      ['कुल चरण', 'CBT 1, CBT 2 एवं टाइपिंग स्किल टेस्ट'],
      ['प्रश्न (CBT 1)', '100 प्रश्न (100 अंक)'],
      ['कुल समय', '90 मिनट'],
      ['नकारात्मक अंकन', 'प्रत्येक गलत उत्तर पर 1/3 (0.33)'],
    ],
    practiceHeading: 'RRB NTPC Undergraduate के लिए अभ्यास करें',
    pyqSub: 'CEN 06/2024 (अगस्त–सितंबर 2025) की 57 समीक्षा की गई CBT-1 शिफ्ट पेपर तिथि व शिफ्ट अनुसार।',
    cbt1PyqEmpty: 'इस संग्रह में अभी RRB NTPC Undergraduate CBT 1 की आधिकारिक शिफ्ट पेपर उपलब्ध नहीं हैं।',
    cbt2PyqEmpty: 'इस संग्रह में अभी RRB NTPC Undergraduate CBT 2 की आधिकारिक शिफ्ट पेपर उपलब्ध नहीं हैं।',
    filteredPyqEmpty: 'चुने गए वर्ष के लिए RRB NTPC Undergraduate की कोई शिफ्ट पेपर उपलब्ध नहीं है।',
    mockEmptyTitle: 'अंडरग्रेजुएट फुल मॉक टेस्ट सीरीज़ तैयार की जा रही है',
    mockEmptyDesc:
      'यहाँ कोई नकली टेस्ट नहीं दिखाया जाता। फुल मॉक तैयार होने तक, नीचे एनटीपीसी पेपरों से बने लाइव अध्याय अभ्यास हल करें।',
    aboutTitle: 'RRB NTPC Undergraduate परीक्षा परिचय',
    aboutDesc:
      'रेलवे भर्ती बोर्ड (RRB) CEN 06/2024 के अंतर्गत कमर्शियल कम टिकट क्लर्क, अकाउंट्स क्लर्क कम टाइपिस्ट, जूनियर क्लर्क कम टाइपिस्ट व ट्रेन्स क्लर्क जैसे 12वीं (10+2) स्तरीय पदों की भर्ती आयोजित करता है।',
    aboutRows: [
      ['आयोजक संस्था', 'रेलवे भर्ती बोर्ड (RRB)'],
      ['न्यूनतम योग्यता', 'मान्यता प्राप्त बोर्ड से 12वीं (10+2) उत्तीर्ण'],
      ['परीक्षा माध्यम', 'कंप्यूटर आधारित टेस्ट (CBT)'],
      ['चयन चरण', 'CBT 1, CBT 2, टाइपिंग टेस्ट, DV व मेडिकल'],
      ['प्रश्न प्रकार', 'वस्तुनिष्ठ प्रश्न (100 / 120 प्रश्न)'],
      ['विज्ञापन संदर्भ', 'CEN 06/2024 (10+2 स्तर)'],
      ['आधिकारिक वेबसाइट', 'rrbcdg.gov.in'],
    ],
    syllabusSub: '10+2 स्तर के प्रमुख अध्याय सीधे लाइव अभ्यास ड्रिल्स से जुड़े हैं।',
    selectionSub: 'RRB NTPC Undergraduate CEN 06/2024 में चयन निम्न चरणों से होता है:',
    selectionSteps: [
      { label: 'CBT 1', sub: 'प्रारंभिक (100 प्रश्न)' },
      { label: 'CBT 2', sub: 'मुख्य मेरिट (120 प्रश्न)' },
      { label: 'टाइपिंग स्किल टेस्ट', sub: 'पद अनुसार अर्हता' },
      { label: 'दस्तावेज़ सत्यापन', sub: 'मूल प्रमाण पत्र जांच' },
      { label: 'मेडिकल परीक्षा', sub: 'B-2 / C-2 मानक' },
    ],
    selectionNote:
      'अकाउंट्स क्लर्क कम टाइपिस्ट और जूनियर क्लर्क कम टाइपिस्ट पदों के लिए टाइपिंग टेस्ट (अंग्रेज़ी 30 WPM या हिंदी 25 WPM) अनिवार्य होता है।',
    strategyPoints: [
      'गणित और तर्कशक्ति की गति व सटीकता मजबूत करें — CBT 1 के 100 में से 60 प्रश्न इन्हीं दो विषयों से आते हैं।',
      '90 मिनट के सख्त टाइमर में अगस्त–सितंबर 2025 CEN 06/2024 के वास्तविक शिफ्ट पेपर हल करें।',
      'सामान्य जागरूकता 15–18 मिनट में पूरा करें ताकि गणना वाले प्रश्नों के लिए पर्याप्त समय बचे।',
      'अनुमान लगाने से बचें — −1/3 नकारात्मक अंकन में उच्च सटीकता सबसे निर्णायक होती है।',
      'रिवीज़न नोटबुक से अपने गलत व चिन्हित प्रश्नों का नियमित दोहराव करें।',
    ],
    faqs: [
      ['क्या OpenMockTest पर RRB NTPC Undergraduate के टेस्ट मुफ्त हैं?', 'हाँ। CEN 06/2024 की सभी 57 शिफ्ट-वार PYQs (हिंदी व अंग्रेज़ी), अध्याय अभ्यास और स्कोरकार्ड 100% मुफ्त हैं — बिना किसी लॉगिन या OTP के।'],
      ['क्या मैं पेपर शुरू करने से पहले या दौरान भाषा बदल सकता हूँ?', 'हाँ। किसी भी पेपर कार्ड पर English / हिन्दी बटन से अपनी पसंदीदा भाषा चुनकर सीधा CBT खोलें।'],
      ['RRB NTPC Undergraduate में नकारात्मक अंकन कैसे गिना जाता है?', 'प्रत्येक सही उत्तर के लिए +1 अंक मिलता है और प्रत्येक गलत उत्तर पर 1/3 (0.33) अंक कटते हैं। अनुत्तरित प्रश्नों पर कोई कटौती नहीं होती।'],
      ['CBT 1 और CBT 2 के पैटर्न में क्या अंतर है?', 'CBT 1 क्वालीफाइंग चरण है (100 प्रश्न, 90 मिनट), जबकि CBT 2 मेरिट चरण में 120 प्रश्न (GA 50, Maths 35, Reasoning 35) 90 मिनट में हल करने होते हैं।'],
      ['क्या मैं डिटेल्स पेज खोले बिना सीधा टेस्ट शुरू कर सकता हूँ?', 'हाँ। English या हिन्दी चुनकर "शुरू करें" पर क्लिक करते ही CBT टाइमर के साथ खुल जाता है; प्रश्न देखने के लिए शीर्षक पर क्लिक करें।'],
      ['क्या विवरण पृष्ठ पर टेस्ट देने से पहले उत्तर कुंजी दिखती है?', 'नहीं। परीक्षा की निष्पक्षता के लिए सार्वजनिक विवरण पृष्ठ केवल प्रश्न व पैटर्न दिखाता है; सही उत्तर व व्याख्या टेस्ट सबमिट करने पर मिलते हैं।'],
    ],
    listing: {
      ...graduateHubCopy.hi.listing,
      pyqPageTitle: 'RRB NTPC Undergraduate पिछले वर्ष के सभी प्रश्न पत्र (CEN 06/2024)',
      pyqPageDesc:
        'अगस्त–सितंबर 2025 की सभी 57 समीक्षा की गई CEN 06/2024 10+2 CBT 1 शिफ्ट पेपर तिथि व शिफ्ट अनुसार देखें।',
      mockPageTitle: 'RRB NTPC Undergraduate मॉक टेस्ट सीरीज़ एवं विषय अभ्यास',
      mockPageDesc:
        'CEN 06/2024 10+2 पैटर्न पर आधारित मॉक टेस्ट और विषय-वार अध्याय अभ्यास देखें।',
      searchPlaceholder: 'तिथि, माह (जैसे 7 August) या शिफ्ट खोजें...',
      pyqRowLabel: 'आरआरबी एनटीपीसी अंडरग्रेजुएट – PYQ ({year})',
      backToHub: 'RRB NTPC Undergraduate हब पर वापस जाएँ',
    },
    detail: {
      ...graduateHubCopy.hi.detail,
      relatedTitle: 'अन्य RRB NTPC Undergraduate शिफ्ट पेपर',
      backToAllPyqs: 'सभी Undergraduate PYQs',
      backToAllMocks: 'सभी Undergraduate मॉक टेस्ट',
    },
  },
};

export function getNtpcHubCopy(track: NtpcTrack, lang: Lang): NtpcHubLocaleCopy {
  if (track === 'undergraduate') return undergraduateHubCopy[lang];
  return graduateHubCopy[lang];
}

export type PyqEmptyStateAction =
  | { kind: 'reset-year'; label: string }
  | { kind: 'switch-stage'; targetStage: GraduateStage; label: string };

export type PyqEmptyState = {
  message: string;
  action: PyqEmptyStateAction | null;
};

export function resolvePyqEmptyState({
  stage,
  year,
  cbt1Count,
  cbt2Count,
  copy,
}: {
  stage: GraduateStage;
  year: string;
  cbt1Count: number;
  cbt2Count: number;
  copy: Pick<
    NtpcHubLocaleCopy,
    | 'cbt1PyqEmpty'
    | 'cbt2PyqEmpty'
    | 'filteredPyqEmpty'
    | 'resetYearFilter'
    | 'backToCbt1'
    | 'backToCbt2'
  >;
}): PyqEmptyState {
  const stageCount = stage === 'cbt1' ? cbt1Count : cbt2Count;
  if (year !== 'all' && stageCount > 0) {
    return {
      message: copy.filteredPyqEmpty,
      action: { kind: 'reset-year', label: copy.resetYearFilter },
    };
  }

  const message = stage === 'cbt1' ? copy.cbt1PyqEmpty : copy.cbt2PyqEmpty;
  const otherStage: GraduateStage = stage === 'cbt1' ? 'cbt2' : 'cbt1';
  const otherStageCount = otherStage === 'cbt1' ? cbt1Count : cbt2Count;
  if (otherStageCount > 0) {
    return {
      message,
      action: {
        kind: 'switch-stage',
        targetStage: otherStage,
        label: otherStage === 'cbt1' ? copy.backToCbt1 : copy.backToCbt2,
      },
    };
  }

  return { message, action: null };
}
