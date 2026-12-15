import { expect, it, vi } from 'vitest';
import { measureTyping, typingCharacters, TYPING_DURATIONS } from '@/lib/practice';
import { typingScoreSchema } from '@/server/user-data';
import { hasThreeQuizIds } from '@/server/daily-quiz';

vi.mock('server-only', () => ({}));

it('requires three different quiz items before reading or recording a schedule', () => {
  expect(hasThreeQuizIds(['a', 'b', 'c'])).toBe(true);
  expect(hasThreeQuizIds(['a', 'b', 'a'])).toBe(false);
  expect(hasThreeQuizIds(['a', 'b', ''])).toBe(false);
  expect(hasThreeQuizIds(['a', 'b'])).toBe(false);
});

it('scores visible characters consistently across Hindi and combining accents', () => {
  expect(typingCharacters('हिंदी')).toEqual(['हिं', 'दी']);
  expect(measureTyping('हिंदी', 'हिंजी', 12000)).toEqual({ wpm: 1, accuracy: 50 });
  expect(measureTyping('é', 'e\u0301', 12000)).toEqual({ wpm: 1, accuracy: 100 });
});

it('caps each typing mode independently and keeps the default cap', () => {
  const input = { text: 'practice', passageId: crypto.randomUUID() };
  for (const durationSec of TYPING_DURATIONS) {
    const elapsedMs = durationSec * 1000;
    expect(typingScoreSchema.safeParse({ ...input, durationSec, elapsedMs }).success).toBe(true);
    expect(typingScoreSchema.safeParse({ ...input, durationSec, elapsedMs: elapsedMs + 1 }).success).toBe(false);
  }
  expect(typingScoreSchema.safeParse({ ...input, elapsedMs: 30001 }).success).toBe(false);
  expect(typingScoreSchema.safeParse({ ...input, durationSec: 45, elapsedMs: 45000 }).success).toBe(false);
});
