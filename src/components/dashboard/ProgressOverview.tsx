'use client';
import Link from 'next/link';
import type { LucideIcon } from 'lucide-react';
import { CalendarCheck2, CheckCircle2, TrendingUp, Trophy } from 'lucide-react';
import { dashboardCopy } from '@/lib/i18n';
import { profileTabHref } from '@/lib/profile';
import {
  formatSignedPercent,
  type ProgressCoverage,
  type ProgressMetrics,
  type ProgressSubject,
  type ProgressTargetExam,
  type ProgressTrendPoint,
} from '@/lib/dashboard-progress';
import type { Lang } from '@/types/domain';
import { formatCopy } from './format';
import { ScoreLineChart } from './ScoreLineChart';
import { SubjectDonut } from './SubjectDonut';

type Tile = {
  key: string;
  icon: LucideIcon;
  iconClass: string;
  value: string;
  valueClass?: string;
  label: string;
  note?: string;
};

export function ProgressOverview({
  metrics,
  trend,
  subjects,
  overall,
  targetExam,
  coverage,
  lang,
}: {
  metrics: ProgressMetrics;
  trend: readonly ProgressTrendPoint[];
  subjects: readonly ProgressSubject[];
  overall: number | null;
  targetExam: ProgressTargetExam | null;
  coverage: ProgressCoverage | null;
  lang: Lang;
}) {
  const c = dashboardCopy[lang];
  const improving = metrics.improvement !== null && metrics.improvement > 0;
  const declining = metrics.improvement !== null && metrics.improvement < 0;
  const improvementTone = improving
    ? { icon: 'bg-emerald-50 text-emerald-700', value: 'text-emerald-700' }
    : declining
      ? { icon: 'bg-rose-50 text-rose-700', value: 'text-rose-700' }
      : { icon: 'bg-slate-100 text-slate-700', value: 'text-slate-900' };
  const tiles: Tile[] = [
    {
      key: 'count',
      icon: CalendarCheck2,
      iconClass: 'bg-blue-50 text-blue-700',
      value: String(metrics.count),
      label: c.testsAttempted,
    },
    {
      key: 'avg',
      icon: CheckCircle2,
      iconClass: 'bg-emerald-50 text-emerald-700',
      value: metrics.avgAccuracy === null ? '—' : `${metrics.avgAccuracy}%`,
      label: c.avgAccuracy,
    },
    {
      key: 'best',
      icon: Trophy,
      iconClass: 'bg-amber-50 text-amber-700',
      value: metrics.bestAccuracy === null ? '—' : `${metrics.bestAccuracy}%`,
      label: c.bestAccuracy,
    },
    {
      key: 'improvement',
      icon: TrendingUp,
      iconClass: improvementTone.icon,
      value: formatSignedPercent(metrics.improvement),
      valueClass: improvementTone.value,
      label: c.improvement,
      note: c.vsFirstFive,
    },
  ];
  const percentWidth = coverage ? Math.max(0, Math.min(100, coverage.percent)) : 0;
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {tiles.map((tile) => (
          <div key={tile.key} className="site-card flex items-center gap-3 p-4">
            <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${tile.iconClass}`}>
              <tile.icon className="h-5 w-5" aria-hidden />
            </span>
            <div className="min-w-0">
              <p className={`text-2xl font-extrabold ${tile.valueClass ?? 'text-slate-900'}`}>{tile.value}</p>
              <p className="text-xs font-bold text-slate-700">{tile.label}</p>
              {tile.note && <p className="text-[11px] text-slate-600">{tile.note}</p>}
            </div>
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section className="site-card space-y-4 p-5">
          <h2 className="text-lg font-extrabold text-slate-900">{c.scoreTrendTitle}</h2>
          <ScoreLineChart points={trend} lang={lang} />
        </section>
        <section className="site-card space-y-4 p-5">
          <h2 className="text-lg font-extrabold text-slate-900">{c.subjectAccuracy}</h2>
          <SubjectDonut subjects={subjects} overall={overall} lang={lang} />
        </section>
      </div>

      <section className="site-card space-y-3 p-5">
        <h2 className="text-lg font-extrabold text-slate-900">{c.preparationProgress}</h2>
        {!targetExam ? (
          <>
            <p className="text-slate-600">{c.noTarget}</p>
            <Link
              href={profileTabHref('exam-preferences')}
              className="site-button-secondary inline-flex min-h-[44px] items-center px-4 text-sm font-bold"
            >
              {c.chooseExam}
            </Link>
          </>
        ) : coverage ? (
          <>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="font-bold text-slate-900">{targetExam.name}</p>
              <span className="text-sm font-semibold text-slate-700">{`(${coverage.percent}%)`}</span>
            </div>
            <p className="text-sm font-semibold text-slate-700">
              {formatCopy(c.ofTestsCompleted, {
                attempted: coverage.attempted,
                published: coverage.published,
              })}
            </p>
            <div
              role="progressbar"
              aria-label={c.preparationProgress}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={coverage.percent}
              className="h-2.5 overflow-hidden rounded-full bg-slate-100"
            >
              <div className="h-full rounded-full bg-[var(--status-success-fill)]" style={{ width: `${percentWidth}%` }} />
            </div>
          </>
        ) : (
          <>
            <p className="font-bold text-slate-900">{targetExam.name}</p>
            <p className="text-sm text-slate-600">{c.noCoverage}</p>
          </>
        )}
      </section>
    </div>
  );
}
