import { expect, it } from 'vitest';
import { readHomeActivity } from '@/lib/home-study';

const now = Date.now();

function memoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() { return map.size; },
    key: index => [...map.keys()][index] ?? null,
    getItem: key => map.get(key) ?? null,
    setItem: (key, value) => map.set(key, value),
    removeItem: key => map.delete(key),
    clear: () => map.clear(),
  };
}

it('reads the latest valid score and active attempt from browser storage', () => {
  const db = memoryStorage();
  db.setItem('omt:result:rrb-ntpc-graduate-2026-03-16-shift-1-en', JSON.stringify({
    testSlug: 'rrb-ntpc-graduate-2026-03-16-shift-1-en',
    score: 72.5,
    totalMarks: 100,
    solutions: [{}],
    chapters: [],
    savedAt: new Date(now - 60_000).toISOString(),
  }));
  // Ignore invalid or future results
  db.setItem('omt:result:ssc-gd-full-practice-set-1', JSON.stringify({
    testSlug: 'ssc-gd-full-practice-set-1',
    score: 999,
    totalMarks: 160,
    solutions: [{}],
    chapters: [],
    savedAt: new Date(now - 10_000).toISOString(),
  }));
  db.setItem('omt:result:ssc-cgl-set-2', JSON.stringify({
    testSlug: 'ssc-cgl-set-2',
    score: 50,
    totalMarks: 100,
    solutions: [{}],
    chapters: [],
    savedAt: new Date(now + 60_000).toISOString(),
  }));
  // Ignore stale attempt older than completed result for the same paper
  db.setItem('omt:attempt:rrb-ntpc-graduate-2026-03-16-shift-1-en', JSON.stringify({
    version: 0,
    state: {
      clientAttemptUid: crypto.randomUUID(),
      revision: 1,
      stage: 'runner',
      lang: 'en',
      partD: null,
      currentIndex: 0,
      responses: {},
      visited: {},
      startedAt: now - 120_000,
      paperHash: 'hash-1',
    },
  }));
  // Active chapter drill attempt
  db.setItem('omt:attempt:rrb-ntpc-chapter-percentages-hi', JSON.stringify({
    version: 0,
    state: {
      clientAttemptUid: crypto.randomUUID(),
      revision: 2,
      stage: 'runner',
      lang: 'hi',
      partD: null,
      currentIndex: 2,
      responses: {},
      visited: {},
      startedAt: now - 15_000,
      paperHash: 'hash-2',
    },
  }));

  const activity = readHomeActivity(db, now);
  expect(activity.recent).toMatchObject({
    href: '/result/rrb-ntpc-graduate-2026-03-16-shift-1-en/',
    score: '72.50 / 100',
  });
  expect(activity.resume).toMatchObject({
    href: '/rrb-ntpc-graduate/chapter/chapter-percentages-hi/',
  });
});
