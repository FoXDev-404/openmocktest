import { describe, expect, it } from 'vitest';
import {
  accuracyImprovement,
  formatDuration,
  formatSignedPercent,
  overallAccuracy,
  PACE_BUCKET_KEYS,
  paceBuckets,
  progressTabHref,
  resolveProgressTab,
} from '@/lib/dashboard-progress';

describe('resolveProgressTab', () => {
  it('falls back to overview for missing or unknown values', () => {
    expect(resolveProgressTab(undefined)).toBe('overview');
    expect(resolveProgressTab(null)).toBe('overview');
    expect(resolveProgressTab('')).toBe('overview');
    expect(resolveProgressTab('bogus')).toBe('overview');
    expect(resolveProgressTab(['bogus'])).toBe('overview');
  });

  it('accepts known tabs and the first value of an array', () => {
    expect(resolveProgressTab('subject-wise')).toBe('subject-wise');
    expect(resolveProgressTab(['test-history', 'overview'])).toBe('test-history');
    expect(resolveProgressTab('time-analysis')).toBe('time-analysis');
    expect(resolveProgressTab('overview')).toBe('overview');
  });
});

describe('progressTabHref', () => {
  it('builds the canonical progress urls', () => {
    expect(progressTabHref('overview')).toBe('/dashboard/progress/');
    expect(progressTabHref('subject-wise')).toBe('/dashboard/progress/?tab=subject-wise');
    expect(progressTabHref('time-analysis')).toBe('/dashboard/progress/?tab=time-analysis');
  });
});

describe('accuracyImprovement', () => {
  it('needs at least two attempts', () => {
    expect(accuracyImprovement([])).toBeNull();
    expect(accuracyImprovement([70])).toBeNull();
  });

  it('compares non-overlapping earliest and latest windows', () => {
    expect(accuracyImprovement([60, 70])).toBe(10);
    expect(accuracyImprovement([60, 60, 60, 60, 60, 70])).toBe(10);
    expect(accuracyImprovement([50, 50, 50, 50, 50, 70, 70])).toBe(20);
    expect(accuracyImprovement([40, 40, 40, 40, 40, 100, 100, 60, 60, 60, 60, 60])).toBe(20);
  });

  it('reports negative change and rounds to one decimal', () => {
    expect(accuracyImprovement([80, 60])).toBe(-20);
    expect(accuracyImprovement([66.6, 70])).toBe(3.4);
  });
});

describe('overallAccuracy', () => {
  it('weights accuracy by attempted questions', () => {
    expect(overallAccuracy([{ right: 3, attempted: 4 }, { right: 1, attempted: 4 }])).toBe(50);
    expect(overallAccuracy([{ right: 2, attempted: 3 }])).toBe(66.7);
  });

  it('returns null with no attempted questions', () => {
    expect(overallAccuracy([])).toBeNull();
    expect(overallAccuracy([{ right: 0, attempted: 0 }])).toBeNull();
  });
});

describe('formatSignedPercent', () => {
  it('formats a signed one-decimal percent', () => {
    expect(formatSignedPercent(null)).toBe('—');
    expect(formatSignedPercent(0)).toBe('0%');
    expect(formatSignedPercent(-0.04)).toBe('0%');
    expect(formatSignedPercent(13)).toBe('+13%');
    expect(formatSignedPercent(3.24)).toBe('+3.2%');
    expect(formatSignedPercent(-1.44)).toBe('-1.4%');
  });
});

describe('paceBuckets', () => {
  it('uses inclusive lower bounds for each bucket', () => {
    expect(PACE_BUCKET_KEYS).toEqual(['under30', 'thirtyToSixty', 'sixtyToNinety', 'overNinety']);
    expect(paceBuckets([29.9, 30, 59.9, 60, 89.9, 90]).map((bucket) => bucket.count)).toEqual([1, 2, 2, 1]);
    expect(paceBuckets([])).toEqual([
      { key: 'under30', count: 0 },
      { key: 'thirtyToSixty', count: 0 },
      { key: 'sixtyToNinety', count: 0 },
      { key: 'overNinety', count: 0 },
    ]);
  });
});

describe('formatDuration', () => {
  it('formats seconds, minutes and hours', () => {
    expect(formatDuration(0)).toBe('0s');
    expect(formatDuration(-5)).toBe('0s');
    expect(formatDuration(Number.NaN)).toBe('0s');
    expect(formatDuration(Number.POSITIVE_INFINITY)).toBe('0s');
    expect(formatDuration(45)).toBe('45s');
    expect(formatDuration(60)).toBe('1m');
    expect(formatDuration(90)).toBe('1m 30s');
    expect(formatDuration(3599)).toBe('59m 59s');
    expect(formatDuration(3600)).toBe('1h');
    expect(formatDuration(3720)).toBe('1h 2m');
    expect(formatDuration(7265)).toBe('2h 1m');
  });
});
