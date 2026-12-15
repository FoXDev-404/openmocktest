import Link from 'next/link';
import { ntpcTrackPyqAttemptPath } from '@/config/routes';

export function WeeklyBanner() {
  return (
    <section className="relative z-20 -mt-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto">
        <div className="rounded-2xl bg-white border border-slate-200/90 shadow-xl shadow-slate-900/10 p-4 sm:p-5 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3.5">
            <div className="shrink-0 w-11 h-11 rounded-xl bg-gradient-to-br from-amber-500 to-orange-500 text-white flex items-center justify-center shadow-md shadow-amber-500/25">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2.2"
                  d="M13 10V3L4 14h7v7l9-11h-7z"
                />
              </svg>
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-rose-50 text-rose-600 border border-rose-200 text-[11px] font-bold uppercase tracking-wide">
                  Featured Practice Paper
                </span>
                <span className="text-xs font-mono font-medium text-slate-500">
                  100 Qs &bull; 90 Mins &bull; English
                </span>
              </div>
              <h2 className="font-display font-bold text-slate-900 text-sm sm:text-base mt-1">
                RRB NTPC Graduate CBT-1 &mdash; 16 March 2026, Shift 1
              </h2>
            </div>
          </div>

          <div className="w-full lg:w-auto flex flex-wrap sm:flex-nowrap items-center justify-between lg:justify-end gap-3 sm:gap-4 pt-2 lg:pt-0 border-t lg:border-t-0 border-slate-100">
            <Link
              href={ntpcTrackPyqAttemptPath('graduate', 'cbt-1-16-march-2026-shift-1', 'en')}
              prefetch={false}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-blue-600 text-white text-sm font-semibold shadow-sm transition-colors whitespace-nowrap"
            >
              <span>Attempt Free Now</span>{' '}
              <span aria-hidden="true">&rarr;</span>
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
