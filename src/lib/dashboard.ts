import { weakness } from './grading';

export function rankChapters<T extends { attempted: number; wrong: number; unattempted: number }>(rows: T[]) {
  return rows.filter((row) => row.attempted >= 5).sort((a, b) => weakness(b) - weakness(a));
}

// Input is newest first. Keep the nearest earlier score for each test.
export function compareAttempts<T extends { test_id: string; score: number }>(rows: T[]) {
  const previous = new Map<string, number>();
  return rows
    .slice()
    .reverse()
    .map((row) => {
      const score = previous.get(row.test_id);
      previous.set(row.test_id, row.score);
      return { ...row, delta: score === undefined ? null : Math.round((row.score - score) * 100) / 100 };
    })
    .reverse();
}
