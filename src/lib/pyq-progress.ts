import { attemptStorageKey, loadResultFromStorage, parseSnapshot } from '@/store/useCbtStore';
import type { CatalogTest } from '@/server/catalog';

export type PaperProgress = {
  status: 'active' | 'completed' | 'expired' | 'fresh';
  timestamp: number;
  score?: number;
};

export const unattempted: PaperProgress = { status: 'fresh', timestamp: 0 };

export function readPaperProgress(
  test: Pick<CatalogTest, 'slug' | 'durationSec' | 'totalMarks'>,
  now: number,
): PaperProgress {
  const result = loadResultFromStorage(test.slug);
  const savedAt = result && result.testSlug === test.slug && Number.isFinite(result.score) &&
    result.totalMarks === Number(test.totalMarks) && result.score <= result.totalMarks &&
    Array.isArray(result.solutions) && result.solutions.length > 0 && typeof result.savedAt === 'string'
    ? Date.parse(result.savedAt) : 0;
  const timestamp = savedAt > 0 && savedAt <= now ? savedAt : 0;
  const completed: PaperProgress = timestamp && result
    ? { status: 'completed', timestamp, score: result.score } : unattempted;
  try {
    const snapshot = parseSnapshot(window.localStorage.getItem(attemptStorageKey(test.slug)));
    const start = snapshot?.startedAt;
    if (!start || start > now || start <= timestamp) return completed;
    return {
      status: start + test.durationSec * 1000 <= now ? 'expired' : 'active',
      timestamp: start, score: completed.score,
    };
  } catch {
    return completed;
  }
}
