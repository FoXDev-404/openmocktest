const IST_FORMAT = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Kolkata',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export function istDate(iso: string): string {
  return IST_FORMAT.format(new Date(iso));
}

function dayBefore(date: string): string {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() - 1);
  return value.toISOString().slice(0, 10);
}

function dayAfter(date: string): string {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + 1);
  return value.toISOString().slice(0, 10);
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

export function studyStreak(dates: readonly string[], todayIso: string): number {
  const days = new Set(dates);
  const today = istDate(todayIso);
  let cursor = days.has(today) ? today : days.has(dayBefore(today)) ? dayBefore(today) : null;
  let streak = 0;
  while (cursor && days.has(cursor)) {
    streak += 1;
    cursor = dayBefore(cursor);
  }
  return streak;
}

export function bestStreak(dates: readonly string[]): number {
  const days = [...new Set(dates)].sort();
  let best = 0;
  let run = 0;
  let previous: string | null = null;
  for (const day of days) {
    run = previous && dayAfter(previous) === day ? run + 1 : 1;
    best = Math.max(best, run);
    previous = day;
  }
  return best;
}

export function averageAccuracy(values: readonly number[], limit: number): number | null {
  const sample = values.slice(0, limit);
  if (sample.length === 0) return null;
  return round1(sample.reduce((sum, value) => sum + value, 0) / sample.length);
}

export type SubjectInput = { sectionCode: string; right: number; attempted: number };
export type SubjectRow = SubjectInput & { accuracy: number };

export function subjectAccuracy(rows: readonly SubjectInput[]): SubjectRow[] {
  const totals = new Map<string, { right: number; attempted: number }>();
  for (const row of rows) {
    const current = totals.get(row.sectionCode) ?? { right: 0, attempted: 0 };
    current.right += row.right;
    current.attempted += row.attempted;
    totals.set(row.sectionCode, current);
  }
  return [...totals.entries()]
    .filter(([, totalsRow]) => totalsRow.attempted > 0)
    .map(([sectionCode, totalsRow]) => ({
      sectionCode,
      right: totalsRow.right,
      attempted: totalsRow.attempted,
      accuracy: round1((100 * totalsRow.right) / totalsRow.attempted),
    }));
}

export function baseTestSlug(slug: string): string {
  return slug.replace(/-(en|hi)$/, '');
}

export function publicExamSlug(examSlug: string, testSlug: string): string {
  if (examSlug !== 'rrb-ntpc') return examSlug;
  return testSlug.includes('-undergraduate-') ? 'rrb-ntpc-undergraduate' : 'rrb-ntpc-graduate';
}

export function coveragePercent(attempted: readonly string[], published: number): number | null {
  if (published <= 0) return null;
  const distinct = new Set(attempted.map(baseTestSlug)).size;
  return Math.round((100 * distinct) / published);
}
