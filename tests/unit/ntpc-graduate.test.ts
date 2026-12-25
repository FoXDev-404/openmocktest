import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { GraduateHubClient } from '@/components/graduate/GraduateHubClient';
import {
  ROUTES,
  examHubPath,
  examMockTestsPath,
  examPyqsPath,
  ntpcTrackPyqDetailPath,
  testPath,
} from '@/config/routes';
import {
  computePublicSectionBreakdown,
  filterGraduateShifts,
  getNtpcHubCopy,
  groupShiftsByDate,
  parseGraduateMocks,
  parseGraduateShifts,
  parseTrackShifts,
  pickRelatedShifts,
  resolveDirectLaunchHref,
  resolveGraduateMockSlug,
  resolveGraduatePyqSlug,
  resolvePyqEmptyState,
} from '@/lib/ntpc-graduate';
import { formatCanonicalPyqBaseSlug, parseNtpcShiftSlug } from '@/lib/ntpc-slugs';
import type { CatalogTest } from '@/server/catalog';
import type { PaperPayload } from '@/types/domain';

function sampleShift(slug: string, titleEn: string): CatalogTest {
  return {
    slug,
    setSlug: slug.replace(/^rrb-ntpc-/, ''),
    examSlug: 'rrb-ntpc',
    kind: 'pyq_shift',
    titleEn,
    titleHi: titleEn,
    durationSec: 5400,
    totalQuestions: 100,
    totalMarks: '100',
    marksCorrect: '1.00',
    marksWrong: '0.33',
    isFree: true,
  };
}

describe('ntpc track pure helpers', () => {
  const catalog: CatalogTest[] = [
    sampleShift('rrb-ntpc-graduate-2026-03-16-shift-1-en', 'RRB NTPC Graduate 2026-03-16 Shift 1'),
    sampleShift('rrb-ntpc-graduate-2026-03-16-shift-1-hi', 'RRB NTPC Graduate 2026-03-16 Shift 1 Hindi'),
    sampleShift('rrb-ntpc-graduate-2026-03-27-shift-2-en', 'RRB NTPC Graduate 2026-03-27 Shift 2'),
    sampleShift('rrb-ntpc-undergraduate-2025-08-07-shift-1-en', 'RRB NTPC Undergraduate Shift 1'),
    sampleShift('rrb-ntpc-undergraduate-2025-08-07-shift-1-hi', 'RRB NTPC Undergraduate Shift 1 Hindi'),
    {
      slug: 'rrb-ntpc-graduate-cbt-1-full-test-01-en',
      setSlug: 'graduate-cbt-1-full-test-01-en',
      examSlug: 'rrb-ntpc',
      kind: 'full',
      titleEn: 'CBT 1 — Full Test 01 (English)',
      titleHi: 'CBT 1 — फुल टेस्ट 01 (अंग्रेज़ी)',
      durationSec: 5400,
      totalQuestions: 100,
      totalMarks: '100',
      marksCorrect: '1.00',
      marksWrong: '0.33',
      isFree: true,
    },
    {
      slug: 'rrb-ntpc-graduate-cbt-1-full-test-01-hi',
      setSlug: 'graduate-cbt-1-full-test-01-hi',
      examSlug: 'rrb-ntpc',
      kind: 'full',
      titleEn: 'CBT 1 — Full Test 01 (Hindi)',
      titleHi: 'CBT 1 — फुल टेस्ट 01 (हिंदी)',
      durationSec: 5400,
      totalQuestions: 100,
      totalMarks: '100',
      marksCorrect: '1.00',
      marksWrong: '0.33',
      isFree: true,
    },
  ];

  it('formats canonical cbt-1-<day>-<month>-<year>-shift-<n> slugs for Graduate and Undergraduate', () => {
    expect(formatCanonicalPyqBaseSlug('cbt1', '2026-03-27', 2)).toBe('cbt-1-27-march-2026-shift-2');
    expect(formatCanonicalPyqBaseSlug('cbt1', '2025-08-07', 1)).toBe('cbt-1-7-august-2025-shift-1');

    expect(parseNtpcShiftSlug('cbt-1-27-march-2026-shift-2')).toMatchObject({
      dateIso: '2026-03-27',
      shiftNumber: 2,
      stage: 'cbt1',
      canonicalBaseSlug: 'cbt-1-27-march-2026-shift-2',
    });
    expect(parseNtpcShiftSlug('cbt-1-07-august-2025-shift-1')).toMatchObject({
      dateIso: '2025-08-07',
      shiftNumber: 1,
      canonicalBaseSlug: 'cbt-1-7-august-2025-shift-1',
    });
    expect(parseNtpcShiftSlug('rrb-ntpc-undergraduate-2025-08-07-shift-1-hi')).toMatchObject({
      track: 'undergraduate',
      dateIso: '2025-08-07',
      shiftNumber: 1,
      lang: 'hi',
      canonicalBaseSlug: 'cbt-1-7-august-2025-shift-1',
    });
  });

  it('groups Graduate and Undergraduate shift papers cleanly without mixing tracks', () => {
    const gradShifts = parseGraduateShifts(catalog);
    expect(gradShifts).toHaveLength(2);
    expect(gradShifts[0]?.baseSlug).toBe('cbt-1-27-march-2026-shift-2');
    expect(gradShifts[1]?.baseSlug).toBe('cbt-1-16-march-2026-shift-1');

    const ugShifts = parseTrackShifts(catalog, 'undergraduate');
    expect(ugShifts).toHaveLength(1);
    expect(ugShifts[0]?.baseSlug).toBe('cbt-1-7-august-2025-shift-1');
    expect(ugShifts[0]?.enTest?.slug).toBe('rrb-ntpc-undergraduate-2025-08-07-shift-1-en');
    expect(ugShifts[0]?.hiTest?.slug).toBe('rrb-ntpc-undergraduate-2025-08-07-shift-1-hi');
  });

  it('resolves canonical, ISO, and language-suffixed PYQ and mock slugs', () => {
    const shifts = parseGraduateShifts(catalog);
    const r1 = resolveGraduatePyqSlug(shifts, 'cbt-1-16-march-2026-shift-1');
    const r2 = resolveGraduatePyqSlug(shifts, 'rrb-ntpc-graduate-2026-03-16-shift-1-hi');
    const r3 = resolveGraduatePyqSlug(shifts, '2026-03-27-shift-2');
    expect(r1?.item.baseSlug).toBe('cbt-1-16-march-2026-shift-1');
    expect(r1?.requestedLang).toBeNull();
    expect(r2?.item.baseSlug).toBe('cbt-1-16-march-2026-shift-1');
    expect(r2?.requestedLang).toBe('hi');
    expect(r3?.item.baseSlug).toBe('cbt-1-27-march-2026-shift-2');

    const mocks = parseGraduateMocks(catalog);
    expect(mocks).toHaveLength(1);
    const m1 = resolveGraduateMockSlug(mocks, 'cbt-1-full-test-01');
    expect(m1?.item.baseSlug).toBe('cbt-1-full-test-01');
    expect(m1?.item.enTest?.slug).toBe('rrb-ntpc-graduate-cbt-1-full-test-01-en');
    expect(m1?.item.hiTest?.slug).toBe('rrb-ntpc-graduate-cbt-1-full-test-01-hi');
  });

  it('builds direct /attempt/?lang=...&start=1 hrefs and eliminates legacy routes from helpers', () => {
    const gradShifts = parseGraduateShifts(catalog);
    const mar16 = gradShifts[1];
    expect(mar16).toBeDefined();
    if (!mar16) return;
    expect(resolveDirectLaunchHref(mar16, 'en')).toBe(
      '/rrb-ntpc-graduate/pyq/cbt-1-16-march-2026-shift-1/attempt/?lang=en&start=1',
    );
    expect(resolveDirectLaunchHref(mar16, 'hi')).toBe(
      '/rrb-ntpc-graduate/pyq/cbt-1-16-march-2026-shift-1/attempt/?lang=hi&start=1',
    );

    const ugShifts = parseTrackShifts(catalog, 'undergraduate');
    const aug7 = ugShifts[0];
    expect(aug7).toBeDefined();
    if (!aug7) return;
    expect(resolveDirectLaunchHref(aug7, 'hi')).toBe(
      '/rrb-ntpc-undergraduate/pyq/cbt-1-7-august-2025-shift-1/attempt/?lang=hi&start=1',
    );

    const bilingualMock: CatalogTest = {
      slug: 'rrb-ntpc-graduate-cbt-1-full-test-02',
      setSlug: 'graduate-cbt-1-full-test-02',
      examSlug: 'rrb-ntpc',
      kind: 'full',
      titleEn: 'CBT 1 Full Test 02',
      titleHi: 'CBT 1 फुल टेस्ट 02',
      durationSec: 5400,
      totalQuestions: 100,
      totalMarks: '100',
      marksCorrect: '1.00',
      marksWrong: '0.33',
      isFree: true,
    };
    const mocks = parseGraduateMocks([bilingualMock]);
    expect(mocks[0]).toBeDefined();
    if (!mocks[0]) return;
    expect(resolveDirectLaunchHref(mocks[0], 'hi')).toBe(
      '/rrb-ntpc-graduate/mock-test/cbt-1-full-test-02/attempt/?lang=hi&start=1',
    );

    expect(examHubPath('rrb-ntpc')).toBe(ROUTES.rrbNtpcGraduate);
    expect(examHubPath('rrb-ntpc', 'rrb-ntpc-undergraduate-2025-08-07-shift-1-en')).toBe(
      ROUTES.rrbNtpcUndergraduate,
    );
    expect(examPyqsPath('ssc-gd')).toBe('/ssc-gd/pyq/');
    expect(examMockTestsPath('rrb-ntpc-undergraduate')).toBe('/rrb-ntpc-undergraduate/mock-test/');
    expect(ntpcTrackPyqDetailPath('graduate', 'cbt-1-27-march-2026-shift-2')).toBe(
      '/rrb-ntpc-graduate/pyq/cbt-1-27-march-2026-shift-2/',
    );
    expect(testPath(ugShifts[0]?.hiTest as CatalogTest)).toBe(
      '/rrb-ntpc-undergraduate/pyq/cbt-1-7-august-2025-shift-1/attempt/?lang=hi',
    );
  });

  it('filters shifts cleanly and exposes CEN 06/2024 copy for Undergraduate', () => {
    const shifts = parseGraduateShifts(catalog);
    expect(filterGraduateShifts(shifts, { query: '16 मार्च शिफ्ट 1' })).toHaveLength(1);
    expect(filterGraduateShifts(shifts, { year: '2026', shiftNumber: 2 })).toHaveLength(1);
    expect(filterGraduateShifts(shifts, { stage: 'cbt2' })).toHaveLength(0);
    expect(groupShiftsByDate(shifts)).toHaveLength(2);
    expect(pickRelatedShifts(shifts, 'cbt-1-27-march-2026-shift-2', 4)).toHaveLength(1);

    const ugCopy = getNtpcHubCopy('undergraduate', 'en');
    expect(ugCopy.authority).toContain('CEN 06/2024');
    expect(ugCopy.heroTitle).toBe('RRB NTPC Undergraduate');
    expect(ugCopy.aboutDesc).toContain('CEN 06/2024');
  });

  it('defines bilingual PYQ listing copy for both tracks', () => {
    const keys = [
      'pyqListHeading',
      'pyqListSub',
      'pyqRowLabel',
      'filterExam',
      'filterYear',
      'filterStatus',
      'colExamYear',
      'colDate',
      'colQuestions',
      'colAction',
      'showingRange',
      'goToPage',
      'paginationLabel',
      'prevPage',
      'nextPage',
      'noMatchingPyq',
      'resetFilters',
      'allShifts',
      'shiftPrefix',
      'statusAll',
      'statusNotStarted',
      'statusInProgress',
      'statusCompleted',
      'searchPlaceholder',
      'attemptedBadge',
      'inProgressBadge',
      'viewResult',
    ] as const;

    for (const track of ['graduate', 'undergraduate'] as const) {
      const enListing = getNtpcHubCopy(track, 'en').listing;
      const hiListing = getNtpcHubCopy(track, 'hi').listing;
      for (const key of keys) {
        expect(enListing[key].trim().length, `${track}.${key} en`).toBeGreaterThan(0);
        expect(hiListing[key].trim().length, `${track}.${key} hi`).toBeGreaterThan(0);
      }
      expect(enListing.pyqRowLabel).toContain('{year}');
      expect(hiListing.pyqRowLabel).toContain('{year}');
      expect(enListing.showingRange).toContain('{start}');
      expect(enListing.showingRange).toContain('{end}');
      expect(enListing.showingRange).toContain('{total}');
      expect(enListing.goToPage).toContain('{page}');
      expect(hiListing.goToPage).toContain('{page}');
      expect(hiListing.pyqListHeading).not.toBe(enListing.pyqListHeading);
      expect(hiListing.pyqListSub).not.toBe(enListing.pyqListSub);
    }

    expect(getNtpcHubCopy('graduate', 'en').listing.pyqRowLabel).toBe(
      'RRB NTPC Graduate – PYQ ({year})',
    );
    expect(getNtpcHubCopy('undergraduate', 'en').listing.pyqRowLabel).toBe(
      'RRB NTPC Undergraduate – PYQ ({year})',
    );
    expect(getNtpcHubCopy('graduate', 'en').listing.showingRange).toBe(
      'Showing {start}–{end} of {total} PYQs',
    );
    expect(getNtpcHubCopy('graduate', 'en').listing.pyqListHeading).toBe(
      'Previous Year Questions (PYQs)',
    );
    expect(getNtpcHubCopy('graduate', 'en').listing.pyqListSub).toBe(
      'Practise real RRB NTPC questions from past years and get exam-ready.',
    );
  });

  it('derives public section breakdown counts strictly from PublicQuestion payloads', () => {
    const paper: PaperPayload = {
      test: {
        slug: 'rrb-ntpc-graduate-2026-03-16-shift-1-en',
        setSlug: 'graduate-2026-03-16-shift-1-en',
        examSlug: 'rrb-ntpc',
        language: 'en',
        examNameEn: 'RRB NTPC',
        examNameHi: 'आरआरबी एनटीपीसी',
        titleEn: 'Shift 1',
        titleHi: 'शिफ्ट 1',
        kind: 'pyq_shift',
        durationSec: 5400,
        totalQuestions: 2,
        totalMarks: 2,
        marksCorrect: 1,
        marksWrong: 0.3333333333,
        cutoff: null,
        youtubeUrl: null,
        sourceLabel: null,
        startsAt: null,
      },
      sections: [
        {
          code: 'GA',
          subjectKey: 'gk',
          nameEn: 'General Awareness',
          nameHi: 'सामान्य जागरूकता',
          topicsEn: '',
          topicsHi: '',
          questionCount: 1,
          sortOrder: 1,
        },
        {
          code: 'MATH',
          subjectKey: 'maths',
          nameEn: 'Mathematics',
          nameHi: 'गणित',
          topicsEn: '',
          topicsHi: '',
          questionCount: 1,
          sortOrder: 2,
        },
      ],
      questions: [
        {
          id: 'q1',
          externalId: 'ext-1',
          sectionCode: 'GA',
          textEn: 'Who?',
          textHi: null,
          optionsEn: ['A', 'B', 'C', 'D'],
          optionsHi: null,
          passageEn: null,
          passageHi: null,
          imageUrl: null,
          partDVariant: null,
          topic: { nameEn: 'Indian Freedom Movement', nameHi: 'भारतीय स्वतंत्रता संग्राम' },
        },
        {
          id: 'q2',
          externalId: 'ext-2',
          sectionCode: 'MATH',
          textEn: '2+2?',
          textHi: null,
          optionsEn: ['2', '3', '4', '5'],
          optionsHi: null,
          passageEn: null,
          passageHi: null,
          imageUrl: null,
          partDVariant: null,
          topic: { nameEn: 'Percentage, Profit & Loss', nameHi: 'प्रतिशत' },
        },
      ],
    };

    const summary = computePublicSectionBreakdown(paper, 'en');
    expect(summary).toHaveLength(2);
    expect(summary[0]).toMatchObject({
      code: 'GA',
      questionCount: 1,
      sharePercent: 50,
    });
    expect(summary[1]?.chapters[0]?.name).toBe('Percentage, Profit & Loss');
  });

  it('resolves stage-aware and year-filtered PYQ empty states across tracks and languages', () => {
    for (const track of ['graduate', 'undergraduate'] as const) {
      for (const lang of ['en', 'hi'] as const) {
        const copy = getNtpcHubCopy(track, lang);

        // Empty CBT 1 with CBT 2 available -> CBT 1 empty copy + switch to CBT 2
        expect(
          resolvePyqEmptyState({
            stage: 'cbt1',
            year: 'all',
            cbt1Count: 0,
            cbt2Count: 3,
            copy,
          }),
        ).toEqual({
          message: copy.cbt1PyqEmpty,
          action: { kind: 'switch-stage', targetStage: 'cbt2', label: copy.backToCbt2 },
        });

        // Empty CBT 2 with CBT 1 available -> CBT 2 empty copy + switch to CBT 1
        expect(
          resolvePyqEmptyState({
            stage: 'cbt2',
            year: 'all',
            cbt1Count: 12,
            cbt2Count: 0,
            copy,
          }),
        ).toEqual({
          message: copy.cbt2PyqEmpty,
          action: { kind: 'switch-stage', targetStage: 'cbt1', label: copy.backToCbt1 },
        });

        // Both stages empty -> plain empty copy with no action button
        expect(
          resolvePyqEmptyState({
            stage: 'cbt1',
            year: 'all',
            cbt1Count: 0,
            cbt2Count: 0,
            copy,
          }),
        ).toEqual({
          message: copy.cbt1PyqEmpty,
          action: null,
        });
        expect(
          resolvePyqEmptyState({
            stage: 'cbt2',
            year: '2026',
            cbt1Count: 0,
            cbt2Count: 0,
            copy,
          }),
        ).toEqual({
          message: copy.cbt2PyqEmpty,
          action: null,
        });

        // Year filter hides existing papers in active stage -> filtered copy + reset year button
        expect(
          resolvePyqEmptyState({
            stage: 'cbt1',
            year: '2025',
            cbt1Count: 12,
            cbt2Count: 0,
            copy,
          }),
        ).toEqual({
          message: copy.filteredPyqEmpty,
          action: { kind: 'reset-year', label: copy.resetYearFilter },
        });
      }
    }
  });

  it('renders CBT 1 empty copy without no-op button when hub has zero shifts, and Switch to CBT 2 when only CBT 2 shifts exist', () => {
    const gradCopy = getNtpcHubCopy('graduate', 'en');
    const emptyHtml = renderToStaticMarkup(
      createElement(GraduateHubClient, {
        track: 'graduate',
        shifts: [],
        mocks: [],
        years: [],
        featuredChapters: [],
        totalChapterCount: 0,
      }),
    );
    expect(emptyHtml).toContain(gradCopy.cbt1PyqEmpty);
    expect(emptyHtml).not.toContain(gradCopy.cbt2PyqEmpty);
    expect(emptyHtml).not.toContain(gradCopy.backToCbt1);
    expect(emptyHtml).not.toContain(gradCopy.backToCbt2);

    const cbt2OnlyShift = {
      ...parseGraduateShifts(catalog)[0]!,
      stage: 'cbt2' as const,
    };
    const cbt2OnlyHtml = renderToStaticMarkup(
      createElement(GraduateHubClient, {
        track: 'graduate',
        shifts: [cbt2OnlyShift],
        mocks: [],
        years: ['2026'],
        featuredChapters: [],
        totalChapterCount: 0,
      }),
    );
    expect(cbt2OnlyHtml).toContain(gradCopy.cbt1PyqEmpty);
    expect(cbt2OnlyHtml).toContain(gradCopy.backToCbt2);
    expect(cbt2OnlyHtml).not.toContain(gradCopy.backToCbt1);
  });
});
