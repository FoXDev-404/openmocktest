import { expect, it, vi } from 'vitest';
import { bookmarkPrefix, setGuestBookmark } from '@/lib/review-bookmarks';
import { markRevised, readRevision, recordRevision, revisedPrefix, revisionPrefix } from '@/lib/revision';
import {
  applyBookmarkInPlace,
  applyMarkRevisedInPlace,
  computeMatchedRevision,
  computeScopedRevision,
  isRevisionStorageKey,
} from '@/components/Revision';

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

function cloneStorage(source: Storage): Storage {
  const copy = storage();
  for (let i = 0; i < source.length; i++) {
    const key = source.key(i);
    if (key === null) continue;
    const value = source.getItem(key);
    if (value !== null) copy.setItem(key, value);
  }
  return copy;
}

it('matches uncached readRevision across bookmark, revision, paper updates, and clear', () => {
  const db = storage();
  const q1 = { ...question(1), chapterSlug: 'percentages', chapterNameEn: 'Percentages' };
  const q2 = { ...question(0), markedForReview: true, chapterSlug: 'percentages', chapterNameEn: 'Percentages' };
  const q3 = { ...question(0), chapterSlug: 'polity', chapterNameEn: 'Polity' };
  save(db, 'rrb-ntpc-graduate-shift-1', [q1, q2, q3], now - 2 * day);

  const assertMatchesUncached = (time = now) => {
    const cached = readRevision(db, time);
    const uncached = readRevision(cloneStorage(db), time);
    expect(cached).toEqual(uncached);
    return cached;
  };

  assertMatchesUncached();

  // Bookmark q3 and q1
  setGuestBookmark(q3.id, true, db);
  setGuestBookmark(q1.id, true, db);
  assertMatchesUncached();

  // Record revision on q1 and mark q2 revised
  recordRevision(db, q1.id, true, now - day);
  markRevised(db, q2.id, now - 1000);
  assertMatchesUncached();

  // Add a new paper with overlapping question q1 missed again and new q4
  const q4 = { ...question(2), chapterSlug: 'percentages', chapterNameEn: 'Percentages' };
  save(db, 'rrb-ntpc-graduate-shift-2', [{ ...q1, selectedIndex: 2 }, q4], now - 500);
  assertMatchesUncached();

  // Modify an existing paper in place
  save(db, 'rrb-ntpc-graduate-shift-1', [{ ...q1, selectedIndex: 0 }, q2, q3], now - 2 * day);
  assertMatchesUncached();

  // Remove a paper and unbookmark q3
  db.removeItem('omt:result:rrb-ntpc-graduate-shift-2');
  setGuestBookmark(q3.id, false, db);
  assertMatchesUncached();

  // Clear storage completely
  db.clear();
  expect(assertMatchesUncached()).toEqual([]);
});

it('skips JSON.parse on unchanged papers, schedules, and revised entries and re-parses only modified keys', () => {
  const db = storage();
  const q1 = question(1);
  const q2 = question(2);
  save(db, 'ssc-cgl-shift-1', [q1], now - 2 * day);
  save(db, 'ssc-cgl-shift-2', [q2], now - day);
  db.setItem(revisionPrefix + q1.id, JSON.stringify({
    reviewedAt: now - day,
    dueAt: now,
    streak: 1,
    correct: true,
  }));
  db.setItem(revisedPrefix + q2.id, JSON.stringify({ masteredAt: now - 5000 }));

  // Cold read populates caches
  const first = readRevision(db, now);
  expect(first.map(i => i.id)).toEqual([q1.id]);

  const parseSpy = vi.spyOn(JSON, 'parse');
  try {
    // Warm read with unchanged storage does zero JSON.parse calls
    const second = readRevision(db, now);
    expect(second).toEqual(first);
    expect(parseSpy).not.toHaveBeenCalled();

    // Advancing `now` still uses cached papers/schedules without re-parsing
    const later = readRevision(db, now + day);
    expect(parseSpy).not.toHaveBeenCalled();
    expect(later).toEqual(readRevision(cloneStorage(db), now + day));

    // Modifying only one paper re-parses only that one paper
    parseSpy.mockClear();
    save(db, 'ssc-cgl-shift-2', [{ ...q2, selectedIndex: 1 }], now - 1000);
    const updated = readRevision(db, now);
    expect(parseSpy).toHaveBeenCalledTimes(1);
    expect(updated).toEqual(readRevision(cloneStorage(db), now));

    // Removing a schedule key evicts it and returns null without parsing
    parseSpy.mockClear();
    db.removeItem(revisionPrefix + q1.id);
    const withoutSchedule = readRevision(db, now);
    expect(parseSpy).not.toHaveBeenCalled();
    expect(withoutSchedule.find(i => i.id === q1.id)?.schedule).toBeNull();
  } finally {
    parseSpy.mockRestore();
  }
});

it('re-evaluates future-dated cached papers and records when now advances', () => {
  const db = storage();
  const q = question(1);
  save(db, 'ssc-gd-future', [q], now + day);
  expect(readRevision(db, now)).toEqual([]);

  const parseSpy = vi.spyOn(JSON, 'parse');
  try {
    const items = readRevision(db, now + day);
    expect(items).toHaveLength(1);
    expect(items[0]?.id).toBe(q.id);
    expect(parseSpy).not.toHaveBeenCalled();
  } finally {
    parseSpy.mockRestore();
  }
});

it('filters storage events to revision-relevant prefixes and clear events', () => {
  expect(isRevisionStorageKey(null)).toBe(true);
  expect(isRevisionStorageKey('omt:result:ssc-cgl-1')).toBe(true);
  expect(isRevisionStorageKey(bookmarkPrefix + 'abc')).toBe(true);
  expect(isRevisionStorageKey(revisionPrefix + 'abc')).toBe(true);
  expect(isRevisionStorageKey(revisedPrefix + 'abc')).toBe(true);
  expect(isRevisionStorageKey('omt:attempt:ssc-cgl-1')).toBe(false);
  expect(isRevisionStorageKey('theme')).toBe(false);
});

it('updates bookmark and mark-revised state in place matching full readRevision output', () => {
  const db = storage();
  const qWrongOnly = { ...question(1), chapterSlug: 'ch-1' };
  const qBookmarkOnly = { ...question(0), chapterSlug: 'ch-2' };
  const qBookmarkedWrong = { ...question(2), chapterSlug: 'ch-3' };
  save(db, 'rrb-ntpc-graduate-shift-1', [qWrongOnly, qBookmarkOnly, qBookmarkedWrong], now - 2 * day);
  setGuestBookmark(qBookmarkOnly.id, true, db);
  setGuestBookmark(qBookmarkedWrong.id, true, db);
  // Schedule qBookmarkedWrong for the future, then miss it again so it is currently due only because activeWrong && savedAt > reviewedAt
  recordRevision(db, qBookmarkedWrong.id, true, now - 10_000);
  save(db, 'rrb-ntpc-graduate-shift-2', [{ ...qBookmarkedWrong, selectedIndex: 2 }], now - 1000);

  let items = readRevision(db, now);
  expect(items.find(i => i.id === qBookmarkedWrong.id)?.due).toBe(true);

  // Unbookmark bookmark-only item in place (removed)
  setGuestBookmark(qBookmarkOnly.id, false, db);
  items = applyBookmarkInPlace(items, qBookmarkOnly.id, false);
  expect(items).toEqual(readRevision(cloneStorage(db), now));
  expect(items.some(i => i.id === qBookmarkOnly.id)).toBe(false);

  // Mark wrong-only item revised in place (removed)
  markRevised(db, qWrongOnly.id, now);
  items = applyMarkRevisedInPlace(items, qWrongOnly.id, now);
  expect(items).toEqual(readRevision(cloneStorage(db), now));
  expect(items.some(i => i.id === qWrongOnly.id)).toBe(false);

  // Mark bookmarked+wrong item revised in place (stays bookmarked, due flips from true to false)
  markRevised(db, qBookmarkedWrong.id, now);
  items = applyMarkRevisedInPlace(items, qBookmarkedWrong.id, now);
  expect(items).toEqual(readRevision(cloneStorage(db), now));
  expect(items).toHaveLength(1);
  expect(items[0]?.id).toBe(qBookmarkedWrong.id);
  expect(items[0]?.bookmarked).toBe(true);
  expect(items[0]?.wrong).toBe(false);
  expect(items[0]?.due).toBe(false);
});

it('computes scoped counts and matched due/later counts in single passes', () => {
  const db = storage();
  const q1 = { ...question(1), sectionCode: 'A', chapterSlug: 'profit', chapterNameEn: 'Profit & Loss' };
  const q2 = { ...question(0), sectionCode: 'B', markedForReview: true, chapterSlug: 'polity', chapterNameEn: 'Indian Polity' };
  const q3 = { ...question(0), sectionCode: 'A', chapterSlug: 'profit', chapterNameEn: 'Profit & Loss' };
  save(db, 'rrb-ntpc-graduate-shift-1', [q1, q2], now - day);
  save(db, 'ssc-cgl-shift-1', [q3], now - day);
  setGuestBookmark(q3.id, true, db);
  recordRevision(db, q2.id, true, now - 1000);

  const rows = readRevision(db, now);
  const allScoped = computeScopedRevision(rows, '');
  expect(allScoped.scoped).toHaveLength(3);
  expect(allScoped.subjects).toEqual(['A', 'B']);
  expect(allScoped.tabCounts).toEqual({
    all: 3,
    due: 2,
    wrong: 1,
    marked: 1,
    bookmarked: 1,
    weak: 0,
  });

  const ntpcScoped = computeScopedRevision(rows, 'rrb-ntpc-graduate');
  expect(ntpcScoped.scoped).toHaveLength(2);
  expect(ntpcScoped.tabCounts).toEqual({
    all: 2,
    due: 1,
    wrong: 1,
    marked: 1,
    bookmarked: 0,
    weak: 0,
  });

  const matchedAll = computeMatchedRevision(allScoped.scoped, 'all', '', '', '');
  expect(matchedAll.matches).toHaveLength(3);
  expect(matchedAll.dueCount).toBe(2);
  expect(matchedAll.laterCount).toBe(1);

  const matchedQuery = computeMatchedRevision(allScoped.scoped, 'all', '', '', 'polity');
  expect(matchedQuery.matches.map(i => i.id)).toEqual([q2.id]);
  expect(matchedQuery.dueCount).toBe(0);
  expect(matchedQuery.laterCount).toBe(1);
});
