'use client';

import { usePractice } from './usePractice';
import { practiceCopy } from '@/lib/i18n';
import Link from 'next/link';
import { useMemo } from 'react';
import { EXAM_HUBS } from '@/config/exams';
import type { ExamCategory, ExamHub } from '@/types/domain';

export type CategoryFilter = 'all' | ExamCategory;

type ExamExplorerProps = {
  query: string;
  onQueryChange: (value: string) => void;
  category: CategoryFilter;
  onCategoryChange: (value: CategoryFilter) => void;
};

const CATEGORY_FILTERS: readonly { value: CategoryFilter; label: string }[] = [
  { value: 'all', label: 'All Exams' },
  { value: 'ssc', label: 'SSC' },
  { value: 'railways', label: 'Railways' },
  { value: 'police', label: 'Police & State' },
  { value: 'banking', label: 'Banking' },
];

function matchesCategory(exam: ExamHub, category: CategoryFilter): boolean {
  return category === 'all' || exam.category === category;
}

export function ExamExplorer({ query, onQueryChange, category, onCategoryChange }: ExamExplorerProps) {
  const { data } = usePractice();
  function countLabel(exam: ExamHub) {
    if (!data) return null;
    const entry = data.counts[exam.id];
    if (entry?.mocks) return `${entry.mocks} ${practiceCopy.mocks}`;
    if (entry?.pyqs) return `${entry.pyqs} PYQs`;
    return 'Coming Soon';
  }
  const filteredExams = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return EXAM_HUBS.filter((exam) => {
      if (!matchesCategory(exam, category)) return false;
      if (!needle) return true;
      return (
        exam.name.toLowerCase().includes(needle) ||
        exam.subtitle.toLowerCase().includes(needle) ||
        exam.categoryLabel.toLowerCase().includes(needle) ||
        exam.keywords.toLowerCase().includes(needle)
      );
    });
  }, [category, query]);

  const featuredMatches = filteredExams.filter((exam) => exam.featured);
  const moreMatches = filteredExams.filter((exam) => !exam.featured);

  return (
    <section id="exams" className="scroll-mt-20 py-16 sm:py-20 bg-subtle-grid-light">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header + Filter Bar */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-9">
          <div>
            <span className="inline-block text-xs font-bold uppercase tracking-widest text-blue-600 mb-2">
              Exam Hub Explorer
            </span>
            <h2 className="font-display font-extrabold text-3xl sm:text-4xl text-slate-900 tracking-tight">
              Choose Your Target Exam
            </h2>
            <p className="text-slate-600 mt-2 text-sm sm:text-base max-w-2xl">
              Every hub packs full-length CBT mocks, shift-wise previous year papers, and chapter-wise
              performance reports.
            </p>
          </div>

          {/* Synced Search Box */}
          <div className="relative w-full lg:w-72">
            <svg
              className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="M21 21l-4.35-4.35m0 0A7.5 7.5 0 105.1 5.1a7.5 7.5 0 0011.55 11.55z"
              />
            </svg>
            <input
              id="hubSearchInput"
              type="text"
              placeholder="Filter 16 exams..."
              autoComplete="off"
              className="w-full pl-10 pr-9 py-2.5 rounded-xl bg-white border border-slate-200 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 text-sm text-slate-900 placeholder-slate-500 outline-none shadow-sm transition-all"
              aria-label="Filter exam hubs"
              value={query}
              onChange={(event) => onQueryChange(event.target.value)}
            />
            <button
              id="clearHubSearchBtn"
              type="button"
              className={`${query ? '' : 'hidden '}absolute right-1.5 top-1/2 -translate-y-1/2 p-1.5 max-sm:min-h-[44px] max-sm:min-w-[44px] max-sm:inline-flex max-sm:items-center max-sm:justify-center text-slate-600 hover:text-slate-800`}
              aria-label="Clear filter"
              onClick={() => onQueryChange('')}
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        {/* Category Filter Pills */}
        <div className="flex flex-wrap items-center gap-2 mb-8" role="tablist" aria-label="Exam Categories">
          {CATEGORY_FILTERS.map((filter) => {
            const count = EXAM_HUBS.filter((exam) => matchesCategory(exam, filter.value)).length;
            const isActive = category === filter.value;
            const classes = isActive
              ? 'cat-pill px-4 py-2 max-sm:min-h-[44px] rounded-xl text-xs sm:text-sm font-semibold transition-all border bg-slate-900 text-white border-slate-900 shadow-sm'
              : 'cat-pill px-4 py-2 max-sm:min-h-[44px] rounded-xl text-xs sm:text-sm font-semibold transition-all border bg-white text-slate-600 border-slate-200 hover:border-slate-300 hover:text-slate-900';
            return (
              <button
                key={filter.value}
                type="button"
                data-category={filter.value}
                className={classes}
                onClick={() => onCategoryChange(filter.value)}
              >
                {filter.label} <span className="ml-1 font-mono opacity-80">({count})</span>
              </button>
            );
          })}
        </div>

        {/* 8 Primary Featured Exam Cards Grid */}
        <div
          id="featuredExamsGrid"
          className={`${featuredMatches.length === 0 ? 'hidden ' : ''}grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5`}
        >
          {featuredMatches.map((exam) => (
            <Link
              key={exam.id}
              href={exam.url}
              prefetch={false}
              className="exam-card group relative rounded-2xl bg-white border border-slate-200/90 p-5 flex flex-col justify-between shadow-sm"
            >
              <div>
                <div className="flex items-start justify-between gap-2 mb-4">
                  <div
                    className={`w-11 h-11 rounded-xl bg-gradient-to-br ${exam.badgeBg} text-white font-display font-extrabold text-sm flex items-center justify-center shadow-md`}
                  >
                    {exam.monogram}
                  </div>{' '}
                  {data && !data.counts[exam.id]?.mocks && !data.counts[exam.id]?.pyqs ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-slate-600 text-[11px] font-semibold">
                      Coming Soon
                    </span>
                  ) : exam.trending ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-bold">
                      Trending
                    </span>
                  ) : (
                    <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[11px] font-semibold">
                      {exam.categoryLabel}
                    </span>
                  )}
                </div>{' '}
                <h3 className="font-display font-bold text-slate-900 text-lg group-hover:text-blue-600 transition-colors">
                  {exam.name}
                </h3>{' '}
                <p className="text-slate-500 text-xs sm:text-sm mt-1">{exam.subtitle}</p>
              </div>{' '}
              <div className="mt-5 pt-3.5 border-t border-slate-100 flex items-center justify-between text-xs">
                <div className="flex items-center gap-1.5">
                  {countLabel(exam) && (
                    <span className="font-mono font-semibold text-slate-700">{countLabel(exam)}</span>
                  )}
                  {Boolean(data?.counts[exam.id]?.pyqs) && (
                    <>
                      {countLabel(exam) && (
                        <>
                          {' '}
                          <span className="text-slate-300">&bull;</span>{' '}
                        </>
                      )}
                      <span className="text-emerald-600 font-semibold">{exam.pyqTag}</span>
                    </>
                  )}
                </div>{' '}
                <span className="font-semibold text-blue-600 opacity-80 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all">
                  Explore &rarr;
                </span>
              </div>
            </Link>
          ))}
        </div>

        {/* More Exam Hubs Strip (Remaining 8 Exams) */}
        <div
          id="moreExamsWrapper"
          className={`${moreMatches.length === 0 ? 'hidden ' : ''}mt-10 pt-8 border-t border-slate-200/80`}
        >
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display font-bold text-base sm:text-lg text-slate-900">More Exam Hubs</h3>
            <span className="text-xs font-medium text-slate-500">All 100% Free &bull; Instant Start</span>
          </div>
          <div id="moreExamsGrid" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {moreMatches.map((exam) => (
              <Link
                key={exam.id}
                href={exam.url}
                prefetch={false}
                className="exam-card group rounded-xl bg-white border border-slate-200/90 px-4 py-3.5 flex items-center justify-between gap-3 shadow-sm"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-9 h-9 rounded-lg bg-gradient-to-br ${exam.badgeBg} text-white font-display font-bold text-xs flex items-center justify-center shrink-0`}
                  >
                    {exam.monogram}
                  </div>{' '}
                  <div className="min-w-0">
                    <div className="font-display font-bold text-sm text-slate-900 group-hover:text-blue-600 truncate transition-colors">
                      {exam.name}
                    </div>{' '}
                    <div className="text-[11px] text-slate-500 truncate">
                      {countLabel(exam) && countLabel(exam) + ' • '}
                      {exam.subtitle}
                    </div>
                  </div>
                </div>
                <svg
                  className="w-4 h-4 text-slate-400 group-hover:text-blue-600 group-hover:translate-x-0.5 shrink-0 transition-all"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" d="M9 5l7 7-7 7" />
                </svg>
              </Link>
            ))}
          </div>
        </div>

        {/* Clean Empty State */}
        <div
          id="examsEmptyState"
          className={`${filteredExams.length === 0 ? '' : 'hidden '}text-center py-14 px-6 bg-white rounded-2xl border border-slate-200 shadow-sm`}
        >
          <div className="w-12 h-12 mx-auto rounded-2xl bg-slate-100 text-slate-500 flex items-center justify-center mb-3">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="M21 21l-4.35-4.35m0 0A7.5 7.5 0 105.1 5.1a7.5 7.5 0 0011.55 11.55z"
              />
            </svg>
          </div>
          <h3 className="font-display font-bold text-slate-900 text-lg">No matching exam hubs found</h3>
          <p className="text-slate-500 text-sm mt-1">
            Try searching for SSC GD, RRB NTPC, UP Police, or reset your filters.
          </p>
          <button
            id="resetAllFiltersBtn"
            type="button"
            className="mt-4 px-4 py-2 site-button text-sm font-semibold transition-colors"
            onClick={() => {
              onCategoryChange('all');
              onQueryChange('');
            }}
          >
            Reset Filters
          </button>
        </div>
      </div>
    </section>
  );
}
