import { describe, expect, it } from 'vitest';
import {
  computeSscCglSectionBreakdown,
  filterSscCglShifts,
  parseSscCglShifts,
  pickRelatedSscCglShifts,
  resolveSscCglAttemptTarget,
  resolveSscCglPaperSlug,
  sscCglShiftDetailHref,
  sscCglShiftLaunchHref,
  sscCglShiftNumbers,
  sscCglYears,
} from '@/lib/ssc-cgl-hub';
import type { CatalogTest } from '@/server/catalog';
import type { PaperPayload } from '@/types/domain';

function makeTest(overrides: Partial<CatalogTest> & { slug: string }): CatalogTest {
  return {
    examSlug: 'ssc-cgl',
    setSlug: overrides.slug.replace(/^ssc-cgl-/, ''),
    kind: 'pyq_shift',
    titleEn: 'SSC CGL Tier 1 2025 (13 September 2025, Shift 2) - English',
    titleHi: 'एसएससी सीजीएल टियर 1 2025 (13 सितंबर 2025, शिफ्ट 2) - अंग्रेज़ी',
    totalQuestions: 100,
    totalMarks: '200.00',
    durationSec: 3600,
    marksCorrect: '2.00',
    marksWrong: '0.5000000000',
    isFree: true,
    ...overrides,
  };
}

const tests: CatalogTest[] = [
  makeTest({
    slug: 'ssc-cgl-2025-10-14-shift-2-en',
    setSlug: '2025-10-14-shift-2-en',
    totalQuestions: 94,
    totalMarks: '188.00',
    titleEn: 'SSC CGL Tier 1 2025 (14 October 2025, Shift 2) - English',
    titleHi: 'एसएससी सीजीएल टियर 1 2025 (14 अक्टूबर 2025, शिफ्ट 2) - अंग्रेज़ी',
  }),
  makeTest({
    slug: 'ssc-cgl-2025-09-13-shift-2-hi',
    setSlug: '2025-09-13-shift-2-hi',
    totalQuestions: 96,
    totalMarks: '192.00',
    titleEn: 'SSC CGL Tier 1 2025 (13 September 2025, Shift 2) - Hindi',
    titleHi: 'एसएससी सीजीएल टियर 1 2025 (13 सितंबर 2025, शिफ्ट 2) - हिन्दी',
  }),
  makeTest({
    slug: 'ssc-cgl-2025-09-13-shift-2-en',
    setSlug: '2025-09-13-shift-2-en',
    totalQuestions: 96,
    totalMarks: '192.00',
  }),
  makeTest({
    slug: 'ssc-cgl-2025-09-12-shift-1-en',
    setSlug: '2025-09-12-shift-1-en',
    titleEn: 'SSC CGL Tier 1 2025 (12 September 2025, Shift 1) - English',
    titleHi: 'एसएससी सीजीएल टियर 1 2025 (12 सितंबर 2025, शिफ्ट 1) - अंग्रेज़ी',
  }),
  makeTest({
    slug: 'ssc-cgl-2025-09-12-shift-1-hi',
    setSlug: '2025-09-12-shift-1-hi',
    titleEn: 'SSC CGL Tier 1 2025 (12 September 2025, Shift 1) - Hindi',
    titleHi: 'एसएससी सीजीएल टियर 1 2025 (12 सितंबर 2025, शिफ्ट 1) - हिन्दी',
  }),
];

const shifts = parseSscCglShifts(tests);

describe('canonical SSC CGL paper hrefs', () => {
  it('uses one language-free detail URL per shift pair', () => {
    const pair = shifts.find((shift) => shift.baseSlug === '2025-09-13-shift-2');
    expect(pair).toBeDefined();
    expect(pair && sscCglShiftDetailHref(pair)).toBe('/ssc-cgl/pyq/2025-09-13-shift-2/');
  });

  it('launches the CBT runner from the canonical /attempt/ route with the chosen language', () => {
    const pair = shifts.find((shift) => shift.baseSlug === '2025-09-13-shift-2');
    const enOnly = shifts.find((shift) => shift.baseSlug === '2025-10-14-shift-2');
    expect(pair && sscCglShiftLaunchHref(pair, 'en')).toBe(
      '/ssc-cgl/pyq/2025-09-13-shift-2/attempt/?lang=en&start=1',
    );
    expect(pair && sscCglShiftLaunchHref(pair, 'hi')).toBe(
      '/ssc-cgl/pyq/2025-09-13-shift-2/attempt/?lang=hi&start=1',
    );
    expect(enOnly && sscCglShiftLaunchHref(enOnly, 'hi')).toBe(
      '/ssc-cgl/pyq/2025-10-14-shift-2/attempt/?lang=en&start=1',
    );
  });
});

describe('resolveSscCglPaperSlug', () => {
  it('resolves canonical base slugs without a requested language', () => {
    const resolved = resolveSscCglPaperSlug(shifts, '2025-09-13-shift-2');
    expect(resolved?.item.baseSlug).toBe('2025-09-13-shift-2');
    expect(resolved?.requestedLang).toBeNull();
  });

  it('resolves legacy language-suffixed set slugs and full test slugs', () => {
    const hi = resolveSscCglPaperSlug(shifts, '2025-09-13-shift-2-hi');
    expect(hi?.item.baseSlug).toBe('2025-09-13-shift-2');
    expect(hi?.requestedLang).toBe('hi');

    const en = resolveSscCglPaperSlug(shifts, 'ssc-cgl-2025-09-12-shift-1-en');
    expect(en?.item.baseSlug).toBe('2025-09-12-shift-1');
    expect(en?.requestedLang).toBe('en');
  });

  it('normalizes case, whitespace, and surrounding slashes', () => {
    const resolved = resolveSscCglPaperSlug(shifts, '  /SSC-CGL-2025-09-12-SHIFT-1-HI/ ');
    expect(resolved?.item.baseSlug).toBe('2025-09-12-shift-1');
    expect(resolved?.requestedLang).toBe('hi');
  });

  it('returns null for unknown dates, shifts, and malformed slugs', () => {
    expect(resolveSscCglPaperSlug(shifts, '2025-09-13-shift-9')).toBeNull();
    expect(resolveSscCglPaperSlug(shifts, '2024-09-13-shift-2')).toBeNull();
    expect(resolveSscCglPaperSlug(shifts, 'not-a-paper')).toBeNull();
  });
});

describe('resolveSscCglAttemptTarget', () => {
  it('picks the requested language and exposes the alternate test slug', () => {
    const en = resolveSscCglAttemptTarget(shifts, '2025-09-13-shift-2', null);
    expect(en?.initialLang).toBe('en');
    expect(en?.testSlug).toBe('ssc-cgl-2025-09-13-shift-2-en');
    expect(en?.alternateTestSlug).toBe('ssc-cgl-2025-09-13-shift-2-hi');
    expect(en?.canonicalSlug).toBe('2025-09-13-shift-2');

    const hi = resolveSscCglAttemptTarget(shifts, '2025-09-13-shift-2', 'hi');
    expect(hi?.initialLang).toBe('hi');
    expect(hi?.testSlug).toBe('ssc-cgl-2025-09-13-shift-2-hi');
    expect(hi?.alternateTestSlug).toBe('ssc-cgl-2025-09-13-shift-2-en');
  });

  it('honours the legacy slug language when no query language is supplied', () => {
    const hi = resolveSscCglAttemptTarget(shifts, '2025-09-13-shift-2-hi', null);
    expect(hi?.initialLang).toBe('hi');
  });

  it('falls back to the available language for single-language shifts', () => {
    const fallback = resolveSscCglAttemptTarget(shifts, '2025-10-14-shift-2', 'hi');
    expect(fallback?.initialLang).toBe('en');
    expect(fallback?.testSlug).toBe('ssc-cgl-2025-10-14-shift-2-en');
    expect(fallback?.alternateTestSlug).toBeNull();
  });

  it('carries the test metadata needed for attempt metadata and the runner', () => {
    const target = resolveSscCglAttemptTarget(shifts, '2025-09-13-shift-2', 'en');
    expect(target?.totalQuestions).toBe(96);
    expect(target?.durationMin).toBe(60);
    expect(target?.marksCorrect).toBe(2);
    expect(target?.marksWrong).toBe(0.5);
    expect(target?.titleEn).toContain('13 September 2025');
    expect(target?.titleHi).toContain('13 सितंबर 2025');
  });

  it('returns null for an unknown paper', () => {
    expect(resolveSscCglAttemptTarget(shifts, '2025-09-13-shift-9', 'en')).toBeNull();
  });
});

describe('SSC CGL listing filters', () => {
  it('filters by year, shift number, and completeness together', () => {
    expect(filterSscCglShifts(shifts, { year: '2025' })).toHaveLength(3);
    expect(filterSscCglShifts(shifts, { year: '2024' })).toEqual([]);
    expect(
      filterSscCglShifts(shifts, { shiftNumber: 2 }).map((item) => item.baseSlug),
    ).toEqual(['2025-10-14-shift-2', '2025-09-13-shift-2']);
    expect(
      filterSscCglShifts(shifts, { completeness: 'short', shiftNumber: 1 }),
    ).toEqual([]);
  });

  it('searches by date, month name, shift number, and paper slug', () => {
    expect(
      filterSscCglShifts(shifts, { query: '13 Sep' }).map((item) => item.baseSlug),
    ).toEqual(['2025-09-13-shift-2']);
    expect(
      filterSscCglShifts(shifts, { query: '12 September' }).map((item) => item.baseSlug),
    ).toEqual(['2025-09-12-shift-1']);
    expect(
      filterSscCglShifts(shifts, { query: 'शिफ्ट 2' }).map((item) => item.baseSlug),
    ).toEqual(['2025-10-14-shift-2', '2025-09-13-shift-2']);
    expect(
      filterSscCglShifts(shifts, { query: 'shift 1' }).map((item) => item.baseSlug),
    ).toEqual(['2025-09-12-shift-1']);
  });

  it('lists unique years and shift numbers in a stable order', () => {
    expect(sscCglYears(shifts)).toEqual(['2025']);
    expect(sscCglShiftNumbers(shifts)).toEqual([1, 2]);
  });
});

describe('pickRelatedSscCglShifts', () => {
  it('alternates newer and older shifts around the current paper', () => {
    expect(
      pickRelatedSscCglShifts(shifts, '2025-09-13-shift-2', 2).map((item) => item.baseSlug),
    ).toEqual(['2025-10-14-shift-2', '2025-09-12-shift-1']);
  });

  it('never includes the current paper and falls back to the first shifts', () => {
    const related = pickRelatedSscCglShifts(shifts, '2025-10-14-shift-2', 6);
    expect(related.map((item) => item.baseSlug)).toEqual([
      '2025-09-13-shift-2',
      '2025-09-12-shift-1',
    ]);
    expect(pickRelatedSscCglShifts(shifts, 'missing', 1)).toHaveLength(1);
  });
});

describe('computeSscCglSectionBreakdown', () => {
  const paper: PaperPayload = {
    test: {
      slug: 'ssc-cgl-2025-09-13-shift-2-en',
      setSlug: '2025-09-13-shift-2-en',
      examSlug: 'ssc-cgl',
      language: 'en',
      examNameEn: 'SSC CGL',
      examNameHi: 'एसएससी सीजीएल',
      titleEn: 'SSC CGL Tier 1 2025 (13 September 2025, Shift 2) - English',
      titleHi: 'एसएससी सीजीएल टियर 1 2025 (13 सितंबर 2025, शिफ्ट 2) - अंग्रेज़ी',
      kind: 'pyq_shift',
      durationSec: 3600,
      totalQuestions: 3,
      totalMarks: 6,
      marksCorrect: 2,
      marksWrong: 0.5,
      cutoff: null,
      youtubeUrl: null,
      sourceLabel: null,
      startsAt: null,
    },
    sections: [
      {
        code: 'A',
        subjectKey: 'reasoning',
        nameEn: 'General Intelligence & Reasoning',
        nameHi: 'सामान्य बुद्धिमत्ता एवं तर्कशक्ति',
        topicsEn: '',
        topicsHi: '',
        questionCount: 2,
        sortOrder: 1,
      },
      {
        code: 'B',
        subjectKey: 'gk',
        nameEn: 'General Awareness',
        nameHi: 'सामान्य जागरूकता',
        topicsEn: '',
        topicsHi: '',
        questionCount: 1,
        sortOrder: 2,
      },
    ],
    questions: [
      {
        id: 'q1',
        externalId: 'q1',
        sectionCode: 'A',
        textEn: 'Q1',
        textHi: 'प्र1',
        optionsEn: ['a', 'b', 'c', 'd'],
        optionsHi: null,
        passageEn: null,
        passageHi: null,
        imageUrl: null,
        partDVariant: null,
        topic: { nameEn: 'Series', nameHi: 'श्रृंखला' },
      },
      {
        id: 'q2',
        externalId: 'q2',
        sectionCode: 'A',
        textEn: 'Q2',
        textHi: 'प्र2',
        optionsEn: ['a', 'b', 'c', 'd'],
        optionsHi: null,
        passageEn: null,
        passageHi: null,
        imageUrl: null,
        partDVariant: null,
        topic: { nameEn: 'Series', nameHi: 'श्रृंखला' },
      },
      {
        id: 'q3',
        externalId: 'q3',
        sectionCode: 'B',
        textEn: 'Q3',
        textHi: 'प्र3',
        optionsEn: ['a', 'b', 'c', 'd'],
        optionsHi: null,
        passageEn: null,
        passageHi: null,
        imageUrl: null,
        partDVariant: null,
        topic: { nameEn: 'Polity', nameHi: 'राजनीति' },
      },
    ],
  };

  it('counts real public questions, marks, and share per section', () => {
    const rows = computeSscCglSectionBreakdown(paper, 'en');
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({
      code: 'A',
      name: 'General Intelligence & Reasoning',
      questionCount: 2,
      maxMarks: 4,
      sharePercent: 67,
      topics: ['Series'],
    });
    expect(rows[1]).toMatchObject({
      code: 'B',
      name: 'General Awareness',
      questionCount: 1,
      maxMarks: 2,
      sharePercent: 33,
      topics: ['Polity'],
    });
  });

  it('localizes section names and topic labels for Hindi', () => {
    const rows = computeSscCglSectionBreakdown(paper, 'hi');
    expect(rows[0]?.name).toBe('सामान्य बुद्धिमत्ता एवं तर्कशक्ति');
    expect(rows[0]?.topics).toEqual(['श्रृंखला']);
    expect(rows[1]?.name).toBe('सामान्य जागरूकता');
    expect(rows[1]?.topics).toEqual(['राजनीति']);
  });

  it('never returns chapter slugs that could become dead links', () => {
    const rows = computeSscCglSectionBreakdown(paper, 'en');
    for (const row of rows) {
      expect(Object.keys(row)).toEqual([
        'code',
        'name',
        'questionCount',
        'maxMarks',
        'sharePercent',
        'topics',
      ]);
    }
  });
});
