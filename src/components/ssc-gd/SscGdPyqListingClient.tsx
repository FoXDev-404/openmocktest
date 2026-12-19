'use client';

import Link from 'next/link';
import { useState } from 'react';
import { GraduatePageChrome } from '@/components/graduate/GraduatePageChrome';
import { SscGdPaperRow } from '@/components/ssc-gd/SscGdPaperRow';
import { ROUTES } from '@/config/routes';
import { formatIsoDateLabelShort } from '@/lib/ntpc-graduate';
import { paginatePyqs, paginationModel } from '@/lib/pyq-listing';
import { getSscGdHubCopy } from '@/lib/ssc-gd-copy';
import {
  filterSscGdShifts,
  sscGdShiftNumbers,
  sscGdYears,
  type SscGdCompletenessFilter,
  type SscGdShiftItem,
} from '@/lib/ssc-gd-hub';
import type { Lang } from '@/types/domain';

const initialFilters = {
  year: 'all',
  shiftNumber: 'all' as number | 'all',
  completeness: 'all' as SscGdCompletenessFilter,
  query: '',
};

export function SscGdPyqListingClient({ shifts }: { shifts: SscGdShiftItem[] }) {
  const [lang, setLang] = useState<Lang>('en');
  const [filters, setFilters] = useState(initialFilters);
  const [pageNumber, setPageNumber] = useState(1);
  const c = getSscGdHubCopy(lang);
  const l = c.listing;
  const shiftsFound = filterSscGdShifts(shifts, filters);
  const page = paginatePyqs(shiftsFound, pageNumber);
  const range = l.showingRange
    .replace('{start}', String(page.rangeStart))
    .replace('{end}', String(page.rangeEnd))
    .replace('{total}', String(shiftsFound.length));

  function updateFilters(next: typeof initialFilters) {
    setFilters(next);
    setPageNumber(1);
  }

  return (
    <GraduatePageChrome lang={lang} onLanguageChange={setLang} hubHref={ROUTES.sscGd} footerExamCategory="ssc">
      <nav className="grad-breadcrumb" aria-label={l.paperColumn}>
        <Link href={ROUTES.sscGd}>{l.backToHub}</Link>
        <span aria-current="page">{l.pyqListHeading}</span>
      </nav>
      <header className="grad-card p-5 sm:p-6">
        <p className="grad-authority">{c.authority}</p>
        <h1 className="grad-hero-title mt-1">{l.pyqListHeading}</h1>
        <p className="mt-1.5 text-sm text-[var(--study-muted)]">{l.pyqListSub}</p>
      </header>
      <section className="grad-card grad-section p-4 sm:p-5" aria-label={l.pyqListHeading}>
        <div className="grad-filter-grid">
          <label className="grad-filter-box">
            <span className="grad-filter-label">{l.filterYear}</span>
            <select className="grad-filter-select" value={filters.year}
              onChange={(event) => updateFilters({ ...filters, year: event.target.value })}>
              <option value="all">{l.allYears}</option>
              {sscGdYears(shifts).map((year) => <option key={year}>{year}</option>)}
            </select>
          </label>
          <label className="grad-filter-box">
            <span className="grad-filter-label">{l.filterShift}</span>
            <select className="grad-filter-select" value={filters.shiftNumber}
              onChange={(event) => updateFilters({
                ...filters,
                shiftNumber: event.target.value === 'all' ? 'all' : Number(event.target.value),
              })}>
              <option value="all">{l.allShifts}</option>
              {sscGdShiftNumbers(shifts).map((shift) => <option key={shift}>{shift}</option>)}
            </select>
          </label>
          <label className="grad-filter-box">
            <span className="grad-filter-label">{l.filterCompleteness}</span>
            <select className="grad-filter-select" value={filters.completeness}
              onChange={(event) => {
                const value = event.target.value;
                updateFilters({
                  ...filters,
                  completeness:
                    value === 'en80' || value === 'hi80' || value === 'both80' ? value : 'all',
                });
              }}>
              <option value="all">{c.pyqTabAll}</option>
              <option value="en80">{c.pyqTabEn80}</option>
              <option value="hi80">{c.pyqTabHi80}</option>
              <option value="both80">{c.pyqTabBoth80}</option>
            </select>
          </label>
          <label className="grad-filter-box">
            <span className="grad-filter-label">{l.searchLabel}</span>
            <input type="search" className="grad-filter-select" value={filters.query}
              placeholder={l.searchPlaceholder}
              onChange={(event) => updateFilters({ ...filters, query: event.target.value })} />
          </label>
        </div>
        <div className="mt-4 space-y-3">
          {page.items.map((item) => (
            <div key={item.baseSlug}>
              <p className="px-3 pb-1 text-xs text-[var(--study-muted)]">
                {l.pyqRowLabel.replace('{year}', item.year)} · <time dateTime={item.dateIso}>
                  {formatIsoDateLabelShort(item.dateIso, lang)}
                </time>
              </p>
              <SscGdPaperRow item={item} pageLang={lang} listing />
            </div>
          ))}
          {page.items.length === 0 && (
            <div className="grad-pyq-empty">
              <p>{l.emptyResults}</p>
              <button type="button" className="grad-page-btn min-h-[44px]" onClick={() => updateFilters(initialFilters)}>
                {l.clearFilters}
              </button>
            </div>
          )}
        </div>
        <div className="grad-pyq-footer">
          <p role="status">{range}</p>
          {page.totalPages > 1 && (
            <nav className="flex flex-wrap items-center gap-1" aria-label={l.paginationLabel}>
              <button type="button" className="grad-page-btn min-h-[44px]" disabled={page.page === 1}
                onClick={() => setPageNumber(page.page - 1)}>
                {l.previousPage}
              </button>
              {paginationModel(page.page, page.totalPages).map((token, index) => token === 'ellipsis' ? (
                <span key={`gap-${index}`} aria-hidden="true">…</span>
              ) : (
                <button key={token} type="button" className="grad-page-btn min-h-[44px] min-w-[44px]"
                  aria-current={token === page.page ? 'page' : undefined}
                  aria-label={l.pageLabel.replace('{page}', String(token))}
                  onClick={() => setPageNumber(token)}>
                  {token}
                </button>
              ))}
              <button type="button" className="grad-page-btn min-h-[44px]" disabled={page.page === page.totalPages}
                onClick={() => setPageNumber(page.page + 1)}>
                {l.nextPage}
              </button>
            </nav>
          )}
        </div>
      </section>
    </GraduatePageChrome>
  );
}
