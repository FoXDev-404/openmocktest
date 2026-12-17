import { describe, expect, it } from 'vitest';
import {
  addDaysIso,
  dailyQuizExternalId,
  isIsoDate,
  scheduleDates,
} from '@/lib/daily-quiz-schedule';

describe('daily quiz schedule helpers', () => {
  it('validates real ISO calendar dates', () => {
    expect(isIsoDate('2026-12-26')).toBe(true);
    expect(isIsoDate('2028-02-29')).toBe(true);
    expect(isIsoDate('2026-02-29')).toBe(false);
    expect(isIsoDate('2026-13-01')).toBe(false);
    expect(isIsoDate('26-12-2026')).toBe(false);
  });

  it('adds days across month, year and leap boundaries', () => {
    expect(addDaysIso('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDaysIso('2027-01-01', -1)).toBe('2026-12-31');
    expect(addDaysIso('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDaysIso('2028-02-29', 1)).toBe('2028-03-01');
  });

  it('builds a 30-day schedule from the day after the last quiz', () => {
    const dates = scheduleDates('2026-12-26', 30);
    expect(dates).toHaveLength(30);
    expect(dates[0]).toBe('2026-12-26');
    expect(dates[29]).toBe('2027-01-24');
    expect(new Set(dates).size).toBe(30);
  });

  it('rejects invalid schedule inputs', () => {
    expect(() => scheduleDates('2026-12-26', 0)).toThrow();
    expect(() => scheduleDates('2026-12-26', 367)).toThrow();
    expect(() => scheduleDates('2026-12-26', 1.5)).toThrow();
    expect(() => scheduleDates('2026-12-32', 1)).toThrow();
    expect(() => addDaysIso('2026-12-26', 0.5)).toThrow();
  });

  it('derives a stable external id from the source paper pair key', () => {
    expect(dailyQuizExternalId('rrb-ntpc-graduate-2026-03-24-shift-1-q006')).toBe(
      'daily-quiz-rrb-ntpc-graduate-2026-03-24-shift-1-q006',
    );
    expect(() => dailyQuizExternalId('  ')).toThrow();
  });
});
