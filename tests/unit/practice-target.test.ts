import { expect, it } from 'vitest';
import { practiceTarget } from '@/lib/practice-target';

it('retains the fractional practice target and identifies equality', () => {
  const result = { totalMarks: 8, score: 3.2, cutoff: null };
  expect(practiceTarget(result)).toEqual({ target: 3.2, configured: false, margin: 0 });
  expect(practiceTarget({ ...result, score: 3 }).margin).toBe(-0.2);
});

it('uses the selected category only and accepts lowercase data', () => {
  const result = { totalMarks: 100, score: 52, cutoff: { ur: 60, OBC: 50 } };
  expect(practiceTarget(result)).toEqual({ target: 60, configured: true, margin: -8 });
  expect(practiceTarget(result, 'OBC')).toEqual({ target: 50, configured: true, margin: 2 });
  expect(practiceTarget(result, 'SC')).toEqual({ target: 40, configured: false, margin: 12 });
});
