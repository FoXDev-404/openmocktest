'use client';
import type { LucideIcon } from 'lucide-react';
import { Clock, ListChecks, Timer } from 'lucide-react';
import { dashboardCopy } from '@/lib/i18n';
import {
  formatDuration,
  type PaceBucket,
  type TimeAttempt,
  type TimeSummary,
} from '@/lib/dashboard-progress';
import type { Lang } from '@/types/domain';
import { formatCopy } from './format';

function clampWidth(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, value));
}

export function ProgressTimeAnalysis({
  summary,
  perAttempt,
  pace,
  lang,
}: {
  summary: TimeSummary;
  perAttempt: readonly TimeAttempt[];
  pace: readonly PaceBucket[];
  lang: Lang;
}) {
  const c = dashboardCopy[lang];
  if (perAttempt.length === 0) {
    return <p className="site-card p-5 text-slate-600">{c.empty}</p>;
  }
  const dateFormat = new Intl.DateTimeFormat(lang === 'hi' ? 'hi-IN' : 'en-IN', {
    dateStyle: 'medium',
    timeZone: 'Asia/Kolkata',
  });
  const tiles: { key: string; icon: LucideIcon; iconClass: string; label: string; value: string }[] = [
    {
      key: 'total',
      icon: Clock,
      iconClass: 'bg-blue-50 text-blue-700',
      label: c.totalTime,
      value: formatDuration(summary.totalTimeSec),
    },
    {
      key: 'avgTest',
      icon: Timer,
      iconClass: 'bg-emerald-50 text-emerald-700',
      label: c.avgPerTest,
      value: summary.avgPerTestSec === null ? '—' : formatDuration(summary.avgPerTestSec),
    },
    {
      key: 'avgQuestion',
      icon: ListChecks,
      iconClass: 'bg-amber-50 text-amber-700',
      label: c.avgPerQuestion,
      value: summary.avgPerQuestionSec === null ? '—' : formatDuration(summary.avgPerQuestionSec),
    },
  ];
  const attempts = perAttempt.slice(0, 10);
  const maxTime = attempts.reduce(
    (max, attempt) => Math.max(max, Number.isFinite(attempt.timeTakenSec) ? attempt.timeTakenSec : 0),
    0,
  );
  const paceTotal = pace.reduce((sum, bucket) => sum + bucket.count, 0);
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        {tiles.map((tile) => (
          <div key={tile.key} className="site-card flex items-center gap-3 p-4">
            <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${tile.iconClass}`}>
              <tile.icon className="h-5 w-5" aria-hidden />
            </span>
            <div className="min-w-0">
              <p className="text-2xl font-extrabold text-slate-900">{tile.value}</p>
              <p className="text-xs font-bold text-slate-700">{tile.label}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <section className="site-card space-y-4 p-5">
          <h2 className="text-lg font-extrabold text-slate-900">{c.timePerTest}</h2>
          <ul className="divide-y divide-slate-100">
            {attempts.map((attempt) => {
              const title =
                lang === 'hi'
                  ? attempt.titleHi || attempt.titleEn
                  : attempt.titleEn || attempt.titleHi;
              const barWidth = maxTime > 0 ? clampWidth((100 * attempt.timeTakenSec) / maxTime) : 0;
              const avgLabel =
                attempt.avgSecPerQuestion === null
                  ? '—'
                  : formatCopy(c.avgSecondsPerQuestion, {
                      duration: formatDuration(attempt.avgSecPerQuestion),
                    });
              return (
                <li key={attempt.id} className="space-y-2 py-3 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <p className="font-bold text-slate-900">{title}</p>
                    <p className="text-sm font-semibold text-slate-700">
                      {formatDuration(attempt.timeTakenSec)}
                    </p>
                  </div>
                  <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600">
                    <time dateTime={attempt.submittedAt}>{dateFormat.format(new Date(attempt.submittedAt))}</time>
                    <span aria-hidden="true">·</span>
                    <span>{formatCopy(c.questionsCount, { n: attempt.questionCount })}</span>
                    <span aria-hidden="true">·</span>
                    <span>{avgLabel}</span>
                  </p>
                  <div aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-slate-100">
                    <div className="h-full rounded-full bg-blue-600" style={{ width: `${barWidth}%` }} />
                  </div>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="site-card space-y-4 p-5">
          <h2 className="text-lg font-extrabold text-slate-900">{c.questionPace}</h2>
          {summary.totalQuestions === 0 ? (
            <p className="text-slate-600">{c.noPaceData}</p>
          ) : (
            <ul className="space-y-4">
              {pace.map((bucket) => {
                const share = paceTotal > 0 ? (100 * bucket.count) / paceTotal : 0;
                return (
                  <li key={bucket.key} className="space-y-1.5">
                    <div className="flex items-baseline justify-between gap-3 text-sm">
                      <span className="font-semibold text-slate-800">{c[bucket.key]}</span>
                      <span className="font-extrabold text-slate-900">
                        {`${bucket.count} (${Math.round(share)}%)`}
                      </span>
                    </div>
                    <div
                      role="progressbar"
                      aria-label={c[bucket.key]}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={Math.round(share)}
                      className="h-2 overflow-hidden rounded-full bg-slate-100"
                    >
                      <div className="h-full rounded-full bg-blue-600" style={{ width: `${clampWidth(share)}%` }} />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
