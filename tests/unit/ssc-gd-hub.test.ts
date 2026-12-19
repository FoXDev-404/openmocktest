import { describe, expect, it } from 'vitest';
import {
  ROUTES,
  parseSscGdPaperSlug,
  pyqPaperPath,
  sscGdPyqAttemptPath,
  sscGdPyqDetailPath,
  testPath,
} from '@/config/routes';
import {
  computeSscGdSectionBreakdown,
  filterSscGdShifts,
  formatSscGdDateLabel,
  parseSscGdShifts,
  pickRelatedSscGdShifts,
  resolveSscGdAttemptTarget,
  resolveSscGdPaperSlug,
  sscGdPaperMeta,
  sscGdPatternRows,
  sscGdShiftDates,
  sscGdShiftDetailHref,
  sscGdShiftLaunchHref,
  sscGdShiftNumbers,
  sscGdSyllabusGroups,
  sscGdYears,
} from '@/lib/ssc-gd-hub';
import type { CatalogTest } from '@/server/catalog';
import type { PaperPayload } from '@/types/domain';

function makeTest(
  slug: string,
  totalQuestions: number,
  durationSec: number,
  totalMarks: string,
): CatalogTest {
  return {
    examSlug: 'ssc-gd',
    slug,
    setSlug: slug.replace(/^ssc-gd-/, ''),
    kind: 'pyq_shift',
    titleEn: `SSC GD Constable 2026 (${slug})`,
    titleHi: `SSC GD कांस्टेबल 2026 (${slug})`,
    totalQuestions,
    durationSec,
    totalMarks,
    marksCorrect: '2.00',
    marksWrong: '0.2500000000',
    isFree: true,
  };
}

const sampleTests: CatalogTest[] = [
  // Asymmetric EN 60Q / HI 80Q
  makeTest('ssc-gd-2026-04-27-shift-2-en', 60, 2700, '120.00'),
  makeTest('ssc-gd-2026-04-27-shift-2-hi', 80, 3600, '160.00'),
  // Asymmetric EN 80Q / HI 60Q
  makeTest('ssc-gd-2026-04-29-shift-2-en', 80, 3600, '160.00'),
  makeTest('ssc-gd-2026-04-29-shift-2-hi', 60, 2700, '120.00'),
  // Both 80Q
  makeTest('ssc-gd-2026-05-10-shift-1-en', 80, 3600, '160.00'),
  makeTest('ssc-gd-2026-05-10-shift-1-hi', 80, 3600, '160.00'),
  // Ignored non-GD / non-shift rows
  { ...makeTest('ssc-gd-full-practice-set-1', 80, 3600, '160.00'), kind: 'full' },
];

describe('SSC GD route helpers', () => {
  it('parses canonical and prefixed SSC GD shift slugs without affecting legacy mocks', () => {
    expect(parseSscGdPaperSlug('2026-04-27-shift-2')).toEqual({
      baseSlug: '2026-04-27-shift-2',
      lang: null,
    });
    expect(parseSscGdPaperSlug('ssc-gd-2026-04-27-shift-2-hi')).toEqual({
      baseSlug: '2026-04-27-shift-2',
      lang: 'hi',
    });
    expect(parseSscGdPaperSlug('ssc-gd-full-practice-set-1')).toBeNull();
    expect(parseSscGdPaperSlug('ssc-gd-2026-feb-14-shift-1')).toBeNull();

    expect(sscGdPyqDetailPath('ssc-gd-2026-04-27-shift-2-en')).toBe('/ssc-gd/pyq/2026-04-27-shift-2/');
    expect(sscGdPyqAttemptPath('2026-04-27-shift-2', 'hi', true)).toBe(
      '/ssc-gd/pyq/2026-04-27-shift-2/attempt/?lang=hi&start=1',
    );
    expect(pyqPaperPath('ssc-gd', 'ssc-gd-2026-04-27-shift-2-en')).toBe(
      '/ssc-gd/pyq/2026-04-27-shift-2/',
    );
    expect(pyqPaperPath('ssc-gd', '2026-feb-14-shift-1')).toBe('/ssc-gd/pyq/2026-feb-14-shift-1/');
    expect(
      testPath({
        examSlug: 'ssc-gd',
        slug: 'ssc-gd-2026-04-27-shift-2-hi',
        kind: 'pyq_shift',
      }),
    ).toBe('/ssc-gd/pyq/2026-04-27-shift-2/attempt/?lang=hi');
    expect(ROUTES.sscGd).toBe('/ssc-gd/');
  });
});

describe('parseSscGdShifts & asymmetric paper meta', () => {
  it('groups pairs newest-first while preserving independent EN and HI counts, durations, and marks', () => {
    const shifts = parseSscGdShifts(sampleTests);
    expect(shifts).toHaveLength(3);
    expect(shifts.map((s) => s.baseSlug)).toEqual([
      '2026-05-10-shift-1',
      '2026-04-29-shift-2',
      '2026-04-27-shift-2',
    ]);

    const en60hi80 = shifts[2]!;
    expect(en60hi80.enHasPartD).toBe(false);
    expect(en60hi80.hiHasPartD).toBe(true);
    expect(en60hi80.isBoth80).toBe(false);
    expect(sscGdPaperMeta(en60hi80, 'en')).toMatchObject({
      totalQuestions: 60,
      durationMin: 45,
      totalMarks: 120,
      hasPartD: false,
      partDLabelEn: '3 Sections (60 Q)',
    });
    expect(sscGdPaperMeta(en60hi80, 'hi')).toMatchObject({
      totalQuestions: 80,
      durationMin: 60,
      totalMarks: 160,
      hasPartD: true,
      partDLabelEn: 'Part D: Hindi (20 Q)',
      partDLabelHi: 'भाग D: हिंदी (20 प्रश्न)',
    });

    const en80hi60 = shifts[1]!;
    expect(sscGdPaperMeta(en80hi60, 'en').partDLabelEn).toBe('Part D: English (20 Q)');
    expect(sscGdPaperMeta(en80hi60, 'hi').totalQuestions).toBe(60);

    const both80 = shifts[0]!;
    expect(both80.isBoth80).toBe(true);
  });

  it('filters by Part D availability, date, year, shift, and search query', () => {
    const shifts = parseSscGdShifts(sampleTests);
    expect(filterSscGdShifts(shifts, { completeness: 'en80' }).map((s) => s.baseSlug)).toEqual([
      '2026-05-10-shift-1',
      '2026-04-29-shift-2',
    ]);
    expect(filterSscGdShifts(shifts, { completeness: 'hi80' }).map((s) => s.baseSlug)).toEqual([
      '2026-05-10-shift-1',
      '2026-04-27-shift-2',
    ]);
    expect(filterSscGdShifts(shifts, { completeness: 'both80' }).map((s) => s.baseSlug)).toEqual([
      '2026-05-10-shift-1',
    ]);
    expect(filterSscGdShifts(shifts, { shiftNumber: 2 })).toHaveLength(2);
    expect(filterSscGdShifts(shifts, { dateIso: '2026-04-27' })).toHaveLength(1);
    expect(filterSscGdShifts(shifts, { query: '27 april' })).toHaveLength(1);
    expect(sscGdYears(shifts)).toEqual(['2026']);
    expect(sscGdShiftNumbers(shifts)).toEqual([1, 2]);
    expect(sscGdShiftDates(shifts)).toEqual(['2026-05-10', '2026-04-29', '2026-04-27']);
    expect(formatSscGdDateLabel('2026-04-27', 'en')).toBe('27 April 2026');
    expect(formatSscGdDateLabel('2026-04-27', 'hi')).toBe('27 अप्रैल 2026');
    expect(formatSscGdDateLabel('2026-02-30', 'en')).toBe('2026-02-30');
  });

  it('resolves detail, launch, related shifts, and attempt targets using per-language stats', () => {
    const shifts = parseSscGdShifts(sampleTests);
    const resolved = resolveSscGdPaperSlug(shifts, 'ssc-gd-2026-04-27-shift-2-hi');
    expect(resolved?.item.baseSlug).toBe('2026-04-27-shift-2');
    expect(resolved?.requestedLang).toBe('hi');

    expect(sscGdShiftDetailHref(resolved!.item)).toBe('/ssc-gd/pyq/2026-04-27-shift-2/');
    expect(sscGdShiftLaunchHref(resolved!.item, 'en')).toBe(
      '/ssc-gd/pyq/2026-04-27-shift-2/attempt/?lang=en&start=1',
    );
    expect(pickRelatedSscGdShifts(shifts, '2026-04-27-shift-2')).toHaveLength(2);

    const targetEn = resolveSscGdAttemptTarget(shifts, '2026-04-27-shift-2', 'en');
    expect(targetEn).toMatchObject({
      initialLang: 'en',
      testSlug: 'ssc-gd-2026-04-27-shift-2-en',
      alternateTestSlug: 'ssc-gd-2026-04-27-shift-2-hi',
      totalQuestions: 60,
      durationMin: 45,
      marksCorrect: 2,
      marksWrong: 0.25,
    });
    const targetHi = resolveSscGdAttemptTarget(shifts, '2026-04-27-shift-2', 'hi');
    expect(targetHi).toMatchObject({
      initialLang: 'hi',
      testSlug: 'ssc-gd-2026-04-27-shift-2-hi',
      alternateTestSlug: 'ssc-gd-2026-04-27-shift-2-en',
      totalQuestions: 80,
      durationMin: 60,
    });
  });

  it('groups all 68 canonical chapters into 5 subject groups and builds pattern rows', () => {
    const groups = sscGdSyllabusGroups();
    expect(groups.map((g) => g.key)).toEqual(['reasoning', 'gk', 'maths', 'english', 'hindi']);
    expect(groups.map((g) => g.chapters.length)).toEqual([15, 17, 13, 12, 11]);
    expect(groups.reduce((sum, g) => sum + g.chapters.length, 0)).toBe(68);

    const rows = sscGdPatternRows(
      [
        { code: 'A', nameEn: 'Reasoning', nameHi: 'तर्कशक्ति', questionCount: 20, maxMarks: 40 },
        { code: 'B', nameEn: 'GK', nameHi: 'सामान्य ज्ञान', questionCount: 20, maxMarks: 40 },
        { code: 'C', nameEn: 'Maths', nameHi: 'गणित', questionCount: 20, maxMarks: 40 },
        { code: 'D', nameEn: 'English / Hindi', nameHi: 'अंग्रेज़ी / हिंदी', questionCount: 20, maxMarks: 40 },
      ],
      'en',
      'Total',
    );
    expect(rows.at(-1)).toEqual(['Total', '80', '160']);
    expect(sscGdPatternRows([], 'en', 'Total')).toEqual([]);
  });

  it('computes section breakdowns strictly from loaded paper questions', () => {
    const payload: PaperPayload = {
      test: {
        slug: 'ssc-gd-2026-04-27-shift-2-en',
        setSlug: '2026-04-27-shift-2-en',
        examSlug: 'ssc-gd',
        language: 'en',
        examNameEn: 'SSC GD Constable',
        examNameHi: 'SSC GD कांस्टेबल',
        titleEn: 'Shift 2',
        titleHi: 'शिफ्ट 2',
        kind: 'pyq_shift',
        durationSec: 2700,
        totalQuestions: 3,
        totalMarks: 6,
        marksCorrect: 2,
        marksWrong: 0.25,
        cutoff: null,
        youtubeUrl: null,
        sourceLabel: null,
        startsAt: null,
      },
      sections: [
        { code: 'A', subjectKey: 'reasoning', nameEn: 'Reasoning', nameHi: 'तर्कशक्ति', topicsEn: '', topicsHi: '', questionCount: 20, sortOrder: 0 },
        { code: 'B', subjectKey: 'gk', nameEn: 'GK', nameHi: 'सामान्य ज्ञान', topicsEn: '', topicsHi: '', questionCount: 20, sortOrder: 1 },
        { code: 'C', subjectKey: 'maths', nameEn: 'Maths', nameHi: 'गणित', topicsEn: '', topicsHi: '', questionCount: 20, sortOrder: 2 },
        { code: 'D', subjectKey: 'english', nameEn: 'English / Hindi', nameHi: 'अंग्रेज़ी / हिंदी', topicsEn: '', topicsHi: '', questionCount: 20, sortOrder: 3 },
      ],
      questions: [
        { id: '1', externalId: 'q1', sectionCode: 'A', textEn: 'Q1', textHi: null, optionsEn: ['a', 'b', 'c', 'd'], optionsHi: null, passageEn: null, passageHi: null, imageUrl: null, partDVariant: null, topic: { nameEn: 'Analogy', nameHi: 'सादृश्यता' } },
        { id: '2', externalId: 'q2', sectionCode: 'B', textEn: 'Q2', textHi: null, optionsEn: ['a', 'b', 'c', 'd'], optionsHi: null, passageEn: null, passageHi: null, imageUrl: null, partDVariant: null },
        { id: '3', externalId: 'q3', sectionCode: 'C', textEn: 'Q3', textHi: null, optionsEn: ['a', 'b', 'c', 'd'], optionsHi: null, passageEn: null, passageHi: null, imageUrl: null, partDVariant: null },
      ],
    };
    const breakdown = computeSscGdSectionBreakdown(payload, 'en');
    expect(breakdown.map((b) => b.code)).toEqual(['A', 'B', 'C']);
    expect(breakdown[0]?.maxMarks).toBe(2);
    expect(breakdown[0]?.topics).toEqual(['Analogy']);
  });
});
