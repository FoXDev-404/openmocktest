import { describe, expect, it } from 'vitest';
import { reportPath } from '@/config/routes';
import {
  REPORT_TABS,
  buildReportKpis,
  buildReportSubjects,
  formatReportMinutes,
  formatReportPercent,
  formatReportTimestamp,
  reportBandKey,
  reportKindKey,
  reportTitle,
  type ReportSectionInput,
  type ReportSolutionInput,
} from '@/lib/attempt-report';

const sections: ReportSectionInput[] = [
  { code: 'C', nameEn: 'General Awareness', nameHi: 'सामान्य जागरूकता', sortOrder: 3 },
  { code: 'A', nameEn: 'Mathematics', nameHi: 'गणित', sortOrder: 1 },
  { code: 'B', nameEn: 'Reasoning', nameHi: 'तर्कशक्ति', sortOrder: 2 },
];

const solution = (
  sectionCode: string,
  selectedIndex: 0 | 1 | 2 | 3 | null,
  correctIndex: 0 | 1 | 2 | 3,
  timeSpentSec?: number,
): ReportSolutionInput => ({ sectionCode, selectedIndex, correctIndex, timeSpentSec });

describe('reportPath', () => {
  it('builds the signed-in report route and encodes segments', () => {
    expect(reportPath('abc-123')).toBe('/dashboard/reports/abc-123/');
    expect(reportPath('/a b/')).toBe('/dashboard/reports/a%20b/');
  });
});

describe('buildReportSubjects', () => {
  it('groups solutions by section with right/attempted accuracy and section order', () => {
    const { subjects, hasTiming } = buildReportSubjects(
      [
        solution('A', 0, 0, 90),
        solution('A', 1, 0, 30),
        solution('A', null, 0, 0),
        solution('C', 2, 2, 60),
        solution('C', 3, 3, 20),
        solution('Z', 1, 1),
      ],
      sections,
    );
    expect(hasTiming).toBe(true);
    expect(subjects.map((row) => row.code)).toEqual(['A', 'C', 'Z']);
    expect(subjects[0]).toEqual({
      code: 'A',
      nameEn: 'Mathematics',
      nameHi: 'गणित',
      correct: 1,
      total: 3,
      attempted: 2,
      accuracy: 50,
      timeSpentSec: 120,
    });
    expect(subjects[1]).toMatchObject({
      code: 'C',
      correct: 2,
      total: 2,
      attempted: 2,
      accuracy: 100,
      timeSpentSec: 80,
    });
    expect(subjects[2]).toEqual({
      code: 'Z',
      nameEn: null,
      nameHi: null,
      correct: 1,
      total: 1,
      attempted: 1,
      accuracy: 100,
      timeSpentSec: 0,
    });
  });

  it('returns null accuracy when nothing was attempted and rounds to one decimal', () => {
    const skipped = buildReportSubjects([solution('A', null, 2)], sections);
    expect(skipped.subjects[0]).toMatchObject({ correct: 0, attempted: 0, total: 1, accuracy: null });
    expect(skipped.hasTiming).toBe(false);

    const third = buildReportSubjects(
      [solution('B', 0, 0), solution('B', 1, 0), solution('B', 2, 0)],
      sections,
    );
    expect(third.subjects[0]?.accuracy).toBe(33.3);
  });

  it('keeps unknown section codes after exam pattern sections and handles empty input', () => {
    const { subjects } = buildReportSubjects([solution('Q', 0, 0)], sections);
    expect(subjects).toHaveLength(1);
    expect(subjects[0]?.nameEn).toBeNull();
    expect(buildReportSubjects([], sections)).toEqual({ subjects: [], hasTiming: false });
  });

  it('skips non-finite timing values and reports hasTiming only when numeric timing exists', () => {
    const { subjects, hasTiming } = buildReportSubjects(
      [solution('A', 0, 0, Number.NaN), solution('A', 1, 0, undefined)],
      sections,
    );
    expect(hasTiming).toBe(false);
    expect(subjects[0]?.timeSpentSec).toBe(0);
  });
});

describe('buildReportKpis', () => {
  it('returns score, accuracy, percentile when available and band in order', () => {
    const kpis = buildReportKpis({
      score: 125,
      totalMarks: 160,
      accuracy: 85.29,
      attempted: 70,
      percentile: 92.4,
      timeTakenSec: 4200,
    });
    expect(kpis.map((kpi) => kpi.key)).toEqual(['score', 'accuracy', 'percentile', 'band']);
    expect(kpis[0]).toEqual({ key: 'score', score: 125, totalMarks: 160 });
    expect(kpis[1]).toEqual({ key: 'accuracy', accuracy: 85.29, attempted: 70 });
    expect(kpis[2]).toEqual({ key: 'percentile', percentile: 92.4 });
    expect(kpis[3]).toEqual({ key: 'band', band: 'high' });
  });

  it('falls back to time taken when percentile is null and derives band thresholds', () => {
    const noPercentile = buildReportKpis({
      score: 100,
      totalMarks: 160,
      accuracy: 70,
      attempted: 50,
      percentile: null,
      timeTakenSec: 4620,
    });
    expect(noPercentile[2]).toEqual({ key: 'time', timeTakenSec: 4620 });
    expect(noPercentile[3]).toEqual({ key: 'band', band: 'mid' });

    const low = buildReportKpis({
      score: 89.99,
      totalMarks: 160,
      accuracy: 40,
      attempted: 30,
      percentile: 12,
      timeTakenSec: 300,
    });
    expect(low[3]).toEqual({ key: 'band', band: 'low' });
  });
});

describe('copy key maps', () => {
  it('maps score bands to positive labels', () => {
    expect(reportBandKey('high')).toBe('reportBandHigh');
    expect(reportBandKey('mid')).toBe('reportBandMid');
    expect(reportBandKey('low')).toBe('reportBandLow');
  });

  it('maps every test kind to a distinct test-type key', () => {
    expect(reportKindKey('full')).toBe('reportKindMock');
    expect(reportKindKey('subject')).toBe('reportKindSubject');
    expect(reportKindKey('pyq_shift')).toBe('reportKindPyqShift');
    expect(reportKindKey('pyq_subject')).toBe('reportKindPyqSubject');
    expect(reportKindKey('pyq_chapter')).toBe('reportKindPyqChapter');
  });
});

describe('reportTitle', () => {
  const base = {
    titleEn: 'CBT 1 – 16 March 2026 Shift 1 (English)',
    titleHi: 'CBT 1 – 16 मार्च 2026 शिफ्ट 1 (हिंदी)',
    examNameEn: 'RRB NTPC',
    examNameHi: 'आरआरबी एनटीपीसी',
  };

  it('prefixes the localized exam name when the title is not already prefixed', () => {
    expect(reportTitle(base, 'en')).toBe('RRB NTPC – CBT 1 – 16 March 2026 Shift 1 (English)');
    expect(reportTitle(base, 'hi')).toBe('आरआरबी एनटीपीसी – CBT 1 – 16 मार्च 2026 शिफ्ट 1 (हिंदी)');
  });

  it('does not duplicate an existing exam prefix', () => {
    expect(reportTitle({ ...base, titleEn: 'RRB NTPC Graduate 2026 Shift 1' }, 'en')).toBe(
      'RRB NTPC Graduate 2026 Shift 1',
    );
    expect(reportTitle({ ...base, titleHi: 'आरआरबी एनटीपीसी स्नातक शिफ्ट 1' }, 'hi')).toBe(
      'आरआरबी एनटीपीसी स्नातक शिफ्ट 1',
    );
  });
});

describe('report formatters', () => {
  it('formats percentages with one decimal max and em dash for invalid values', () => {
    expect(formatReportPercent(78)).toBe('78%');
    expect(formatReportPercent(85.29)).toBe('85.3%');
    expect(formatReportPercent(33.333)).toBe('33.3%');
    expect(formatReportPercent(0)).toBe('0%');
    expect(formatReportPercent(Number.NaN)).toBe('—');
    expect(formatReportPercent(Number.POSITIVE_INFINITY)).toBe('—');
  });

  it('formats minutes by rounding to whole minutes', () => {
    expect(formatReportMinutes(1080)).toBe(18);
    expect(formatReportMinutes(4620)).toBe(77);
    expect(formatReportMinutes(5400)).toBe(90);
    expect(formatReportMinutes(30)).toBe(1);
    expect(formatReportMinutes(29)).toBe(0);
    expect(formatReportMinutes(0)).toBe(0);
    expect(formatReportMinutes(-10)).toBe(0);
    expect(formatReportMinutes(Number.NaN)).toBe(0);
  });

  it('formats IST timestamps in English and Hindi', () => {
    const iso = '2026-03-16T04:54:00.000Z';
    const en = formatReportTimestamp(iso, 'en');
    expect(en).toContain('16 Mar 2026');
    expect(en).toContain('10:24');
    expect(en.toLowerCase()).toContain('am');
    expect(en.endsWith('IST')).toBe(true);
    const hi = formatReportTimestamp(iso, 'hi');
    expect(hi).toContain('16');
    expect(hi).toContain('मार्च');
    expect(hi).toContain('2026');
    expect(hi).toContain('10:24');
    expect(hi.endsWith('IST')).toBe(true);
    expect(formatReportTimestamp('not-a-date', 'en')).toBe('—');
  });
});

describe('REPORT_TABS', () => {
  it('lists the three report tabs in mockup order', () => {
    expect(REPORT_TABS).toEqual(['result', 'review', 'solutions']);
  });
});
