import { typingResult } from '@/lib/grading';
export const TYPING_DURATION = 30;
export type PracticeData = {
  counts: Record<string, { mocks: number; pyqs: number; drills?: number; shifts?: number; uniqueDrills?: number }>;
  passage: { id: string; text: string } | null;
};
export function measureTyping(passage: string, text: string, elapsedMs: number) {
  let correctChars = 0;
  for (let i = 0; i < text.length; i++) if (text[i] === passage[i]) correctChars++;
  return typingResult({ typedChars: text.length, correctChars, elapsedSec: elapsedMs / 1000 });
}
