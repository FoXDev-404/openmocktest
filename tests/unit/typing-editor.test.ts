import { expect, it } from 'vitest';
import { passageCommand, passageFields } from '@/lib/typing-editor';

it('accepts plain Hindi and English passages and rejects invalid editor commands', () => {
  const value = { text: '  अभ्यास करें।\nKeep going. ', difficulty: 2 };
  expect(passageFields.parse(value).text).toBe('अभ्यास करें।\nKeep going.');
  for (const text of ['  ', 'a'.repeat(2001), '<b>title</b>', 'hidden\u202Etext', 'one\ttwo']) {
    expect(passageFields.safeParse({ ...value, text }).success).toBe(false);
  }
  const save = { action: 'save', expected: null, lang: 'hi', passage: value };
  expect(passageCommand.safeParse(save).success).toBe(true);
  for (const patch of [{ action: 'direct' }, { action: 'publish' }, { lang: 'fr' },
    { passage: { ...value, difficulty: 0 } }, { passage: { ...value, wpm: 100 } }]) {
    expect(passageCommand.safeParse({ ...save, ...patch }).success).toBe(false);
  }
});
