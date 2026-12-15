import { expect, it } from 'vitest';
import { deriveFallbackTestSummary } from '@/lib/result-fallback';

it('derives canonical Graduate metadata for legacy rrb-ntpc result slugs', () => {
  expect(deriveFallbackTestSummary('rrb-ntpc-cbt-1-mock-test-01')).toMatchObject({
    slug: 'rrb-ntpc-cbt-1-mock-test-01',
    setSlug: 'cbt-1-mock-test-01',
    examSlug: 'rrb-ntpc-graduate',
    examNameEn: 'RRB NTPC Graduate',
    examNameHi: 'RRB NTPC Graduate',
    titleEn: 'Cbt 1 Mock Test 01',
    kind: 'full',
  });
  expect(deriveFallbackTestSummary('rrb-ntpc-chapter-percentages-hi')).toMatchObject({
    setSlug: 'chapter-percentages-hi',
    examSlug: 'rrb-ntpc-graduate',
    examNameEn: 'RRB NTPC Graduate',
    kind: 'pyq_chapter',
    language: 'hi',
  });
});

it('keeps canonical hub and generic fallback summaries stable', () => {
  expect(
    deriveFallbackTestSummary('rrb-ntpc-graduate-2026-03-16-shift-1-en'),
  ).toMatchObject({
    setSlug: '2026-03-16-shift-1-en',
    examSlug: 'rrb-ntpc-graduate',
    examNameEn: 'RRB NTPC Graduate',
    kind: 'pyq_shift',
    language: 'en',
  });
  expect(deriveFallbackTestSummary('ssc-gd-full-practice-set-1')).toMatchObject({
    setSlug: 'full-practice-set-1',
    examSlug: 'ssc-gd',
    examNameEn: 'SSC GD Constable',
    kind: 'full',
  });
});
