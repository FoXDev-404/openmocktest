import { expect, it } from 'vitest';
import { bookmarkPrefix } from '@/lib/review-bookmarks';
import { markRevised, readRevision, recordRevision, revisionPrefix } from '@/lib/revision';

const now = Date.parse('2026-12-15T11:45:00Z');
const day = 86_400_000;
function storage(): Storage {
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

function question(selectedIndex: number | null) {
  return { id: crypto.randomUUID(), sectionCode: 'A', chapterSlug: 'profit', selectedIndex, correctIndex: 0 };
}

function save(store: Storage, testSlug: string, solutions: unknown[], time = now) {
  store.setItem('omt:result:' + testSlug, JSON.stringify({
    testSlug, lang: 'hi', solutions, savedAt: new Date(time).toISOString(),
  }));
}

it('uses the newest response per ID across drills and papers and keeps guest flags', () => {
  const db = storage();
  const first = question(1);
  const marked = { ...question(null), markedForReview: true };
  save(db, 'shift', [first, marked, question(null)], now - day);
  save(db, 'drill', [{ ...first, selectedIndex: 0 }]);
  expect(readRevision(db, now)).toMatchObject([{ id: marked.id, number: 2, marked: true, wrong: false }]);
  db.setItem(bookmarkPrefix + first.id, '1');
  expect(readRevision(db, now)).toMatchObject([
    { id: first.id, testSlug: 'drill', bookmarked: true, wrong: false },
    { id: marked.id, testSlug: 'shift', bookmarked: false },
  ]);
});

it('requires three distinct attempts and less than 65% accuracy for chapter recommendations', () => {
  const db = storage();
  const wrong = question(1);
  save(db, 'shift', [wrong, question(2), question(null), wrong]);
  expect(readRevision(db, now).map(q => q.weak)).toEqual([false, false]);
  save(db, 'drill', [question(0)]);
  expect(readRevision(db, now).map(q => q.weak)).toEqual([true, true, true, true]);
  save(db, 'extra', Array.from({ length: 17 }, (_, i) => question(i < 5 ? 1 : 0)));
  expect(readRevision(db, now).some(q => q.weak)).toBe(false);
});

it('skips damaged records, strips markup, answers and text, and validates storage key ownership', () => {
  const db = storage();
  db.setItem('omt:result:broken', '{');
  save(db, 'future', [question(1)], now + day);
  save(db, 'paper', [question(7), { ...question(1), id: '../' },
    { ...question(1), textHi: '<div>', chapterNameEn: '<script>', explanationEn: 'solution' }]);
  db.setItem('omt:result:other', JSON.stringify({
    testSlug: 'paper', lang: 'hi', solutions: [question(1)], savedAt: new Date(now).toISOString(),
  }));
  const items = readRevision(db, now);
  expect(items).toMatchObject([{ number: 3, chapterNameEn: null, weak: false }]);
  for (const key of ['textHi', 'selectedIndex', 'correctIndex', 'explanationEn']) {
    expect(items[0]).not.toHaveProperty(key);
  }
});

it('resets after errors, caps intervals and prioritizes newly missed questions', () => {
  const db = storage();
  const q = question(1);
  save(db, 'paper', [q]);
  let at = now;
  for (const days of [1, 3, 7, 14, 30, 30]) {
    const result = recordRevision(db, q.id, true, at);
    expect(result.dueAt).toBe(at + days * day);
    expect(readRevision(db, result.dueAt - 1)[0]?.due).toBe(false);
    at = result.dueAt;
    expect(readRevision(db, at)[0]?.due).toBe(true);
  }
  expect(recordRevision(db, q.id, false, at)).toMatchObject({ streak: 0, dueAt: at + day });
  save(db, 'later', [q], at + 1);
  expect(readRevision(db, at + 1)[0]?.due).toBe(true);
  expect(() => recordRevision(db, '../', true)).toThrow();
  db.setItem(revisionPrefix + q.id, '{"streak":99}');
  expect(recordRevision(db, q.id, true, at + 1).streak).toBe(1);
});

it('derives exam metadata and lets learners dismiss entries until missed again', () => {
  const db = storage();
  const q1 = question(1);
  const q2 = question(1);
  save(db, 'rrb-ntpc-graduate-2026-03-16-shift-1-en', [q1, q2], now - day);
  db.setItem(bookmarkPrefix + q2.id, '1');
  expect(readRevision(db, now)).toMatchObject([
    { id: q1.id, examSlug: 'rrb-ntpc-graduate', examName: 'RRB NTPC Graduate', wrong: true },
    { id: q2.id, examSlug: 'rrb-ntpc-graduate', examName: 'RRB NTPC Graduate', bookmarked: true },
  ]);
  markRevised(db, q1.id, now - 1000);
  markRevised(db, q2.id, now - 1000);
  // q1 is dismissed; q2 remains because it is bookmarked
  expect(readRevision(db, now).map(i => i.id)).toEqual([q2.id]);
  // Missing q1 again in a newer attempt restores it to the active queue
  save(db, 'rrb-ntpc-graduate-2026-03-17-shift-1-en', [q1], now);
  expect(readRevision(db, now).map(i => i.id)).toEqual([q1.id, q2.id]);
});

it('maps legacy rrb-ntpc result slugs to the Graduate hub for revision links', () => {
  const db = storage();
  const q = question(1);
  save(db, 'rrb-ntpc-cbt-1-mock-test-01', [q], now - day);
  expect(readRevision(db, now)).toMatchObject([
    {
      id: q.id,
      testSlug: 'rrb-ntpc-cbt-1-mock-test-01',
      examSlug: 'rrb-ntpc-graduate',
      examName: 'RRB NTPC Graduate',
      wrong: true,
    },
  ]);
});
