import { afterEach, expect, it, vi } from 'vitest';
import { readPaperProgress } from '@/lib/pyq-progress';
import { attemptStorageKey, resultStorageKey } from '@/store/useCbtStore';

const paper = { slug: 'exam-paper-en', totalMarks: '100.00', durationSec: 600 };
const now = Date.now();

function storage() {
  const data = new Map<string, string>();
  vi.stubGlobal('window', { localStorage: { getItem: (key: string) => data.get(key) ?? null } });
  return data;
}
afterEach(() => vi.unstubAllGlobals());

it('keeps a negative score during a new attempt and identifies expiry', () => {
  const data = storage();
  data.set(resultStorageKey(paper.slug), JSON.stringify({
    testSlug: paper.slug, score: -1, totalMarks: 100, solutions: [{}], chapters: [],
    savedAt: new Date(now - 5000).toISOString(),
  }));
  expect(readPaperProgress(paper, now)).toMatchObject({ score: -1, status: 'completed' });
  data.set(attemptStorageKey(paper.slug), JSON.stringify({ version: 0, state: {
    stage: 'blueprint', startedAt: now, currentIndex: 0, responses: {}, visited: {},
    clientAttemptUid: crypto.randomUUID(), paperHash: 'hash', lang: 'en', partD: null,
  } }));
  expect(readPaperProgress(paper, now)).toMatchObject({ score: -1, status: 'active' });
  expect(readPaperProgress(paper, now + 600000)).toMatchObject({ score: -1, status: 'expired' });
});

it('ignores malformed snapshots and results belonging to a different paper', () => {
  const data = storage();
  data.set(attemptStorageKey(paper.slug), 'broken');
  data.set(resultStorageKey(paper.slug), JSON.stringify({
    testSlug: 'different', score: 1, totalMarks: 100, solutions: [{}], chapters: [],
    savedAt: new Date(now).toISOString(),
  }));
  expect(readPaperProgress(paper, now)).toEqual({ status: 'fresh', timestamp: 0 });
});
