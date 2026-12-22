import { typingResult } from '@/lib/grading';
export const TYPING_DURATION = 30;
export const TYPING_DURATIONS = [30, 60, 120, 300, 600] as const;
export type PracticeData = {
  counts: Record<string, { mocks: number; pyqs: number; drills?: number; shifts?: number; uniqueDrills?: number }>;
  passage: { id: string; text: string } | null;
  passageHi?: { id: string; text: string } | null;
};
const segmenter = typeof Intl.Segmenter === 'function'
  ? new Intl.Segmenter('hi', { granularity: 'grapheme' })
  : null;

export function typingCharacters(text: string): string[] {
  const normalized = text.normalize('NFC');
  if (!segmenter || /^[\x20-\x7e]*$/.test(normalized)) return Array.from(normalized);
  return Array.from(segmenter.segment(normalized), (item) => item.segment);
}

export function typingCounts(passage: readonly string[], text: readonly string[]) {
  let correctChars = 0;
  for (let i = 0; i < text.length; i++) if (text[i] === passage[i]) correctChars++;
  return { typedChars: text.length, correctChars };
}

export function measureTyping(passage: string, text: string, elapsedMs: number) {
  const counts = typingCounts(typingCharacters(passage), typingCharacters(text));
  return typingResult({ ...counts, elapsedSec: elapsedMs / 1000 });
}
