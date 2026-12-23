'use client';
import Link from 'next/link';
import { dashboardCopy } from '@/lib/i18n';
import {
  progressTabHref,
  type PaceBucket,
  type ProgressCoverage,
  type ProgressMetrics,
  type ProgressSubject,
  type ProgressTargetExam,
  type ProgressTab,
  type ProgressTrendPoint,
  type TimeAttempt,
  type TimeSummary,
} from '@/lib/dashboard-progress';
import type { HistoryPagination } from '@/lib/dashboard-cursor';
import type { ClientAttempt } from '@/server/dashboard-pages';
import type { Lang } from '@/types/domain';
import { AttemptsTable } from './AttemptsTable';
import { ProgressOverview } from './ProgressOverview';
import { ProgressSubjects, type ProgressChapterRow } from './ProgressSubjects';
import { ProgressTimeAnalysis } from './ProgressTimeAnalysis';

export type ProgressViewData =
  | {
      tab: 'overview';
      metrics: ProgressMetrics;
      trend: readonly ProgressTrendPoint[];
      subjects: readonly ProgressSubject[];
      overall: number | null;
      targetExam: ProgressTargetExam | null;
      coverage: ProgressCoverage | null;
    }
  | {
      tab: 'subject-wise';
      subjects: readonly ProgressSubject[];
      chapters: readonly ProgressChapterRow[];
    }
  | { tab: 'test-history'; attempts: readonly ClientAttempt[]; pagination?: HistoryPagination }
  | {
      tab: 'time-analysis';
      summary: TimeSummary;
      perAttempt: readonly TimeAttempt[];
      pace: readonly PaceBucket[];
    };

export function Progress({ data, lang }: { data: ProgressViewData; lang: Lang }) {
  const c = dashboardCopy[lang];
  const tabs: { tab: ProgressTab; label: string }[] = [
    { tab: 'overview', label: c.overview },
    { tab: 'subject-wise', label: c.subjectWise },
    { tab: 'test-history', label: c.testHistory },
    { tab: 'time-analysis', label: c.timeAnalysis },
  ];
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 sm:text-3xl">{c.progressTitle}</h1>
        <p className="mt-1 text-slate-600">{c.progressIntro}</p>
      </div>
      <nav aria-label={c.progressTabs} className="overflow-x-auto border-b border-slate-200">
        <div className="flex min-w-max">
          {tabs.map((item) => {
            const active = item.tab === data.tab;
            return (
              <Link
                key={item.tab}
                href={progressTabHref(item.tab)}
                aria-current={active ? 'page' : undefined}
                className={
                  active
                    ? 'inline-flex min-h-[44px] items-center border-b-2 border-blue-600 px-4 text-sm font-bold text-[var(--site-brand)]'
                    : 'inline-flex min-h-[44px] items-center border-b-2 border-transparent px-4 text-sm font-semibold text-slate-600 hover:text-slate-900'
                }
              >
                {item.label}
              </Link>
            );
          })}
        </div>
      </nav>
      {data.tab === 'overview' && (
        <ProgressOverview
          metrics={data.metrics}
          trend={data.trend}
          subjects={data.subjects}
          overall={data.overall}
          targetExam={data.targetExam}
          coverage={data.coverage}
          lang={lang}
        />
      )}
      {data.tab === 'subject-wise' && (
        <ProgressSubjects subjects={data.subjects} chapters={data.chapters} lang={lang} />
      )}
      {data.tab === 'test-history' && (
        <AttemptsTable
          attempts={data.attempts}
          lang={lang}
          title={null}
          pagination={data.pagination}
        />
      )}
      {data.tab === 'time-analysis' && (
        <ProgressTimeAnalysis
          summary={data.summary}
          perAttempt={data.perAttempt}
          pace={data.pace}
          lang={lang}
        />
      )}
    </div>
  );
}
