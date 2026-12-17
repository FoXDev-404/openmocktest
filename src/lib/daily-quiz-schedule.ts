export const DAILY_QUIZ_SUBJECTS = ['gk', 'reasoning', 'maths'] as const;

export type DailyQuizSubject = (typeof DAILY_QUIZ_SUBJECTS)[number];

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const MAX_SCHEDULE_DAYS = 366;

export function isIsoDate(value: string): boolean {
  if (!ISO_DATE_PATTERN.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export function addDaysIso(date: string, days: number): string {
  if (!isIsoDate(date)) throw new Error(`Invalid ISO date: ${date}`);
  if (!Number.isInteger(days)) throw new Error('days must be an integer');
  const parsed = new Date(`${date}T00:00:00.000Z`);
  parsed.setUTCDate(parsed.getUTCDate() + days);
  return parsed.toISOString().slice(0, 10);
}

export function scheduleDates(startDate: string, days: number): string[] {
  if (!isIsoDate(startDate)) throw new Error(`Invalid ISO date: ${startDate}`);
  if (!Number.isInteger(days) || days <= 0 || days > MAX_SCHEDULE_DAYS) {
    throw new Error(`days must be an integer between 1 and ${MAX_SCHEDULE_DAYS}`);
  }
  return Array.from({ length: days }, (_, index) => addDaysIso(startDate, index));
}

export function dailyQuizExternalId(pairKey: string): string {
  if (!pairKey.trim()) throw new Error('pairKey is required');
  return `daily-quiz-${pairKey}`;
}
