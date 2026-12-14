'use client';
import { useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { testPath } from '@/config/routes';
import { hubCopy as c } from '@/lib/i18n';
import { TestCard, group } from './TestCard';
import type { CatalogTest } from '@/server/catalog';

const PAGE_SIZE = 12;
const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;

type LevelFilter = 'all' | 'graduate' | 'undergraduate';
type LangFilter = 'all' | 'en' | 'hi';

type ShiftGroup = {
  baseSlug: string;
  level: 'graduate' | 'undergraduate';
  dateIso: string;
  dateLabel: string;
  shiftNum: number;
  title: string;
  en?: CatalogTest;
  hi?: CatalogTest;
};

function isUndergraduatePyq(test: CatalogTest) {
  return test.kind === 'pyq_shift' && test.slug.startsWith('rrb-ntpc-undergraduate-');
}

function matchesFilter(test: CatalogTest, filter: string) {
  return filter === 'undergraduate' ? isUndergraduatePyq(test) : filter === 'all' || group(test) === filter;
}

function formatShiftDate(dateIso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateIso);
  if (!match) return dateIso;
  const year = match[1];
  const monthIdx = Number(match[2]) - 1;
  const day = Number(match[3]);
  const monthName = MONTH_NAMES[monthIdx];
  if (!monthName) return dateIso;
  return `${day} ${monthName} ${year}`;
}

function cleanShiftTitle(test: CatalogTest): string {
  return test.titleEn.replace(/\s*[-–—]\s*(English|हिंदी|Hindi)$/i, '').trim();
}

function parseShiftGroups(tests: CatalogTest[]): ShiftGroup[] {
  const map = new Map<string, ShiftGroup>();
  for (const test of tests) {
    if (test.kind !== 'pyq_shift') continue;
    const baseSlug = test.slug.replace(/-(en|hi)$/i, '');
    const isHi = /-hi$/i.test(test.slug);
    const isEn = /-en$/i.test(test.slug);
    const level: 'graduate' | 'undergraduate' = baseSlug.includes('undergraduate-')
      ? 'undergraduate'
      : 'graduate';
    const dateIso = /(\d{4}-\d{2}-\d{2})/.exec(baseSlug)?.[1] ?? '';
    const dateLabel = dateIso ? formatShiftDate(dateIso) : '';
    const shiftStr = /shift-(\d+)/i.exec(baseSlug)?.[1];
    const shiftNum = shiftStr ? Number(shiftStr) : 99;
    const fallbackTitle = cleanShiftTitle(test);
    const title = dateLabel && shiftStr ? `${dateLabel} • Shift ${shiftStr}` : fallbackTitle;

    let entry = map.get(baseSlug);
    if (!entry) {
      entry = {
        baseSlug,
        level,
        dateIso,
        dateLabel,
        shiftNum,
        title,
      };
      map.set(baseSlug, entry);
    }
    if (isHi) entry.hi = test;
    else if (isEn) entry.en = test;
    else if (!entry.en) entry.en = test;
  }

  return Array.from(map.values()).sort((a, b) => {
    const dateDiff = b.dateIso.localeCompare(a.dateIso);
    if (dateDiff !== 0) return dateDiff;
    const shiftDiff = a.shiftNum - b.shiftNum;
    if (shiftDiff !== 0) return shiftDiff;
    return a.baseSlug.localeCompare(b.baseSlug);
  });
}

export function Explorer({ tests }: { tests: CatalogTest[] }) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [level, setLevel] = useState<LevelFilter>('all');
  const [langFilter, setLangFilter] = useState<LangFilter>('all');
  const [dateFilter, setDateFilter] = useState('all');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const levelRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const hydratedRef = useRef(false);

  const isGroupedShiftMode = useMemo(
    () =>
      tests.length > 24 &&
      tests.some((test) => test.kind === 'pyq_shift' && /-(en|hi)$/i.test(test.slug)),
    [tests],
  );

  const nonShiftTests = useMemo(
    () => tests.filter((test) => test.kind !== 'pyq_shift'),
    [tests],
  );
  const shiftGroups = useMemo(
    () => (isGroupedShiftMode ? parseShiftGroups(tests) : []),
    [isGroupedShiftMode, tests],
  );

  const hasMocks = tests.some((test) => group(test) === 'cbt1' || group(test) === 'cbt2');
  const count = (key: string) => tests.filter((test) => matchesFilter(test, key)).length;
  const undergraduateCount = count('undergraduate');

  const uniqueDates = useMemo(() => {
    const counts = new Map<string, { iso: string; label: string; count: number }>();
    for (const item of shiftGroups) {
      if (!item.dateIso) continue;
      if (level !== 'all' && item.level !== level) continue;
      const prev = counts.get(item.dateIso);
      if (prev) prev.count += 1;
      else counts.set(item.dateIso, { iso: item.dateIso, label: item.dateLabel, count: 1 });
    }
    return Array.from(counts.values()).sort((a, b) => b.iso.localeCompare(a.iso));
  }, [shiftGroups, level]);

  useEffect(() => {
    if (!isGroupedShiftMode) return;
    const params = new URLSearchParams(window.location.search);
    const paramLevel = params.get('level');
    const paramLang = params.get('lang');
    const paramDate = params.get('date');
    const paramQ = params.get('q');
    if (paramLevel === 'graduate' || paramLevel === 'undergraduate') setLevel(paramLevel);
    if (paramLang === 'en' || paramLang === 'hi') setLangFilter(paramLang);
    if (paramDate && /^\d{4}-\d{2}-\d{2}$/.test(paramDate)) setDateFilter(paramDate);
    if (paramQ) setQuery(paramQ);
    hydratedRef.current = true;
  }, [isGroupedShiftMode]);

  useEffect(() => {
    if (!isGroupedShiftMode || !hydratedRef.current) return;
    const url = new URL(window.location.href);
    if (level === 'all') url.searchParams.delete('level');
    else url.searchParams.set('level', level);
    if (langFilter === 'all') url.searchParams.delete('lang');
    else url.searchParams.set('lang', langFilter);
    if (dateFilter === 'all') url.searchParams.delete('date');
    else url.searchParams.set('date', dateFilter);
    const trimmed = query.trim();
    if (!trimmed) url.searchParams.delete('q');
    else url.searchParams.set('q', trimmed);
    window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash);
  }, [isGroupedShiftMode, level, langFilter, dateFilter, query]);

  const legacyFilterTabs = useMemo(() => {
    const countBy = (key: string) => tests.filter((test) => matchesFilter(test, key)).length;
    const cbt1Count = countBy('cbt1');
    const cbt2Count = countBy('cbt2');
    const pyqCount = countBy('pyq');
    const sectionalCount = countBy('sectional');
    const items: { key: string; label: string; count: number }[] = [
      { key: 'all', label: c.filters.all, count: tests.length },
    ];
    if (cbt1Count > 0) items.push({ key: 'cbt1', label: c.filters.cbt1, count: cbt1Count });
    if (cbt2Count > 0) items.push({ key: 'cbt2', label: c.filters.cbt2, count: cbt2Count });
    if (pyqCount > 0) items.push({ key: 'pyq', label: c.filters.pyq, count: pyqCount });
    if (undergraduateCount > 0 && !isGroupedShiftMode) {
      items.push({ key: 'undergraduate', label: c.undergraduatePyqs, count: undergraduateCount });
    }
    if (sectionalCount > 0) {
      items.push({ key: 'sectional', label: c.filters.sectional, count: sectionalCount });
    }
    return items;
  }, [tests, undergraduateCount, isGroupedShiftMode]);

  const graduateShiftCount = useMemo(
    () => shiftGroups.filter((item) => item.level === 'graduate').length,
    [shiftGroups],
  );
  const ugShiftCount = useMemo(
    () => shiftGroups.filter((item) => item.level === 'undergraduate').length,
    [shiftGroups],
  );
  const levelTabs = useMemo(
    () => [
      { key: 'all' as const, label: 'All Shifts', count: shiftGroups.length },
      ...(graduateShiftCount > 0
        ? [{ key: 'graduate' as const, label: 'Graduate 2026', count: graduateShiftCount }]
        : []),
      ...(ugShiftCount > 0
        ? [{ key: 'undergraduate' as const, label: 'Undergraduate 2025', count: ugShiftCount }]
        : []),
    ],
    [shiftGroups.length, graduateShiftCount, ugShiftCount],
  );

  const filteredShiftGroups = useMemo(() => {
    if (!isGroupedShiftMode) return [];
    const needle = query.trim().toLowerCase();
    return shiftGroups.filter((item) => {
      if (level !== 'all' && item.level !== level) return false;
      if (dateFilter !== 'all' && item.dateIso !== dateFilter) return false;
      if (langFilter === 'en' && !item.en) return false;
      if (langFilter === 'hi' && !item.hi) return false;
      if (!needle) return true;
      const haystack = [
        item.title,
        item.dateIso,
        item.dateLabel,
        item.level,
        item.en?.titleEn ?? '',
        item.hi?.titleHi ?? '',
        item.baseSlug,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(needle);
    });
  }, [isGroupedShiftMode, shiftGroups, level, dateFilter, langFilter, query]);

  const legacyShown = useMemo(() => {
    if (isGroupedShiftMode && (nonShiftTests.length === 0 || filter === 'pyq')) return [];
    const pool = isGroupedShiftMode ? nonShiftTests : tests;
    const needle = query.trim().toLowerCase();
    return pool.filter(
      (test) =>
        matchesFilter(test, filter) &&
        [test.titleEn, test.titleHi, test.slug].some((value) => value.toLowerCase().includes(needle)),
    );
  }, [isGroupedShiftMode, nonShiftTests, tests, filter, query]);

  const showShiftCards = isGroupedShiftMode && (nonShiftTests.length === 0 || filter === 'pyq' || filter === 'all');
  const visibleShifts = filteredShiftGroups.slice(0, visibleCount);
  const hasMoreShifts = filteredShiftGroups.length > visibleCount;

  function handleTabKeyDown(
    event: ReactKeyboardEvent<HTMLButtonElement>,
    index: number,
    total: number,
    refs: React.MutableRefObject<(HTMLButtonElement | null)[]>,
    onSelect: (idx: number) => void,
  ) {
    let nextIndex: number | null = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % total;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + total) % total;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = total - 1;
    if (nextIndex === null) return;
    event.preventDefault();
    onSelect(nextIndex);
    refs.current[nextIndex]?.focus();
  }

  const sectionHeading = !hasMocks
    ? undergraduateCount > 0
      ? 'RRB NTPC Shift-Wise Previous Year Papers'
      : 'RRB NTPC Graduate 2026 Shift-Wise PYQs'
    : undergraduateCount
      ? c.freeRrbNtpcMocksShift
      : c.freeRrbNtpcGraduateMocksShift;

  return (
    <section id="mock-explorer" className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 scroll-mt-20">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <span className="inline-flex rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
            {c.zeroOtpFreePractice}
          </span>
          <h2 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            {sectionHeading}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative w-full sm:w-64">
            <input
              id="test-search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setVisibleCount(PAGE_SIZE);
              }}
              type="text"
              aria-label="Search shift, date, or level"
              placeholder={isGroupedShiftMode ? 'Search date, shift, or level...' : 'Search mock, shift, or subject...'}
              className="w-full rounded-xl border border-slate-200 bg-white py-2.5 px-3.5 text-xs text-slate-800 outline-none focus:border-blue-500"
            />
          </div>
          <span
            id="prog-summary"
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-xs font-bold text-emerald-700"
          >
            {isGroupedShiftMode && nonShiftTests.length === 0
              ? `${filteredShiftGroups.length} / ${shiftGroups.length} shifts`
              : `${legacyShown.length} / ${tests.length}`}
          </span>
        </div>
      </div>

      {(!isGroupedShiftMode || nonShiftTests.length > 0) && (
        <div className="mt-5 flex flex-wrap gap-2" role="tablist" aria-label="Test categories">
          {legacyFilterTabs.map((item, idx) => (
            <button
              key={item.key}
              ref={(el) => {
                tabRefs.current[idx] = el;
              }}
              type="button"
              role="tab"
              data-filter={item.key}
              onClick={() => setFilter(item.key)}
              onKeyDown={(event) =>
                handleTabKeyDown(event, idx, legacyFilterTabs.length, tabRefs, (nextIdx) => {
                  const target = legacyFilterTabs[nextIdx];
                  if (target) setFilter(target.key);
                })
              }
              aria-selected={filter === item.key}
              tabIndex={filter === item.key ? 0 : -1}
              className={
                filter === item.key
                  ? 'tfilter-btn rounded-xl bg-navy-800 px-4 py-2 max-sm:min-h-[44px] text-xs font-bold text-white'
                  : 'tfilter-btn rounded-xl border border-slate-200 bg-white px-4 py-2 max-sm:min-h-[44px] text-xs font-bold text-slate-600'
              }
            >
              {item.label} ({item.count})
            </button>
          ))}
        </div>
      )}

      {showShiftCards && (
        <div className="mt-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap gap-2" role="tablist" aria-label="RRB NTPC exam level">
            {levelTabs.map((item, idx) => (
              <button
                key={item.key}
                ref={(el) => {
                  levelRefs.current[idx] = el;
                }}
                type="button"
                role="tab"
                data-level-filter={item.key}
                onClick={() => {
                  setLevel(item.key);
                  setDateFilter('all');
                  setVisibleCount(PAGE_SIZE);
                }}
                onKeyDown={(event) =>
                  handleTabKeyDown(event, idx, levelTabs.length, levelRefs, (nextIdx) => {
                    const target = levelTabs[nextIdx];
                    if (target) {
                      setLevel(target.key);
                      setDateFilter('all');
                      setVisibleCount(PAGE_SIZE);
                    }
                  })
                }
                aria-selected={level === item.key}
                tabIndex={level === item.key ? 0 : -1}
                className={
                  level === item.key
                    ? 'tfilter-btn rounded-xl bg-navy-800 px-4 py-2 max-sm:min-h-[44px] text-xs font-bold text-white'
                    : 'tfilter-btn rounded-xl border border-slate-200 bg-white px-4 py-2 max-sm:min-h-[44px] text-xs font-bold text-slate-600'
                }
              >
                {item.label} ({item.count})
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1" role="group" aria-label="Filter by paper language">
              {(
                [
                  { key: 'all', label: 'EN & हिंदी' },
                  { key: 'en', label: 'English' },
                  { key: 'hi', label: 'हिंदी' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  data-lang-filter={opt.key}
                  aria-pressed={langFilter === opt.key}
                  onClick={() => {
                    setLangFilter(opt.key);
                    setVisibleCount(PAGE_SIZE);
                  }}
                  className={
                    langFilter === opt.key
                      ? 'rounded-lg bg-navy-800 px-3 py-1.5 max-sm:min-h-[44px] text-xs font-bold text-white'
                      : 'rounded-lg px-3 py-1.5 max-sm:min-h-[44px] text-xs font-semibold text-slate-600 hover:text-slate-900'
                  }
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <select
              id="pyq-date-filter"
              aria-label="Filter shifts by exam date"
              value={dateFilter}
              onChange={(e) => {
                setDateFilter(e.target.value);
                setVisibleCount(PAGE_SIZE);
              }}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 max-sm:min-h-[44px] text-xs font-semibold text-slate-700 outline-none focus:border-blue-500"
            >
              <option value="all">All Dates ({uniqueDates.length} days)</option>
              {uniqueDates.map((d) => (
                <option key={d.iso} value={d.iso}>
                  {d.label} ({d.count} shifts)
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      <div id="tests-grid" className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {!isGroupedShiftMode &&
          legacyShown.map((test) => <TestCard test={test} key={test.slug} />)}

        {isGroupedShiftMode &&
          filter !== 'pyq' &&
          legacyShown.map((test) => <TestCard test={test} key={test.slug} />)}

        {showShiftCards &&
          visibleShifts.map((item) => {
            const sample = item.en ?? item.hi;
            if (!sample) return null;
            const showEn = langFilter !== 'hi' && Boolean(item.en);
            const showHi = langFilter !== 'en' && Boolean(item.hi);
            return (
              <article
                key={item.baseSlug}
                className="flex flex-col justify-between site-card p-4 shadow-card transition hover:-translate-y-0.5 hover:border-blue-300"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={
                        item.level === 'graduate'
                          ? 'rounded-lg bg-blue-50 px-2 py-0.5 font-mono text-[10px] font-bold text-blue-700'
                          : 'rounded-lg bg-amber-50 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-800'
                      }
                    >
                      {item.level === 'graduate' ? 'Graduate 2026' : 'Undergraduate 2025'}
                    </span>
                    <span className="text-[10px] font-semibold text-slate-600">{c.free}</span>
                  </div>
                  <h3 className="mt-2.5 font-display text-sm font-bold leading-snug text-slate-900">
                    {item.title}
                  </h3>
                  <p className="mt-1 font-mono text-[11px] text-slate-600">
                    {sample.totalQuestions} {c.questions} &bull; {Math.ceil(sample.durationSec / 60)}{' '}
                    {c.duration}
                  </p>
                </div>
                <div className="mt-4 flex items-center gap-2">
                  {showEn && item.en && (
                    <a
                      href={testPath(item.en)}
                      className="flex-1 site-button py-2 max-sm:min-h-[44px] inline-flex items-center justify-center text-center text-xs font-bold text-white transition"
                    >
                      English &rarr;
                    </a>
                  )}
                  {showHi && item.hi && (
                    <a
                      href={testPath(item.hi)}
                      className="flex-1 rounded-xl border border-blue-200 bg-blue-50 hover:bg-blue-100 py-2 max-sm:min-h-[44px] inline-flex items-center justify-center text-center text-xs font-bold text-blue-800 transition"
                    >
                      हिंदी &rarr;
                    </a>
                  )}
                </div>
              </article>
            );
          })}

        {!isGroupedShiftMode && !legacyShown.length && (
          <div className="col-span-full rounded-2xl border border-slate-200 bg-white p-8 text-center">
            <p className="text-sm font-semibold text-slate-700">{c.noTests}</p>
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setFilter('all');
                setVisibleCount(PAGE_SIZE);
              }}
              className="mt-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 max-sm:min-h-[44px] text-xs font-bold text-slate-800 hover:bg-slate-100"
            >
              Reset Filters
            </button>
          </div>
        )}
        {isGroupedShiftMode && !legacyShown.length && !visibleShifts.length && (
          <div className="col-span-full rounded-2xl border border-slate-200 bg-white p-8 text-center">
            <p className="text-sm font-semibold text-slate-700">{c.noTests}</p>
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setLevel('all');
                setLangFilter('all');
                setDateFilter('all');
                setFilter('all');
                setVisibleCount(PAGE_SIZE);
              }}
              className="mt-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 max-sm:min-h-[44px] text-xs font-bold text-slate-800 hover:bg-slate-100"
            >
              Reset Filters
            </button>
          </div>
        )}
      </div>

      {showShiftCards && hasMoreShifts && (
        <div className="mt-6 flex justify-center">
          <button
            id="show-more-shifts"
            type="button"
            onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
            className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 max-sm:min-h-[44px] text-xs font-bold text-slate-800 shadow-sm hover:border-blue-300 hover:bg-blue-50 transition"
          >
            Show {Math.min(PAGE_SIZE, filteredShiftGroups.length - visibleCount)} More Shifts (
            {filteredShiftGroups.length - visibleCount} remaining)
          </button>
        </div>
      )}
    </section>
  );
}
