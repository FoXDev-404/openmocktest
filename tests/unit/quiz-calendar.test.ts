import { expect, it } from 'vitest';
import { quizActions, quizCommand, quizMonth, quizQuery } from '@/lib/quiz-calendar';

it('uses real calendar months and bounded dates', () => {
  expect(quizMonth('2028-02-19').days).toHaveLength(29);
  expect(quizMonth('2026-12-31').last).toBe('2026-12-31');
  expect(quizQuery.safeParse({ date: '2026-02-29' }).success).toBe(false);
  expect(quizQuery.safeParse({ offset: -1 }).success).toBe(false);
});

it('requires independent review and rejects injected answers and repeated pairs', () => {
  const submitted = { action: 'submit', authorId: 'writer' } as const;
  expect(quizActions('reviewer', 'writer', submitted)).toEqual([]);
  expect(quizActions('reviewer', 'other', submitted)).toEqual(['approve', 'return']);
  expect(quizActions('super_admin', 'other', submitted)).not.toContain('publish');
  const cmd = { date: '2028-01-01', expected: null, action: 'save' };
  const pick = { key: 'a', digest: 'a'.repeat(64) };
  expect(quizCommand.safeParse({ ...cmd, picks: [pick, pick, pick] }).success).toBe(false);
  expect(quizCommand.safeParse({ ...cmd, action: 'publish', correctIndex: 1 }).success).toBe(false);
});
