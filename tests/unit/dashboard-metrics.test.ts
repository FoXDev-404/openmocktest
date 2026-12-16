import { describe, expect, it } from 'vitest';
import {
  averageAccuracy,
  baseTestSlug,
  bestStreak,
  coveragePercent,
  istDate,
  publicExamSlug,
  studyStreak,
  subjectAccuracy,
} from '@/lib/dashboard-metrics';

describe('istDate', () => {
  it('maps a UTC evening to the next IST day', () => {
    expect(istDate('2026-12-15T20:30:00Z')).toBe('2026-12-16');
  });

  it('maps a UTC morning to the same IST day', () => {
    expect(istDate('2026-12-16T05:00:00Z')).toBe('2026-12-16');
  });
});

describe('studyStreak', () => {
  const days = ['2026-12-16', '2026-12-15', '2026-12-14'];

  it('counts consecutive days ending today', () => {
    expect(studyStreak(days, '2026-12-16T10:00:00Z')).toBe(3);
  });

  it('accepts a streak that ends yesterday', () => {
    expect(studyStreak(days, '2026-12-17T10:00:00Z')).toBe(3);
  });

  it('is zero without attempts', () => {
    expect(studyStreak([], '2026-12-16T10:00:00Z')).toBe(0);
  });

  it('breaks on a gap', () => {
    expect(studyStreak(['2026-12-16', '2026-12-14'], '2026-12-16T10:00:00Z')).toBe(1);
  });
});

describe('bestStreak', () => {
  it('finds the longest run', () => {
    expect(bestStreak(['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-06'])).toBe(3);
  });

  it('deduplicates repeated days', () => {
    expect(bestStreak(['2026-12-01', '2026-12-01'])).toBe(1);
  });

  it('is zero without attempts', () => {
    expect(bestStreak([])).toBe(0);
  });
});

describe('averageAccuracy', () => {
  it('averages the newest values', () => {
    expect(averageAccuracy([80, 70, 60], 2)).toBe(75);
  });

  it('rounds to one decimal', () => {
    expect(averageAccuracy([66.6, 70], 10)).toBe(68.3);
  });

  it('is null without attempts', () => {
    expect(averageAccuracy([], 10)).toBeNull();
  });
});

describe('subjectAccuracy', () => {
  it('sums right and attempted per section', () => {
    expect(
      subjectAccuracy([
        { sectionCode: 'C', right: 8, attempted: 10 },
        { sectionCode: 'C', right: 6, attempted: 10 },
        { sectionCode: 'A', right: 3, attempted: 5 },
      ]),
    ).toEqual([
      { sectionCode: 'C', right: 14, attempted: 20, accuracy: 70 },
      { sectionCode: 'A', right: 3, attempted: 5, accuracy: 60 },
    ]);
  });

  it('drops sections with no attempted questions', () => {
    expect(subjectAccuracy([{ sectionCode: 'A', right: 0, attempted: 0 }])).toEqual([]);
  });
});

describe('baseTestSlug', () => {
  it('strips the language suffix', () => {
    expect(baseTestSlug('cbt-1-shift-1-en')).toBe('cbt-1-shift-1');
    expect(baseTestSlug('cbt-1-shift-1-hi')).toBe('cbt-1-shift-1');
  });

  it('keeps a slug without a suffix', () => {
    expect(baseTestSlug('cbt-1')).toBe('cbt-1');
  });
});

describe('publicExamSlug', () => {
  it('splits the NTPC base exam into its public tracks', () => {
    expect(publicExamSlug('rrb-ntpc', 'rrb-ntpc-graduate-2026-03-16-shift-1-en')).toBe(
      'rrb-ntpc-graduate',
    );
    expect(publicExamSlug('rrb-ntpc', 'rrb-ntpc-undergraduate-2024-06-01-shift-2-hi')).toBe(
      'rrb-ntpc-undergraduate',
    );
  });

  it('keeps every other exam slug unchanged', () => {
    expect(publicExamSlug('ssc-gd', 'ssc-gd-2026-01-01-shift-1-en')).toBe('ssc-gd');
  });
});

describe('coveragePercent', () => {
  it('rounds distinct normalized slugs over published tests', () => {
    expect(coveragePercent(['a-en', 'a-hi', 'b-en'], 20)).toBe(10);
  });

  it('is null when nothing is published', () => {
    expect(coveragePercent(['a'], 0)).toBeNull();
  });
});
