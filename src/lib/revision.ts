import { z } from 'zod';
import { EXAM_HUBS } from '@/config/exams';
import { bookmarkPrefix } from '@/lib/review-bookmarks';

export const revisionPrefix = 'omt:revision:v1:';
export const revisedPrefix = 'omt:revision:done:v1:';
export const resultPrefix = 'omt:result:';
const day = 86_400_000;
const intervals = [1, 3, 7, 14, 30];
const hubsByPrefix = [...EXAM_HUBS].sort((a, b) => b.id.length - a.id.length);
const legacyNtpcHub = EXAM_HUBS.find(hub => hub.id === 'rrb-ntpc-graduate');
const idSchema = z.uuid();
const slug = z.string().max(250).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const name = z.string().trim().min(1).max(250).regex(/^[^<>\p{Cc}]*$/u).nullable().catch(null);
const option = z.literal([0, 1, 2, 3]);
const resultSchema = z.object({
  testSlug: slug,
  lang: z.enum(['en', 'hi']),
  partD: z.enum(['hindi', 'english']).nullable().default(null),
  savedAt: z.iso.datetime({ offset: true }),
  solutions: z.array(z.unknown()).max(32767),
});

// Only navigation metadata leaves the index. Practice retrieves a fresh paper.
const solutionSchema = z.object({
  id: idSchema,
  sectionCode: z.string().regex(/^[a-zA-Z0-9_-]{1,40}$/),
  selectedIndex: option.nullish(),
  correctIndex: option,
  markedForReview: z.boolean().default(false),
  chapterSlug: slug.nullable().catch(null),
  chapterNameEn: name,
  chapterNameHi: name,
});

const scheduleSchema = z.strictObject({
  reviewedAt: z.int().nonnegative(),
  dueAt: z.int().positive(),
  streak: z.int().nonnegative(),
  correct: z.boolean(),
}).refine(s => s.correct === (s.streak > 0) && s.dueAt === nextDue(s.reviewedAt, s.streak));

const revisedSchema = z.strictObject({
  masteredAt: z.int().nonnegative(),
});

export type RevisionSchedule = z.infer<typeof scheduleSchema>;
type Candidate = Pick<z.infer<typeof resultSchema>, 'testSlug' | 'lang' | 'partD'>
  & Omit<z.infer<typeof solutionSchema>, 'selectedIndex' | 'correctIndex' | 'markedForReview'>
  & {
    examSlug: string | null;
    examName: string | null;
    number: number;
    savedAt: number;
    wrong: boolean;
    marked: boolean;
  };

export type RevisionItem = Candidate & {
  bookmarked: boolean;
  weak: boolean;
  due: boolean;
  schedule: RevisionSchedule | null;
};

type ParsedCandidate = {
  item: Candidate;
  attempted: boolean;
};

type CachedPaper = {
  raw: string;
  savedAt: number;
  candidates: readonly ParsedCandidate[] | null;
};

type CachedSchedule = {
  raw: string;
  value: RevisionSchedule | null;
};

type CachedRevised = {
  raw: string;
  value: number | null;
};

type StorageCache = {
  results: Map<string, CachedPaper>;
  schedules: Map<string, CachedSchedule>;
  revised: Map<string, CachedRevised>;
};

const storageCaches = new WeakMap<Storage, StorageCache>();

function getCache(storage: Storage): StorageCache {
  let cache = storageCaches.get(storage);
  if (!cache) {
    cache = {
      results: new Map(),
      schedules: new Map(),
      revised: new Map(),
    };
    storageCaches.set(storage, cache);
  }
  return cache;
}

function decode(raw: string | null): unknown {
  try {
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function nextDue(time: number, streak: number) {
  return time + day * (streak === 0 ? 1 : intervals[streak - 1] ?? 30);
}

function parsePaper(key: string, raw: string): CachedPaper {
  const parsed = resultSchema.safeParse(decode(raw));
  if (!parsed.success || key !== resultPrefix + parsed.data.testSlug) {
    return { raw, savedAt: Number.NaN, candidates: null };
  }
  const { testSlug, lang, partD, solutions } = parsed.data;
  const savedAt = Date.parse(parsed.data.savedAt);
  if (!Number.isFinite(savedAt)) {
    return { raw, savedAt: Number.NaN, candidates: null };
  }
  const hub =
    hubsByPrefix.find(entry => testSlug.startsWith(entry.id + '-')) ??
    (testSlug.startsWith('rrb-ntpc-') ? legacyNtpcHub : undefined) ??
    null;
  const seenIds = new Set<string>();
  const candidates: ParsedCandidate[] = [];
  for (let index = 0; index < solutions.length; index++) {
    const solution = solutionSchema.safeParse(solutions[index]);
    if (!solution.success) continue;
    const { selectedIndex, correctIndex, markedForReview, ...metadata } = solution.data;
    if (seenIds.has(metadata.id)) continue;
    seenIds.add(metadata.id);
    const attempted = selectedIndex != null;
    candidates.push({
      attempted,
      item: {
        ...metadata,
        testSlug,
        examSlug: hub?.id ?? null,
        examName: hub?.name ?? null,
        lang,
        partD,
        number: index + 1,
        savedAt,
        marked: markedForReview,
        wrong: attempted && selectedIndex !== correctIndex,
      },
    });
  }
  return { raw, savedAt, candidates };
}

function readSchedule(storage: Storage, id: string, now: number, cache = getCache(storage)) {
  const key = revisionPrefix + id;
  const raw = storage.getItem(key);
  if (raw === null) {
    cache.schedules.delete(key);
    return null;
  }
  let cached = cache.schedules.get(key);
  if (!cached || cached.raw !== raw) {
    const saved = scheduleSchema.safeParse(decode(raw));
    cached = { raw, value: saved.success ? saved.data : null };
    cache.schedules.set(key, cached);
  }
  return cached.value && cached.value.reviewedAt <= now ? cached.value : null;
}

function readRevisedAt(storage: Storage, id: string, now: number, cache = getCache(storage)): number | null {
  const key = revisedPrefix + id;
  const raw = storage.getItem(key);
  if (raw === null) {
    cache.revised.delete(key);
    return null;
  }
  let cached = cache.revised.get(key);
  if (!cached || cached.raw !== raw) {
    const saved = revisedSchema.safeParse(decode(raw));
    cached = { raw, value: saved.success ? saved.data.masteredAt : null };
    cache.revised.set(key, cached);
  }
  return cached.value !== null && cached.value <= now ? cached.value : null;
}

export function sortRevisionItems(items: RevisionItem[]): RevisionItem[] {
  return items.sort((a, b) => Number(b.due) - Number(a.due) ||
    (a.schedule?.dueAt ?? 0) - (b.schedule?.dueAt ?? 0) || b.savedAt - a.savedAt || a.number - b.number);
}

export function markRevised(storage: Storage, id: string, now = Date.now()): void {
  idSchema.parse(id);
  const key = revisedPrefix + id;
  const raw = JSON.stringify({ masteredAt: now });
  storage.setItem(key, raw);
  const saved = revisedSchema.safeParse({ masteredAt: now });
  getCache(storage).revised.set(key, { raw, value: saved.success ? saved.data.masteredAt : null });
}

export function recordRevision(
  storage: Storage, id: string, correct: boolean, now = Date.now(),
): RevisionSchedule {
  idSchema.parse(id);
  const cache = getCache(storage);
  const previous = readSchedule(storage, id, now, cache);
  const streak = correct ? (previous?.streak ?? 0) + 1 : 0;
  const schedule = scheduleSchema.parse({ reviewedAt: now, dueAt: nextDue(now, streak), streak, correct });
  const key = revisionPrefix + id;
  const raw = JSON.stringify(schedule);
  storage.setItem(key, raw);
  cache.schedules.set(key, { raw, value: schedule });
  return schedule;
}

export function readRevision(storage: Storage, now = Date.now()): RevisionItem[] {
  const cache = getCache(storage);
  const latest = new Map<string, ParsedCandidate>();
  const keys: string[] = [];
  const seenResults = new Set<string>();
  const bookmarkedIds = new Set<string>();
  const seenSchedules = new Set<string>();
  const seenRevised = new Set<string>();
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (!key) continue;
    if (key.startsWith(resultPrefix)) {
      keys.push(key);
      seenResults.add(key);
    } else if (key.startsWith(bookmarkPrefix)) {
      if (storage.getItem(key) === '1') bookmarkedIds.add(key.slice(bookmarkPrefix.length));
    } else if (key.startsWith(revisionPrefix)) {
      seenSchedules.add(key);
    } else if (key.startsWith(revisedPrefix)) {
      seenRevised.add(key);
    }
  }
  for (const key of cache.results.keys()) {
    if (!seenResults.has(key)) cache.results.delete(key);
  }
  for (const key of cache.schedules.keys()) {
    if (!seenSchedules.has(key)) cache.schedules.delete(key);
  }
  for (const key of cache.revised.keys()) {
    if (!seenRevised.has(key)) cache.revised.delete(key);
  }
  // A drill and a full paper can share a question. Count its latest response
  // once, with a stable tie-break independent of the browser's storage order.
  for (const key of keys.sort()) {
    const raw = storage.getItem(key);
    if (raw === null) {
      cache.results.delete(key);
      continue;
    }
    let cached = cache.results.get(key);
    if (!cached || cached.raw !== raw) {
      cached = parsePaper(key, raw);
      cache.results.set(key, cached);
    }
    if (!cached.candidates || cached.savedAt > now) continue;
    for (const candidate of cached.candidates) {
      const previous = latest.get(candidate.item.id);
      if (previous && previous.item.savedAt >= cached.savedAt) continue;
      latest.set(candidate.item.id, candidate);
    }
  }

  const totals = new Map<string, { attempted: number; wrong: number }>();
  for (const { item, attempted } of latest.values()) {
    if (!item.chapterSlug || !attempted) continue;
    const count = totals.get(item.chapterSlug) ?? { attempted: 0, wrong: 0 };
    count.attempted++;
    if (item.wrong) count.wrong++;
    totals.set(item.chapterSlug, count);
  }
  const hasRevised = seenRevised.size > 0;
  const hasSchedules = seenSchedules.size > 0;
  const hasBookmarks = bookmarkedIds.size > 0;
  const items: RevisionItem[] = [];
  for (const { item } of latest.values()) {
    const count = item.chapterSlug ? totals.get(item.chapterSlug) : undefined;
    const weak = Boolean(count && count.attempted >= 3 && count.wrong * 100 > count.attempted * 35);
    const bookmarked = hasBookmarks && bookmarkedIds.has(item.id);
    const masteredAt = hasRevised && seenRevised.has(revisedPrefix + item.id)
      ? readRevisedAt(storage, item.id, now, cache)
      : null;
    const dismissed = masteredAt !== null && item.savedAt <= masteredAt;
    const activeWrong = dismissed ? false : item.wrong;
    const activeMarked = dismissed ? false : item.marked;
    const activeWeak = dismissed ? false : weak;
    if (!activeWrong && !activeMarked && !bookmarked && !activeWeak) continue;
    const schedule = hasSchedules && seenSchedules.has(revisionPrefix + item.id)
      ? readSchedule(storage, item.id, now, cache)
      : null;
    const due = !schedule || schedule.dueAt <= now || (activeWrong && item.savedAt > schedule.reviewedAt);
    items.push({
      ...item,
      wrong: activeWrong,
      marked: activeMarked,
      weak: activeWeak,
      bookmarked,
      schedule,
      due,
    });
  }
  return sortRevisionItems(items);
}
