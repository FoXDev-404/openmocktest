'use client';
import Link from 'next/link';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { DataTable } from '@/components/AccessibleTable';
import type { HistoryPagination } from '@/lib/dashboard-cursor';
import { dashboardCopy } from '@/lib/i18n';
import type { ClientAttempt } from '@/server/dashboard-pages';
import type { Lang } from '@/types/domain';

type Props = {
  attempts: readonly ClientAttempt[];
  lang: Lang;
  viewAllHref?: string;
  title?: string | null;
  pagination?: HistoryPagination;
};

export function AttemptsTable({ attempts, lang, viewAllHref, title, pagination }: Props) {
  const c = dashboardCopy[lang];
  const dateFormat = new Intl.DateTimeFormat(lang === 'hi' ? 'hi-IN' : 'en-IN', {
    dateStyle: 'medium',
    timeZone: 'Asia/Kolkata',
  });
  const scoreLabel = (attempt: ClientAttempt) => `${attempt.score} / ${attempt.mock_tests.total_marks}`;
  const titleOf = (attempt: ClientAttempt) =>
    lang === 'hi' ? attempt.mock_tests.title_hi : attempt.mock_tests.title_en;
  if (attempts.length === 0) {
    return <p className="site-card p-5 text-slate-600">{c.empty}</p>;
  }
  return (
    <section className="site-card overflow-hidden">
      {(title !== null || viewAllHref) && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
          {title !== null && (
            <h2 className="text-lg font-extrabold text-slate-900">{title ?? c.recentTests}</h2>
          )}
          {viewAllHref && (
            <Link
              href={viewAllHref}
              className="inline-flex min-h-[44px] items-center gap-1 text-sm font-bold text-[var(--site-brand)] hover:underline"
            >
              {c.viewAll}
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          )}
        </div>
      )}
      <DataTable
        caption={title ?? c.recentTests}
        captionVisuallyHidden
        className="hidden w-full text-sm md:table"
      >
        <thead>
          <tr className="border-b border-slate-100 text-left text-xs font-bold uppercase tracking-wide text-slate-600">
            <th scope="col" className="px-5 py-3">
              {c.test}
            </th>
            <th scope="col" className="px-5 py-3">
              {c.date}
            </th>
            <th scope="col" className="px-5 py-3">
              {c.score}
            </th>
            <th scope="col" className="px-5 py-3 text-right">
              <span className="sr-only">{c.viewResult}</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {attempts.map((attempt) => (
            <tr key={attempt.id} className="hover:bg-slate-50">
              <th scope="row" className="px-5 py-4 text-left font-normal">
                <Link
                  href={attempt.resultHref}
                  className="font-bold text-slate-900 hover:text-[var(--site-brand)]"
                >
                  {titleOf(attempt)}
                </Link>
                {attempt.delta !== null && (
                  <p
                    className={
                      attempt.delta < 0 ? 'text-xs font-semibold text-rose-700' : 'text-xs font-semibold text-emerald-700'
                    }
                  >
                    {attempt.delta > 0 ? '+' : ''}
                    {Math.round(attempt.delta * 10) / 10} {c.deltaShort}
                  </p>
                )}
              </th>
              <td className="whitespace-nowrap px-5 py-4 text-slate-600">
                <time dateTime={attempt.submitted_at}>{dateFormat.format(new Date(attempt.submitted_at))}</time>
              </td>
              <td className="px-5 py-4">
                <div className="flex items-center gap-2 whitespace-nowrap">
                  <strong className="text-slate-900">{scoreLabel(attempt)}</strong>
                  <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-bold text-emerald-700">
                    {Math.round(attempt.accuracy)}%
                  </span>
                </div>
              </td>
              <td className="px-5 py-4 text-right">
                <Link
                  href={attempt.resultHref}
                  aria-label={`${c.viewResult}: ${titleOf(attempt)}`}
                  className="inline-grid h-11 w-11 place-items-center rounded-xl text-[var(--site-brand)] hover:bg-blue-50"
                >
                  <ArrowRight className="h-5 w-5" aria-hidden />
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </DataTable>
      <ul className="divide-y divide-slate-100 md:hidden">
        {attempts.map((attempt) => (
          <li key={attempt.id} className="px-5 py-4">
            <Link href={attempt.resultHref} className="block space-y-1 hover:text-[var(--site-brand)]">
              <p className="font-bold text-slate-900">{titleOf(attempt)}</p>
              <p className="text-sm text-slate-600">
                <time dateTime={attempt.submitted_at}>{dateFormat.format(new Date(attempt.submitted_at))}</time>
              </p>
              <p className="flex flex-wrap items-center gap-2">
                <strong className="text-slate-900">{scoreLabel(attempt)}</strong>
                <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-bold text-emerald-700">
                  {Math.round(attempt.accuracy)}% {c.accuracyShort}
                </span>
              </p>
            </Link>
          </li>
        ))}
      </ul>
      {pagination && (pagination.prevHref || pagination.nextHref) && (
        <nav
          aria-label={c.testHistory}
          className="flex items-center justify-between gap-3 border-t border-slate-100 px-5 py-3"
        >
          {pagination.prevHref ? (
            <Link
              href={pagination.prevHref}
              className="site-button-secondary inline-flex min-h-[44px] items-center gap-1.5 px-3 text-sm font-bold"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden />
              {c.previousPage}
            </Link>
          ) : (
            <span
              aria-disabled="true"
              className="inline-flex min-h-[44px] cursor-not-allowed items-center gap-1.5 rounded-xl border border-slate-200 px-3 text-sm font-bold text-slate-400"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden />
              {c.previousPage}
            </span>
          )}
          {pagination.nextHref ? (
            <Link
              href={pagination.nextHref}
              className="site-button-secondary inline-flex min-h-[44px] items-center gap-1.5 px-3 text-sm font-bold"
            >
              {c.nextPage}
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          ) : (
            <span
              aria-disabled="true"
              className="inline-flex min-h-[44px] cursor-not-allowed items-center gap-1.5 rounded-xl border border-slate-200 px-3 text-sm font-bold text-slate-400"
            >
              {c.nextPage}
              <ArrowRight className="h-4 w-4" aria-hidden />
            </span>
          )}
        </nav>
      )}
    </section>
  );
}
