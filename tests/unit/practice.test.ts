import { beforeEach, expect, it, vi } from 'vitest';
import { recordTypingScore, typingScoreSchema } from '@/server/user-data';
import { measureTyping } from '@/lib/practice';

vi.mock('server-only', () => ({}));
const { values, read } = vi.hoisted(() => ({ values: vi.fn(), read: vi.fn() }));
vi.mock('@/server/http', () => ({
  withDb: (run: (db: unknown) => unknown) =>
    run({
      select: () => ({ from: () => ({ where: read }) }),
      insert: () => ({ values }),
    }),
}));
const passageId = '00000000-0000-4000-8000-000000000001';
const attempt = { passageId, text: 'hello xorld', elapsedMs: 5000 };
beforeEach(() => {
  vi.clearAllMocks();
  read.mockResolvedValue([{ text: 'hello world' }]);
  values.mockImplementation((metrics: object) => ({
    returning: async () => [{ ...metrics, id: 'score', createdAt: new Date(0) }],
  }));
});
it('derives the same metrics on both sides and never persists the passage or keystrokes', async () => {
  expect(measureTyping('hello world', attempt.text, attempt.elapsedMs)).toEqual({ wpm: 24, accuracy: 91 });
  const saved = await recordTypingScore('student', attempt);
  expect(saved).toMatchObject({ ok: true, data: { wpm: 24, accuracy: 91, durationSec: 5 } });
  expect(values.mock.calls).toEqual([
    [{ userId: 'student', wpm: '24.0', accuracy: '91.00', durationSec: 5 }],
  ]);
});
it('allows a partial passage only after the timer expires', async () => {
  expect((await recordTypingScore('student', { ...attempt, text: 'hello' })).ok).toBe(false);
  expect(values).not.toHaveBeenCalled();
  expect(await recordTypingScore('student', { ...attempt, text: 'hello', elapsedMs: 30000 })).toMatchObject({
    ok: true,
    data: { wpm: 2, accuracy: 100 },
  });
});
it('rejects fabricated metrics, unknown passages, excessive speeds and excess text', async () => {
  expect(typingScoreSchema.safeParse({ ...attempt, wpm: 5 }).success).toBe(false);
  read.mockResolvedValueOnce([]);
  expect(await recordTypingScore('student', attempt)).toMatchObject({ ok: false, status: 404 });
  read.mockResolvedValueOnce([{ text: 'a'.repeat(30) }]);
  expect(
    await recordTypingScore('student', { ...attempt, text: 'a'.repeat(30), elapsedMs: 1000 }),
  ).toMatchObject({ ok: false, status: 400 });
  expect((await recordTypingScore('student', { ...attempt, text: 'hello world!' })).ok).toBe(false);
  expect(values).not.toHaveBeenCalled();
});
