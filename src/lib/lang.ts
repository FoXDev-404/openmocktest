import type { Lang } from '@/types/domain';

export const DEVANAGARI_RE = /[\u0900-\u097F]/;

/**
 * Returns true if the string contains any Devanagari script character (U+0900-U+097F).
 */
export function hasDevanagari(text: string): boolean {
  return DEVANAGARI_RE.test(text);
}

export type BilingualSegment = {
  text: string;
  lang?: Lang;
};

const SEGMENT_RE = /([\u0900-\u097F]+(?:\s+[\u0900-\u097F]+)*|[A-Za-z]+(?:\s+[A-Za-z]+)*)/g;

/**
 * Splits a string into contiguous Devanagari ("hi"), Latin ("en"), and neutral
 * separator/punctuation segments so inline <span lang="..."> wrappers do not
 * wrap punctuation or separators unnecessarily.
 */
export function splitBilingualSegments(text: string): BilingualSegment[] {
  if (!text) return [];
  const segments: BilingualSegment[] = [];
  let lastIndex = 0;

  for (const match of text.matchAll(SEGMENT_RE)) {
    const start = match.index ?? 0;
    if (start > lastIndex) {
      segments.push({ text: text.slice(lastIndex, start) });
    }
    const token = match[0];
    segments.push({
      text: token,
      lang: DEVANAGARI_RE.test(token) ? 'hi' : 'en',
    });
    lastIndex = start + token.length;
  }

  if (lastIndex < text.length) {
    segments.push({ text: text.slice(lastIndex) });
  }

  return segments;
}
