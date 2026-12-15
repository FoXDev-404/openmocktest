import { EXAM_HUBS } from '@/config/exams';
import { resultPath, testPath } from '@/config/routes';
import { parseSnapshot, parseStoredResult } from '@/store/useCbtStore';

export const homeStudyCopy = {
  label: 'Free exam practice  /  English + हिंदी',
  intro: 'Find your exam, solve a past paper, or revisit questions you missed. Practice without signing in.',
  search: 'Search exam hubs',
  shortcuts: 'Quick search',
  papers: 'Previous papers',
  revise: 'Revision',
  quiz: 'Daily Quiz',
  typing: 'Typing Test',
  recent: 'Latest score',
  resume: 'Continue test',
  stats: 'Available practice',
  shifts: 'shifts',
  drills: 'chapter drills',
  mocks: 'mock tests',
  hubs: 'exam hubs',
  checking: 'Checking availability…',
  unavailable: 'Availability unavailable',
  soon: 'Coming Soon',
  live: 'Available',
  limited: 'Limited papers',
  directory: 'Find an exam by name or category. Open a hub to see its syllabus and available papers.',
};

type Entry = { href: string; name: string; date: number; score?: string };
export type Activity = { recent?: Entry; resume?: Entry };

const hubsByPrefix = [...EXAM_HUBS].sort((a, b) => b.id.length - a.id.length);
const legacyNtpcHub = EXAM_HUBS.find(hub => hub.id === 'rrb-ntpc-graduate');

export function readHomeActivity(storage: Storage, now: number): Activity {
  const activity: Activity = {};
  const resultDates = new Map<string, number>();
  const attempts: { slug: string; setSlug: string; examId: string; name: string; date: number; kind: 'full' | 'pyq_shift' | 'pyq_chapter' }[] = [];
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    const match = key?.match(/^omt:(result|attempt):([a-z0-9]+(?:-[a-z0-9]+)*)$/);
    const slug = match?.[2];
    if (!match || !key || !slug) continue;
    const matchedHub = hubsByPrefix.find(hub => slug.startsWith(hub.id + '-'));
    const exam = matchedHub ?? (slug.startsWith('rrb-ntpc-') ? legacyNtpcHub : undefined);
    if (!exam) continue;
    const prefix = matchedHub ? exam.id : 'rrb-ntpc';
    const set = slug.slice(prefix.length + 1);
    const name = exam.name + ' · ' + set.replace(/(\d{4}-\d{2}-\d{2})/g, d => d.replaceAll('-', '/')).replaceAll('-', ' ');
    if (match[1] === 'result') {
      const result = parseStoredResult(storage.getItem(key), slug);
      const date = result && Date.parse(result.savedAt);
      if (!result || !date || date > now ||
        !Number.isFinite(result.totalMarks) || result.totalMarks <= 0 || result.score > result.totalMarks) continue;
      resultDates.set(slug, Math.max(resultDates.get(slug) ?? 0, date));
      if (date > (activity.recent?.date ?? 0)) {
        activity.recent = { href: resultPath(slug), name, date, score: result.score.toFixed(2) + ' / ' + result.totalMarks };
      }
    } else {
      const saved = parseSnapshot(storage.getItem(key));
      if (!saved?.startedAt || saved.startedAt > now) continue;
      const kind = set.startsWith('chapter-') ? 'pyq_chapter' : /-shift-\d+/.test(set) || /^pyq-/.test(set) ? 'pyq_shift' : 'full';
      attempts.push({ slug, setSlug: set, examId: exam.id, name, date: saved.startedAt, kind });
    }
  }
  for (const item of attempts) {
    const completedAt = resultDates.get(item.slug) ?? 0;
    if (item.date <= completedAt || item.date <= (activity.resume?.date ?? 0)) continue;
    activity.resume = {
      href: testPath({ examSlug: item.examId, slug: item.slug, setSlug: item.setSlug, kind: item.kind }),
      name: item.name,
      date: item.date,
    };
  }
  return activity;
}
