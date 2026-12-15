import { z } from 'zod';
import { EXAM_HUBS } from '@/config/exams';
import { bookmarkPrefix } from '@/lib/review-bookmarks';

export const revisionPrefix = 'omt:revision:v1:';
export const revisedPrefix = 'omt:revision:done:v1:';
const resultPrefix = 'omt:result:';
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

function readSchedule(storage: Storage, id: string, now: number) {
  const saved = scheduleSchema.safeParse(decode(storage.getItem(revisionPrefix + id)));
  return saved.success && saved.data.reviewedAt <= now ? saved.data : null;
}

function readRevisedAt(storage: Storage, id: string, now: number): number | null {
  const saved = revisedSchema.safeParse(decode(storage.getItem(revisedPrefix + id)));
  return saved.success && saved.data.masteredAt <= now ? saved.data.masteredAt : null;
}

export function markRevised(storage: Storage, id: string, now = Date.now()): void {
  idSchema.parse(id);
  storage.setItem(revisedPrefix + id, JSON.stringify({ masteredAt: now }));
}

export function recordRevision(
  storage: Storage, id: string, correct: boolean, now = Date.now(),
): RevisionSchedule {
  idSchema.parse(id);
  const previous = readSchedule(storage, id, now);
  const streak = correct ? (previous?.streak ?? 0) + 1 : 0;
  const schedule = scheduleSchema.parse({ reviewedAt: now, dueAt: nextDue(now, streak), streak, correct });
  storage.setItem(revisionPrefix + id, JSON.stringify(schedule));
  return schedule;
}

export function readRevision(storage: Storage, now = Date.now()): RevisionItem[] {
  const latest = new Map<string, { item: Candidate; attempted: boolean }>();
  const keys: string[] = [];
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (key?.startsWith(resultPrefix)) keys.push(key);
  }
  // A drill and a full paper can share a question. Count its latest response
  // once, with a stable tie-break independent of the browser's storage order.
  for (const key of keys.sort()) {
    const parsed = resultSchema.safeParse(decode(storage.getItem(key)));
    if (!parsed.success || key !== resultPrefix + parsed.data.testSlug) continue;
    const { testSlug, lang, partD, solutions } = parsed.data;
    const savedAt = Date.parse(parsed.data.savedAt);
    if (!Number.isFinite(savedAt) || savedAt > now) continue;
    const hub =
      hubsByPrefix.find(entry => testSlug.startsWith(entry.id + '-')) ??
      (testSlug.startsWith('rrb-ntpc-') ? legacyNtpcHub : undefined) ??
      null;
    solutions.forEach((raw, index) => {
      const solution = solutionSchema.safeParse(raw);
      if (!solution.success) return;
      const { selectedIndex, correctIndex, markedForReview, ...metadata } = solution.data;
      const previous = latest.get(metadata.id);
      if (previous && previous.item.savedAt >= savedAt) return;
      const attempted = selectedIndex != null;
      const item: Candidate = {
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
      };
      latest.set(item.id, { item, attempted });
    });
  }

  const totals = new Map<string, { attempted: number; wrong: number }>();
  for (const { item, attempted } of latest.values()) {
    if (!item.chapterSlug || !attempted) continue;
    const count = totals.get(item.chapterSlug) ?? { attempted: 0, wrong: 0 };
    count.attempted++;
    if (item.wrong) count.wrong++;
    totals.set(item.chapterSlug, count);
  }
  const items: RevisionItem[] = [];
  for (const { item } of latest.values()) {
    const count = item.chapterSlug ? totals.get(item.chapterSlug) : undefined;
    const weak = Boolean(count && count.attempted >= 3 && count.wrong * 100 > count.attempted * 35);
    const bookmarked = storage.getItem(bookmarkPrefix + item.id) === '1';
    const masteredAt = readRevisedAt(storage, item.id, now);
    const dismissed = masteredAt !== null && item.savedAt <= masteredAt;
    const activeWrong = dismissed ? false : item.wrong;
    const activeMarked = dismissed ? false : item.marked;
    const activeWeak = dismissed ? false : weak;
    if (!activeWrong && !activeMarked && !bookmarked && !activeWeak) continue;
    const schedule = readSchedule(storage, item.id, now);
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
  return items.sort((a, b) => Number(b.due) - Number(a.due) ||
    (a.schedule?.dueAt ?? 0) - (b.schedule?.dueAt ?? 0) || b.savedAt - a.savedAt || a.number - b.number);
}
