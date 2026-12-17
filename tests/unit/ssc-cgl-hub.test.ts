import { describe, expect, it } from 'vitest';
import {
  SSC_CGL_FULL_QUESTIONS,
  filterSscCglShifts,
  formatSscCglDateLabel,
  parseSscCglShifts,
  sscCglPatternRows,
  sscCglShiftDates,
  sscCglShiftDetailHref,
  sscCglShiftLaunchHref,
  sscCglSyllabusGroups,
  type SscCglSectionSummary,
} from '@/lib/ssc-cgl-hub';
import { SSC_CGL_CHAPTERS } from '@/lib/ssc-cgl-chapters';
import type { CatalogTest } from '@/server/catalog';

function makeTest(overrides: Partial<CatalogTest> & { slug: string }): CatalogTest {
  return {
    examSlug: 'ssc-cgl',
    setSlug: overrides.slug.replace(/^ssc-cgl-/, ''),
    kind: 'pyq_shift',
    titleEn: 'SSC CGL Tier 1',
    titleHi: 'एसएससी सीजीएल टियर 1',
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
    slug: 'ssc-cgl-2025-09-13-shift-2-hi',
    setSlug: '2025-09-13-shift-2-hi',
    totalQuestions: 96,
    totalMarks: '192.00',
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
  }),
  makeTest({
    slug: 'ssc-cgl-2025-09-12-shift-1-hi',
    setSlug: '2025-09-12-shift-1-hi',
  }),
  makeTest({
    slug: 'ssc-cgl-2025-10-14-shift-2-en',
    setSlug: '2025-10-14-shift-2-en',
    totalQuestions: 94,
    totalMarks: '188.00',
  }),
];

describe('formatSscCglDateLabel', () => {
  it('formats English and Hindi date labels', () => {
    expect(formatSscCglDateLabel('2025-09-12', 'en')).toBe('12 September 2025');
    expect(formatSscCglDateLabel('2025-09-12', 'hi')).toBe('12 सितंबर 2025');
    expect(formatSscCglDateLabel('2025-10-14', 'en')).toBe('14 October 2025');
  });

  it('returns the raw value for malformed or impossible dates', () => {
    expect(formatSscCglDateLabel('2025-02-30', 'en')).toBe('2025-02-30');
    expect(formatSscCglDateLabel('not-a-date', 'en')).toBe('not-a-date');
    expect(formatSscCglDateLabel('2025-13-01', 'hi')).toBe('2025-13-01');
  });
});

describe('parseSscCglShifts', () => {
  it('groups EN/HI rows into bilingual shift pairs, newest date first', () => {
    const shifts = parseSscCglShifts(tests);
    expect(shifts).toHaveLength(3);
    expect(shifts.map((shift) => shift.baseSlug)).toEqual([
      '2025-10-14-shift-2',
      '2025-09-13-shift-2',
      '2025-09-12-shift-1',
    ]);
    expect(shifts[1]?.enTest?.slug).toBe('ssc-cgl-2025-09-13-shift-2-en');
    expect(shifts[1]?.hiTest?.slug).toBe('ssc-cgl-2025-09-13-shift-2-hi');
    expect(shifts[2]?.enTest?.slug).toBe('ssc-cgl-2025-09-12-shift-1-en');
    expect(shifts[2]?.hiTest?.slug).toBe('ssc-cgl-2025-09-12-shift-1-hi');
  });

  it('flags short source shifts against the 100-question Tier 1 size', () => {
    const shifts = parseSscCglShifts(tests);
    expect(SSC_CGL_FULL_QUESTIONS).toBe(100);
    const short = shifts.find((shift) => shift.baseSlug === '2025-09-13-shift-2');
    expect(short?.isComplete).toBe(false);
    expect(short?.totalQuestions).toBe(96);
    expect(short?.durationMin).toBe(60);
    expect(short?.totalMarks).toBe(192);
    expect(short?.titleEn).toBe('13 September 2025 — Shift 2');
    expect(short?.titleHi).toBe('13 सितंबर 2025 — शिफ्ट 2');
    const full = shifts.find((shift) => shift.baseSlug === '2025-09-12-shift-1');
    expect(full?.isComplete).toBe(true);
  });

  it('keeps single-language shifts and ignores non-shift rows', () => {
    const single = parseSscCglShifts([
      makeTest({ slug: 'ssc-cgl-2025-10-14-shift-2-en', setSlug: '2025-10-14-shift-2-en' }),
      makeTest({ slug: 'some-other-test', setSlug: 'some-other-test', kind: 'full' }),
    ]);
    expect(single).toHaveLength(1);
    expect(single[0]?.enTest?.slug).toBe('ssc-cgl-2025-10-14-shift-2-en');
    expect(single[0]?.hiTest).toBeNull();
  });

  it('orders shifts on the same date by shift number ascending', () => {
    const shifts = parseSscCglShifts([
      makeTest({ slug: 'ssc-cgl-2025-09-12-shift-3-en', setSlug: '2025-09-12-shift-3-en' }),
      makeTest({ slug: 'ssc-cgl-2025-09-12-shift-1-en', setSlug: '2025-09-12-shift-1-en' }),
      makeTest({ slug: 'ssc-cgl-2025-09-12-shift-2-en', setSlug: '2025-09-12-shift-2-en' }),
    ]);
    expect(shifts.map((shift) => shift.shiftNumber)).toEqual([1, 2, 3]);
  });
});

describe('filterSscCglShifts and dates', () => {
  const shifts = parseSscCglShifts(tests);

  it('filters by completeness', () => {
    expect(filterSscCglShifts(shifts, { completeness: 'full' }).map((s) => s.baseSlug)).toEqual([
      '2025-09-12-shift-1',
    ]);
    expect(filterSscCglShifts(shifts, { completeness: 'short' }).map((s) => s.baseSlug)).toEqual([
      '2025-10-14-shift-2',
      '2025-09-13-shift-2',
    ]);
    expect(filterSscCglShifts(shifts, { completeness: 'all' })).toHaveLength(3);
  });

  it('filters by date and lists unique dates newest first', () => {
    expect(sscCglShiftDates(shifts)).toEqual(['2025-10-14', '2025-09-13', '2025-09-12']);
    expect(
      filterSscCglShifts(shifts, { dateIso: '2025-09-13' }).map((s) => s.baseSlug),
    ).toEqual(['2025-09-13-shift-2']);
    expect(filterSscCglShifts(shifts, { dateIso: '2025-09-12', completeness: 'short' })).toEqual(
      [],
    );
  });
});

describe('shift detail and launch hrefs', () => {
  const shifts = parseSscCglShifts(tests);
  const pair = shifts.find((shift) => shift.baseSlug === '2025-09-13-shift-2');
  const enOnly = shifts.find((shift) => shift.baseSlug === '2025-10-14-shift-2');

  it('builds language-specific detail and direct-launch links', () => {
    expect(pair && sscCglShiftDetailHref(pair, 'en')).toBe(
      '/ssc-cgl/pyq/2025-09-13-shift-2-en/',
    );
    expect(pair && sscCglShiftDetailHref(pair, 'hi')).toBe(
      '/ssc-cgl/pyq/2025-09-13-shift-2-hi/',
    );
    expect(pair && sscCglShiftLaunchHref(pair, 'en')).toBe(
      '/ssc-cgl/pyq/2025-09-13-shift-2-en/?lang=en&start=1',
    );
    expect(pair && sscCglShiftLaunchHref(pair, 'hi')).toBe(
      '/ssc-cgl/pyq/2025-09-13-shift-2-hi/?lang=hi&start=1',
    );
  });

  it('falls back to the available language when one side is missing', () => {
    expect(enOnly && sscCglShiftDetailHref(enOnly, 'hi')).toBe(
      '/ssc-cgl/pyq/2025-10-14-shift-2-en/',
    );
    expect(enOnly && sscCglShiftLaunchHref(enOnly, 'hi')).toBe(
      '/ssc-cgl/pyq/2025-10-14-shift-2-en/?lang=en&start=1',
    );
  });
});

describe('syllabus groups and pattern rows', () => {
  it('groups all 63 reviewed chapters into the four Tier 1 sections', () => {
    const groups = sscCglSyllabusGroups();
    expect(groups).toHaveLength(4);
    expect(groups.map((group) => group.key)).toEqual(['reasoning', 'gk', 'maths', 'english']);
    expect(groups.map((group) => group.chapters.length)).toEqual([22, 12, 16, 13]);
    const total = groups.reduce((sum, group) => sum + group.chapters.length, 0);
    expect(total).toBe(SSC_CGL_CHAPTERS.length);
    expect(groups.flatMap((group) => group.chapters)).toHaveLength(63);
  });

  it('builds sorted pattern rows with a total row from live sections', () => {
    const sections: SscCglSectionSummary[] = [
      { code: 'C', nameEn: 'Quantitative Aptitude', nameHi: 'मात्रात्मक योग्यता', questionCount: 25, maxMarks: 50 },
      { code: 'A', nameEn: 'General Intelligence & Reasoning', nameHi: 'सामान्य बुद्धिमत्ता एवं तर्कशक्ति', questionCount: 25, maxMarks: 50 },
      { code: 'D', nameEn: 'English Comprehension', nameHi: 'अंग्रेज़ी समझ', questionCount: 25, maxMarks: 50 },
      { code: 'B', nameEn: 'General Awareness', nameHi: 'सामान्य जागरूकता', questionCount: 25, maxMarks: 50 },
    ];
    const en = sscCglPatternRows(sections, 'en', 'Total');
    expect(en).toHaveLength(5);
    expect(en[0]).toEqual(['General Intelligence & Reasoning', '25', '50']);
    expect(en[3]).toEqual(['English Comprehension', '25', '50']);
    expect(en[4]).toEqual(['Total', '100', '200']);
    const hi = sscCglPatternRows(sections, 'hi', 'कुल');
    expect(hi[0]).toEqual(['सामान्य बुद्धिमत्ता एवं तर्कशक्ति', '25', '50']);
    expect(hi[4]).toEqual(['कुल', '100', '200']);
  });

  it('returns no pattern rows when sections are missing', () => {
    expect(sscCglPatternRows([], 'en', 'Total')).toEqual([]);
  });
});
