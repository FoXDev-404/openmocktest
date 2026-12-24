'use client';
import { useState } from 'react';
import { dashboardCopy } from '@/lib/i18n';
import type { ClientAttempt } from '@/server/dashboard-pages';
import type { Lang } from '@/types/domain';

type Range = 7 | 14 | 'all';
const RANGES: Range[] = [7, 14, 'all'];

export function ScoreTrend({ attempts, lang }: { attempts: readonly ClientAttempt[]; lang: Lang }) {
  const c = dashboardCopy[lang];
  const [range, setRange] = useState<Range>(7);
  const sample = (range === 'all' ? attempts : attempts.slice(0, range)).slice().reverse();
  const dayFormat = new Intl.DateTimeFormat(lang === 'hi' ? 'hi-IN' : 'en-IN', {
    day: 'numeric',
    month: 'short',
    timeZone: 'Asia/Kolkata',
  });
  const average = sample.length
    ? Math.round((sample.reduce((sum, attempt) => sum + attempt.accuracy, 0) / sample.length) * 10) / 10
    : null;
  const titleOf = (attempt: ClientAttempt) =>
    lang === 'hi' ? attempt.mock_tests.title_hi : attempt.mock_tests.title_en;
  return (
    <section className="site-card space-y-4 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900">{c.performance}</h2>
          <p className="text-sm text-slate-600">
            {range === 'all' ? c.all : `${c.last} ${range}`} {c.tests}
            {average !== null && ` · ${c.average} ${average}%`}
          </p>
        </div>
        <div
          role="group"
          aria-label={c.performance}
          className="flex gap-1 rounded-xl bg-slate-100 p-1"
        >
          {RANGES.map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setRange(value)}
              aria-pressed={range === value}
              className={
                range === value
                  ? 'inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg bg-white px-2 text-sm font-bold text-[var(--site-brand)] shadow-sm'
                  : 'inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg px-2 text-sm font-bold text-slate-600 hover:text-slate-900'
              }
            >
              {value === 'all' ? c.all : value}
            </button>
          ))}
        </div>
      </div>
      {sample.length === 0 ? (
        <p className="py-6 text-slate-600">{c.empty}</p>
      ) : (
        <div className="flex gap-2">
          <div
            aria-hidden
            className="flex h-36 shrink-0 flex-col justify-between text-right text-[10px] font-semibold text-slate-500"
          >
            {[100, 75, 50, 25, 0].map((tick) => (
              <span key={tick}>{tick}%</span>
            ))}
          </div>
          <div className="min-w-0 flex-1 overflow-x-auto pb-1">
            <div className="relative h-36 min-w-full">
              <div aria-hidden className="pointer-events-none absolute inset-0 flex flex-col justify-between">
                {[0, 1, 2, 3, 4].map((line) => (
                  <div key={line} className="h-px w-full bg-slate-100" />
                ))}
              </div>
              <div role="list" className="relative flex h-full items-end gap-1.5 pt-4 sm:gap-2">
                {sample.map((attempt, index) => {
                  const percent = Math.max(0, Math.min(100, (100 * attempt.score) / attempt.mock_tests.total_marks));
                  const newest = index === sample.length - 1;
                  return (
                    <div
                      key={attempt.id}
                      role="listitem"
                      aria-label={`${titleOf(attempt)}: ${Math.round(percent)}% · ${dayFormat.format(new Date(attempt.submitted_at))}`}
                      className="flex h-full min-w-[2rem] flex-1 items-end"
                    >
                      <div className="relative w-full" style={{ height: `${Math.max(3, percent)}%` }}>
                        <span
                          aria-hidden
                          className="absolute -top-4 left-1/2 -translate-x-1/2 text-[10px] font-bold text-slate-700 sm:text-xs"
                        >
                          {Math.round(percent)}%
                        </span>
                        <div
                          aria-hidden
                          className={
                            newest
                              ? 'h-full w-full rounded-t-md bg-blue-600'
                              : 'h-full w-full rounded-t-md bg-[var(--chart-bar-muted)]'
                          }
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
            <div aria-hidden className="mt-1 flex gap-1.5 sm:gap-2">
              {sample.map((attempt) => (
                <span
                  key={attempt.id}
                  className="min-w-[2rem] flex-1 whitespace-nowrap text-center text-[10px] text-slate-600 sm:text-xs"
                >
                  {dayFormat.format(new Date(attempt.submitted_at))}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
