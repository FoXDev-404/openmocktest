'use client';
import { useState } from 'react';
import { hubCopy as c } from '@/lib/i18n';
import { TestCard, group } from './TestCard';
import type { CatalogTest } from '@/server/catalog';

function isUndergraduatePyq(test: CatalogTest) {
  return test.kind === 'pyq_shift' && test.slug.startsWith('rrb-ntpc-undergraduate-');
}

function matchesFilter(test: CatalogTest, filter: string) {
  return filter === 'undergraduate' ? isUndergraduatePyq(test) : filter === 'all' || group(test) === filter;
}

export function Explorer({ tests }: { tests: CatalogTest[] }) {
  const [query, setQuery] = useState(''),
    [filter, setFilter] = useState('all');
  const shown = tests.filter(
    (test) =>
      matchesFilter(test, filter) &&
      [test.titleEn, test.titleHi, test.slug].some((value) =>
        value.toLowerCase().includes(query.trim().toLowerCase()),
      ),
  );
  const count = (key: string) => tests.filter((test) => matchesFilter(test, key)).length;
  const undergraduateCount = count('undergraduate');
  return (
    <section id="mock-explorer" className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 scroll-mt-20">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <span className="inline-flex rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
            {c.zeroOtpFreePractice}
          </span>
          <h2 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            {undergraduateCount ? c.freeRrbNtpcMocksShift : c.freeRrbNtpcGraduateMocksShift}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative w-full sm:w-64">
            <input
              id="test-search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              type="text"
              aria-label="Search mock, shift, or subject"
              placeholder="Search mock, shift, or subject..."
              className="w-full rounded-xl border border-slate-200 bg-white py-2.5 px-3.5 text-xs text-slate-800 outline-none focus:border-blue-500"
            />
          </div>
          <span
            id="prog-summary"
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-xs font-bold text-emerald-700"
          >
            {shown.length} / {tests.length}
          </span>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap gap-2" role="tablist">
        <button
          type="button"
          data-filter="all"
          onClick={() => setFilter('all')}
          aria-pressed={filter === 'all'}
          className={
            filter === 'all'
              ? 'tfilter-btn rounded-xl bg-navy-800 px-4 py-2 max-sm:min-h-[44px] text-xs font-bold text-white'
              : 'tfilter-btn rounded-xl border border-slate-200 bg-white px-4 py-2 max-sm:min-h-[44px] text-xs font-bold text-slate-600'
          }
        >
          {c.filters.all} ({count('all')})
        </button>
        <button
          type="button"
          data-filter="cbt1"
          onClick={() => setFilter('cbt1')}
          aria-pressed={filter === 'cbt1'}
          className={
            filter === 'cbt1'
              ? 'tfilter-btn rounded-xl bg-navy-800 px-4 py-2 max-sm:min-h-[44px] text-xs font-bold text-white'
              : 'tfilter-btn rounded-xl border border-slate-200 bg-white px-4 py-2 max-sm:min-h-[44px] text-xs font-bold text-slate-600'
          }
        >
          {c.filters.cbt1} ({count('cbt1')})
        </button>
        <button
          type="button"
          data-filter="cbt2"
          onClick={() => setFilter('cbt2')}
          aria-pressed={filter === 'cbt2'}
          className={
            filter === 'cbt2'
              ? 'tfilter-btn rounded-xl bg-navy-800 px-4 py-2 max-sm:min-h-[44px] text-xs font-bold text-white'
              : 'tfilter-btn rounded-xl border border-slate-200 bg-white px-4 py-2 max-sm:min-h-[44px] text-xs font-bold text-slate-600'
          }
        >
          {c.filters.cbt2} ({count('cbt2')})
        </button>
        <button
          type="button"
          data-filter="pyq"
          onClick={() => setFilter('pyq')}
          aria-pressed={filter === 'pyq'}
          className={
            filter === 'pyq'
              ? 'tfilter-btn rounded-xl bg-navy-800 px-4 py-2 max-sm:min-h-[44px] text-xs font-bold text-white'
              : 'tfilter-btn rounded-xl border border-slate-200 bg-white px-4 py-2 max-sm:min-h-[44px] text-xs font-bold text-slate-600'
          }
        >
          {c.filters.pyq} ({count('pyq')})
        </button>
        {undergraduateCount > 0 && (
          <button
            type="button"
            data-filter="undergraduate"
            onClick={() => setFilter('undergraduate')}
            aria-pressed={filter === 'undergraduate'}
            className={filter === 'undergraduate'
              ? 'tfilter-btn rounded-xl bg-navy-800 px-4 py-2 max-sm:min-h-[44px] text-xs font-bold text-white'
              : 'tfilter-btn rounded-xl border border-slate-200 bg-white px-4 py-2 max-sm:min-h-[44px] text-xs font-bold text-slate-600'}
          >
            {c.undergraduatePyqs} ({undergraduateCount})
          </button>
        )}
        <button
          type="button"
          data-filter="sectional"
          onClick={() => setFilter('sectional')}
          aria-pressed={filter === 'sectional'}
          className={
            filter === 'sectional'
              ? 'tfilter-btn rounded-xl bg-navy-800 px-4 py-2 max-sm:min-h-[44px] text-xs font-bold text-white'
              : 'tfilter-btn rounded-xl border border-slate-200 bg-white px-4 py-2 max-sm:min-h-[44px] text-xs font-bold text-slate-600'
          }
        >
          {c.filters.sectional} ({count('sectional')})
        </button>
      </div>

      <div id="tests-grid" className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {shown.map((test) => (
          <TestCard test={test} key={test.slug} />
        ))}
        {!shown.length && <p>{c.noTests}</p>}
      </div>
    </section>
  );
}
