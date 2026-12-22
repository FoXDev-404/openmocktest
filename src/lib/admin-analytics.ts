import { z } from 'zod';
import { addDaysIso } from './daily-quiz-schedule';
import { istDate } from './dashboard-metrics';

export const ranges = [7, 30, 90] as const;
export const analyticsRange = z.literal(ranges);
export type RangeDays = typeof ranges[number];

export function analyticsWindow(days: RangeDays, now: Date) {
  const asOf = now.toISOString();
  const today = istDate(asOf);
  const first = addDaysIso(today, 1 - days);
  return { first, today, asOf, since: first + 'T00:00:00+05:30' };
}

export type UsageDay = { day: string; attempts: number; students: number; registrations: number };

export function dailyCsv(rows: UsageDay[]) {
  return [
    'Date (IST),Saved attempts,Distinct students with saved attempts,New student accounts',
    ...rows.map(row => [row.day, row.attempts, row.students, row.registrations].join(',')),
  ].join('\r\n') + '\r\n';
}
