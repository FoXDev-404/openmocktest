'use client';

import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Search,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { formatCopy } from '@/components/dashboard/format';
import {
  ntpcTrackHubPath,
  ntpcTrackPyqDetailPath,
  ntpcTrackPyqListPath,
  resultPath,
} from '@/config/routes';
import { formatMarkNumber } from '@/lib/cbt';
import {
  availableLanguages,
  filterGraduateShifts,
  formatIsoDateLabelShort,
  getNtpcHubCopy,
  resolveDirectLaunchHref,
  type GraduateShiftItem,
  type GraduateStatusFilter,
  type NtpcTrack,
} from '@/lib/ntpc-graduate';
import { paginatePyqs, paginationModel } from '@/lib/pyq-listing';
import { readPaperProgress, unattempted, type PaperProgress } from '@/lib/pyq-progress';
import type { CatalogTest } from '@/server/catalog';
import type { Lang } from '@/types/domain';

type Props = {
  track: NtpcTrack;
  shifts: GraduateShiftItem[];
  years: string[];
  lang: Lang;
};

export function PyqListingClient({ track, shifts, years, lang }: Props) {
  const router = useRouter();
  const c = getNtpcHubCopy(track, lang);
  const l = c.listing;
  const hubHref = ntpcTrackHubPath(track);

  const [year, setYear] = useState<string>('all');
  const [shiftNum, setShiftNum] = useState<number | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<GraduateStatusFilter>('all');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [statusMap, setStatusMap] = useState<
    Record<string, 'not_started' | 'in_progress' | 'completed'>
  >({});

  const examOptions: ReadonlyArray<{ value: NtpcTrack; label: string }> = [
    { value: 'graduate', label: getNtpcHubCopy('graduate', lang).heroTitle },
    { value: 'undergraduate', label: getNtpcHubCopy('undergraduate', lang).heroTitle },
  ];

  const shiftNumbers = useMemo(
    () => [...new Set(shifts.map((item) => item.shiftNumber))].sort((a, b) => a - b),
    [shifts],
  );

  useEffect(() => {
    const map: Record<string, 'not_started' | 'in_progress' | 'completed'> = {};
    const now = Date.now();
    for (const item of shifts) {
      const states = [item.enTest, item.hiTest]
        .filter((test): test is NonNullable<typeof test> => Boolean(test))
        .map((test) => readPaperProgress(test, now).status);
      if (states.includes('completed')) map[item.baseSlug] = 'completed';
      else if (states.includes('active')) map[item.baseSlug] = 'in_progress';
      else map[item.baseSlug] = 'not_started';
    }
    setStatusMap(map);
  }, [shifts]);

  const filteredShifts = useMemo(() => {
    const base = filterGraduateShifts(shifts, { year, shiftNumber: shiftNum, query });
    if (statusFilter === 'all') return base;
    return base.filter((item) => (statusMap[item.baseSlug] ?? 'not_started') === statusFilter);
  }, [shifts, year, shiftNum, query, statusFilter, statusMap]);

  const pageData = useMemo(() => paginatePyqs(filteredShifts, page), [filteredShifts, page]);
  const tokens = paginationModel(pageData.page, pageData.totalPages);

  function resetFilters() {
    setYear('all');
    setShiftNum('all');
    setStatusFilter('all');
    setQuery('');
    setPage(1);
  }

  return (
    <>
      <header className="grad-card p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="grad-authority">{c.authority}</p>
            <h1 className="grad-hero-title mt-1">{l.pyqListHeading}</h1>
            <p className="mt-1.5 max-w-3xl text-sm text-[var(--study-muted)]">{l.pyqListSub}</p>
          </div>
          <Link
            href={hubHref}
            prefetch={false}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[var(--study-line)] bg-[var(--study-bg)] px-3.5 py-2 text-xs font-bold text-[var(--study-ink)] hover:border-[var(--study-link)]"
          >
            <ArrowLeft size={14} aria-hidden="true" />
            <span>{l.backToHub}</span>
          </Link>
        </div>
      </header>

      <section className="grad-card grad-section p-4 sm:p-5" aria-label={l.pyqListHeading}>
        <div className="grad-filter-grid">
          <label className="grad-filter-box">
            <span className="grad-filter-label">{l.filterExam}:</span>
            <select
              aria-label={l.filterExam}
              value={track}
              onChange={(event) => {
                const next: NtpcTrack =
                  event.target.value === 'undergraduate' ? 'undergraduate' : 'graduate';
                if (next !== track) router.push(ntpcTrackPyqListPath(next));
              }}
              className="grad-filter-select"
            >
              {examOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>

          <label className="grad-filter-box">
            <span className="grad-filter-label">{l.filterYear}:</span>
            <select
              aria-label={l.filterYear}
              value={year}
              onChange={(event) => {
                setYear(event.target.value);
                setPage(1);
              }}
              className="grad-filter-select"
            >
              <option value="all">{c.allYears}</option>
              {years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </label>

          <label className="grad-filter-box">
            <span className="grad-filter-label">{l.shiftPrefix}:</span>
            <select
              aria-label={l.shiftPrefix}
              value={String(shiftNum)}
              onChange={(event) => {
                setShiftNum(event.target.value === 'all' ? 'all' : Number(event.target.value));
                setPage(1);
              }}
              className="grad-filter-select"
            >
              <option value="all">{l.allShifts}</option>
              {shiftNumbers.map((n) => (
                <option key={n} value={n}>
                  {l.shiftPrefix} {n}
                </option>
              ))}
            </select>
          </label>

          <label className="grad-filter-box">
            <span className="grad-filter-label">{l.filterStatus}:</span>
            <select
              aria-label={l.filterStatus}
              value={statusFilter}
              onChange={(event) => {
                setStatusFilter(event.target.value as GraduateStatusFilter);
                setPage(1);
              }}
              className="grad-filter-select"
            >
              <option value="all">{l.statusAll}</option>
              <option value="not_started">{l.statusNotStarted}</option>
              <option value="in_progress">{l.statusInProgress}</option>
              <option value="completed">{l.statusCompleted}</option>
            </select>
          </label>
        </div>

        <div className="mt-3 flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="relative min-w-0 flex-1">
            <Search
              size={15}
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--study-muted)]"
            />
            <input
              type="search"
              aria-label={l.searchPlaceholder}
              placeholder={l.searchPlaceholder}
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setPage(1);
              }}
              className="grad-select grad-search-input w-full"
            />
          </div>
          <button type="button" onClick={resetFilters} className="grad-reset-btn">
            {l.resetFilters}
          </button>
        </div>
      </section>

      <section className="grad-card grad-pyq-card grad-section">
        {pageData.items.length > 0 ? (
          <>
            <div className="grad-pyq-table-scroll">
              <table className="grad-pyq-table">
                <caption className="sr-only">{l.pyqListHeading}</caption>
                <thead>
                  <tr>
                    <th scope="col">{l.colExamYear}</th>
                    <th scope="col">{l.colDate}</th>
                    <th scope="col">{l.shiftPrefix}</th>
                    <th scope="col">{l.colQuestions}</th>
                    <th scope="col">{l.colAction}</th>
                  </tr>
                </thead>
                <tbody>
                  {pageData.items.map((item) => (
                    <PyqTableRow key={item.baseSlug} item={item} pageLang={lang} />
                  ))}
                </tbody>
              </table>
            </div>

            <div className="grad-pyq-footer">
              <p
                className="text-xs font-semibold text-[var(--study-muted)] tabular"
                aria-live="polite"
              >
                {formatCopy(l.showingRange, {
                  start: pageData.rangeStart,
                  end: pageData.rangeEnd,
                  total: filteredShifts.length,
                })}
              </p>
              <nav className="grad-pagination" aria-label={l.paginationLabel}>
                {pageData.page > 1 ? (
                  <button
                    type="button"
                    className="grad-page-btn"
                    aria-label={l.prevPage}
                    onClick={() => setPage(pageData.page - 1)}
                  >
                    <ChevronLeft size={15} aria-hidden="true" />
                  </button>
                ) : null}
                {tokens.map((token, index) =>
                  token === 'ellipsis' ? (
                    <span key={`ellipsis-${index}`} className="grad-page-ellipsis" aria-hidden="true">
                      …
                    </span>
                  ) : (
                    <button
                      key={token}
                      type="button"
                      className="grad-page-btn"
                      aria-label={formatCopy(l.goToPage, { page: token })}
                      aria-current={token === pageData.page ? 'page' : undefined}
                      onClick={() => setPage(token)}
                    >
                      {token}
                    </button>
                  ),
                )}
                <button
                  type="button"
                  className="grad-page-btn"
                  aria-label={l.nextPage}
                  disabled={pageData.page >= pageData.totalPages}
                  onClick={() => setPage(Math.min(pageData.page + 1, pageData.totalPages))}
                >
                  <ChevronRight size={15} aria-hidden="true" />
                </button>
              </nav>
            </div>
          </>
        ) : (
          <div className="grad-pyq-empty">
            <p className="text-sm font-bold text-[var(--study-ink)]">{l.noMatchingPyq}</p>
            <button type="button" onClick={resetFilters} className="grad-reset-btn mt-3">
              {l.resetFilters}
            </button>
          </div>
        )}
      </section>
    </>
  );
}

function PyqTableRow({ item, pageLang }: { item: GraduateShiftItem; pageLang: Lang }) {
  const c = getNtpcHubCopy(item.track, pageLang);
  const l = c.listing;
  const langs = availableLanguages(item);
  const [selectedLang, setSelectedLang] = useState<Lang>(langs.en ? 'en' : 'hi');
  const [progress, setProgress] = useState<PaperProgress>(unattempted);

  const activeTest: CatalogTest | null =
    selectedLang === 'hi' ? (item.hiTest ?? item.enTest) : (item.enTest ?? item.hiTest);

  useEffect(() => {
    if (!activeTest) {
      setProgress(unattempted);
      return;
    }
    try {
      setProgress(readPaperProgress(activeTest, Date.now()));
    } catch {
      setProgress(unattempted);
    }
  }, [activeTest]);

  const title = pageLang === 'hi' ? item.titleHi : item.titleEn;
  const detailHref = ntpcTrackPyqDetailPath(item.track, item.baseSlug);
  const launchHref = resolveDirectLaunchHref(item, selectedLang) ?? detailHref;
  const actionLabel = progress.status === 'active' ? c.resumeBtn : c.attemptBtn;
  const rowLabel = formatCopy(l.pyqRowLabel, { year: item.year });

  return (
    <tr className="grad-pyq-row" data-paper-slug={item.baseSlug}>
      <th scope="row" className="grad-pyq-exam-cell" data-label={l.colExamYear}>
        <Link href={detailHref} prefetch={false} className="grad-pyq-paper-link">
          {rowLabel}
        </Link>
      </th>
      <td data-label={l.colDate} className="grad-pyq-nowrap">
        <time dateTime={item.dateIso}>{formatIsoDateLabelShort(item.dateIso, pageLang)}</time>
      </td>
      <td data-label={l.shiftPrefix} className="grad-pyq-nowrap">
        {l.shiftPrefix} {item.shiftNumber}
      </td>
      <td data-label={l.colQuestions} className="grad-pyq-nowrap tabular">
        {item.totalQuestions}
      </td>
      <td data-label={l.colAction} className="grad-pyq-action-cell">
        <div className="grad-pyq-action">
          {progress.status === 'completed' && activeTest ? (
            <Link
              href={resultPath(activeTest.slug)}
              prefetch={false}
              className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700 hover:underline"
            >
              <CheckCircle2 size={12} aria-hidden="true" />
              {progress.score !== undefined
                ? `${formatMarkNumber(progress.score)}/${item.totalMarks}`
                : l.attemptedBadge}
            </Link>
          ) : progress.status === 'active' ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-800">
              <Clock size={12} aria-hidden="true" />
              {l.inProgressBadge}
            </span>
          ) : null}

          <div
            className="grad-lang-seg"
            role="group"
            aria-label={
              pageLang === 'hi'
                ? `${title} परीक्षा भाषा चुनें`
                : `Select exam language for ${title}`
            }
          >
            <button
              type="button"
              className="grad-lang-opt"
              aria-pressed={selectedLang === 'en'}
              disabled={!langs.en}
              onClick={() => setSelectedLang('en')}
            >
              {c.langEn}
            </button>
            <button
              type="button"
              className="grad-lang-opt"
              aria-pressed={selectedLang === 'hi'}
              disabled={!langs.hi}
              onClick={() => setSelectedLang('hi')}
            >
              {c.langHi}
            </button>
          </div>

          <Link
            href={launchHref}
            prefetch={false}
            className="grad-launch-btn"
            aria-label={`${actionLabel} ${title} (${selectedLang === 'hi' ? c.langHi : c.langEn})`}
          >
            <span>{actionLabel}</span>
            <ArrowRight size={15} aria-hidden="true" />
          </Link>
        </div>
      </td>
    </tr>
  );
}
