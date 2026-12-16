import { ROUTES } from '@/config/routes';
import type { Lang } from '@/types/domain';

export const PROGRESS_TABS = ['overview', 'subject-wise', 'test-history', 'time-analysis'] as const;
export type ProgressTab = (typeof PROGRESS_TABS)[number];

export type ProgressSubject = {
  code: string;
  nameEn: string | null;
  nameHi: string | null;
  right: number;
  attempted: number;
  accuracy: number;
};

export type ProgressTrendPoint = {
  id: string;
  accuracy: number;
  titleEn: string;
  titleHi: string;
  submittedAt: string;
};

export type ProgressMetrics = {
  count: number;
  avgAccuracy: number | null;
  bestAccuracy: number | null;
  improvement: number | null;
};

export type ProgressCoverage = { attempted: number; published: number; percent: number };
export type ProgressTargetExam = { slug: string; name: string };

export type TimeSummary = {
  totalTimeSec: number;
  avgPerTestSec: number | null;
  avgPerQuestionSec: number | null;
  totalQuestions: number;
};

export type TimeAttempt = {
  id: string;
  titleEn: string;
  titleHi: string;
  submittedAt: string;
  timeTakenSec: number;
  questionCount: number;
  avgSecPerQuestion: number | null;
};

export const PACE_BUCKET_KEYS = ['under30', 'thirtyToSixty', 'sixtyToNinety', 'overNinety'] as const;
export type PaceBucketKey = (typeof PACE_BUCKET_KEYS)[number];
export type PaceBucket = { key: PaceBucketKey; count: number };

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function mean(values: readonly number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

export function resolveProgressTab(value: string | string[] | undefined | null): ProgressTab {
  const candidate = Array.isArray(value) ? value[0] : value;
  if (candidate && (PROGRESS_TABS as readonly string[]).includes(candidate)) return candidate as ProgressTab;
  return 'overview';
}

export function progressTabHref(tab: ProgressTab): string {
  return tab === 'overview' ? ROUTES.dashboardProgress : `${ROUTES.dashboardProgress}?tab=${tab}`;
}

export function accuracyImprovement(chronologicalAccuracies: readonly number[]): number | null {
  const n = chronologicalAccuracies.length;
  if (n < 2) return null;
  const baselineCount = Math.min(5, n - 1);
  const recentCount = Math.min(5, n - baselineCount);
  const baseline = mean(chronologicalAccuracies.slice(0, baselineCount));
  const recent = mean(chronologicalAccuracies.slice(n - recentCount));
  return round1(recent - baseline);
}

export function overallAccuracy(rows: readonly { right: number; attempted: number }[]): number | null {
  const totals = rows.reduce(
    (sum, row) => ({ right: sum.right + row.right, attempted: sum.attempted + row.attempted }),
    { right: 0, attempted: 0 },
  );
  if (totals.attempted <= 0) return null;
  return round1((100 * totals.right) / totals.attempted);
}

export function formatSignedPercent(value: number | null): string {
  if (value === null) return '—';
  const rounded = round1(value);
  if (rounded === 0) return '0%';
  const magnitude = Math.abs(rounded);
  const text = Number.isInteger(magnitude) ? String(magnitude) : magnitude.toFixed(1);
  return `${rounded > 0 ? '+' : '-'}${text}%`;
}

export function paceBuckets(seconds: readonly number[]): PaceBucket[] {
  const counts: Record<PaceBucketKey, number> = {
    under30: 0,
    thirtyToSixty: 0,
    sixtyToNinety: 0,
    overNinety: 0,
  };
  for (const value of seconds) {
    if (value < 30) counts.under30 += 1;
    else if (value < 60) counts.thirtyToSixty += 1;
    else if (value < 90) counts.sixtyToNinety += 1;
    else if (value >= 90) counts.overNinety += 1;
  }
  return PACE_BUCKET_KEYS.map((key) => ({ key, count: counts[key] }));
}

export function formatDuration(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds <= 0) return '0s';
  const total = Math.round(totalSeconds);
  if (total < 60) return `${total}s`;
  if (total < 3600) {
    const minutes = Math.floor(total / 60);
    const seconds = total % 60;
    return seconds ? `${minutes}m ${seconds}s` : `${minutes}m`;
  }
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  return minutes ? `${hours}h ${minutes}m` : `${hours}h`;
}

export function localizedSubjectName(
  subject: Pick<ProgressSubject, 'code' | 'nameEn' | 'nameHi'>,
  lang: Lang,
  sectionFallback: string,
): string {
  const primary = lang === 'hi' ? subject.nameHi ?? subject.nameEn : subject.nameEn ?? subject.nameHi;
  return primary ?? `${sectionFallback} ${subject.code}`;
}
