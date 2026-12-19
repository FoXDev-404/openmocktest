'use client';
import { useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { pyqCopy as labels } from '@/lib/pyq-copy';
import { readPaperProgress, unattempted, type PaperProgress } from '@/lib/pyq-progress';
import { resultPath, testPath } from '@/config/routes';
import { hubCopy as c } from '@/lib/i18n';
import { TestCard, group } from './TestCard';
import type { CatalogTest } from '@/server/catalog';

const PAGE_SIZE = 12;
const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;

type LevelFilter = 'all' | 'graduate' | 'undergraduate';
type LangFilter = 'all' | 'en' | 'hi';

function searchTerms(value: string) {
  return value.normalize('NFKC').toLowerCase()
    .replace(/\b(cbt|shift)\s*[-–]?\s*(\d+)\b/g, '$1$2')
    .match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];
}

type ShiftGroup = {
  baseSlug: string;
  level: 'graduate' | 'undergraduate' | 'none';
  dateIso: string;
  dateLabel: string;
  shiftNum: number;
  title: string;
  stage: string;
  en?: CatalogTest;
  hi?: CatalogTest;
};

type ShiftIdentity = {
  baseSlug: string;
  level: 'graduate' | 'undergraduate' | 'none';
  dateIso: string;
  shiftNum: number;
  lang: 'en' | 'hi';
};

function parseShiftIdentity(test: CatalogTest): ShiftIdentity | null {
  if (test.kind !== 'pyq_shift') return null;
  const baseSlug = test.slug.replace(/-(en|hi)$/i, '');
  const ntpc = /^rrb-ntpc-(graduate|undergraduate)-(\d{4}-\d{2}-\d{2})-shift-(\d+)-(en|hi)$/.exec(test.slug);
  if (ntpc) {
    return {
      baseSlug,
      level: ntpc[1] === 'undergraduate' ? 'undergraduate' : 'graduate',
      dateIso: ntpc[2] ?? '',
      shiftNum: Number(ntpc[3]),
      lang: ntpc[4] === 'hi' ? 'hi' : 'en',
    };
  }
  const sscCgl = /^(ssc-cgl)-(\d{4}-\d{2}-\d{2})-shift-(\d+)-(en|hi)$/.exec(test.slug);
  if (sscCgl) {
    return {
      baseSlug,
      level: 'none',
      dateIso: sscCgl[2] ?? '',
      shiftNum: Number(sscCgl[3]),
      lang: sscCgl[4] === 'hi' ? 'hi' : 'en',
    };
  }
  const sscGd = /^(ssc-gd)-(\d{4}-\d{2}-\d{2})-shift-(\d+)-(en|hi)$/.exec(test.slug);
  if (sscGd) {
    return {
      baseSlug,
      level: 'none',
      dateIso: sscGd[2] ?? '',
      shiftNum: Number(sscGd[3]),
      lang: sscGd[4] === 'hi' ? 'hi' : 'en',
    };
  }
  return null;
}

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
    const identity = parseShiftIdentity(test);
    if (!identity) continue;
    const { baseSlug, level, dateIso, shiftNum, lang } = identity;
    const dateLabel = formatShiftDate(dateIso);
    const shiftStr = String(shiftNum);
    const fallbackTitle = cleanShiftTitle(test);
    const title = dateLabel && shiftStr ? `${dateLabel} • Shift ${shiftStr}` : fallbackTitle;

    const stage = /\bCBT[ -]?(\d+)\b/i.exec(test.titleEn)?.[1] ?? '';
    const identityKey = [baseSlug, stage, test.totalQuestions, test.durationSec, test.totalMarks].join('|');
    let entry = map.get(identityKey);
    if (!entry) {
      entry = {
        baseSlug, stage,
        level,
        dateIso,
        dateLabel,
        shiftNum,
        title,
      };
      map.set(identityKey, entry);
    }
    if (lang === 'hi') entry.hi = test;
    else entry.en = test;
  }

  return Array.from(map.values()).sort((a, b) => {
    const dateDiff = b.dateIso.localeCompare(a.dateIso);
    if (dateDiff !== 0) return dateDiff;
    const shiftDiff = a.shiftNum - b.shiftNum;
    if (shiftDiff !== 0) return shiftDiff;
    return a.baseSlug.localeCompare(b.baseSlug);
  });
}

export function Explorer({ tests, examName }: { tests: CatalogTest[]; examName?: string }) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [level, setLevel] = useState<LevelFilter>('all');
  const [langFilter, setLangFilter] = useState<LangFilter>('all');
  const [dateFilter, setDateFilter] = useState('all');
  const [year, setYear] = useState('all');
  const [shift, setShift] = useState('all');
  const [status, setStatus] = useState('all');
  const [order, setOrder] = useState('newest');
  const [progress, setProgress] = useState(new Map<string, PaperProgress>());
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const levelRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [hydrated, setHydrated] = useState(false);

  const isNtpc = useMemo(
    () => tests.some((test) => /^rrb-ntpc-/.test(test.slug)),
    [tests],
  );
  const isGroupedShiftMode = useMemo(
    () =>
      tests.some((test) => test.kind === 'pyq_shift') &&
      tests.every((test) => test.kind !== 'pyq_shift' || parseShiftIdentity(test) !== null),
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

  const years = useMemo(() => [...new Set(shiftGroups.map(item => item.dateIso.slice(0, 4)))], [shiftGroups]);
  const shifts = useMemo(() => [...new Set(shiftGroups.map(item => String(item.shiftNum)))].sort((a,b) => Number(a)-Number(b)), [shiftGroups]);
  useEffect(() => {
    if (!isGroupedShiftMode) return;
    function refresh() {
      const now = Date.now();
      const next = new Map<string, PaperProgress>();
      for (const test of tests) {
        if (test.kind !== 'pyq_shift') continue;
        const value = readPaperProgress(test, now);
        if (value.status !== 'fresh') next.set(test.slug, value);
      }
      setProgress(next);
    }
    function onStorage(event: StorageEvent) {
      if (!event.key || event.key.startsWith('omt:result:') || event.key.startsWith('omt:attempt:')) refresh();
    }
    refresh();
    window.addEventListener('storage', onStorage);
    window.addEventListener('pageshow', refresh);
    window.addEventListener('focus', refresh);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('pageshow', refresh);
      window.removeEventListener('focus', refresh);
    };
  }, [isGroupedShiftMode, tests]);

  const hasMocks = tests.some((test) => group(test) === 'cbt1' || group(test) === 'cbt2');
  const count = (key: string) => tests.filter((test) => matchesFilter(test, key)).length;
  const undergraduateCount = count('undergraduate');

  const uniqueDates = useMemo(() => {
    const counts = new Map<string, { iso: string; label: string; count: number }>();
    for (const item of shiftGroups) {
      if (!item.dateIso) continue;
      if (year !== 'all' && !item.dateIso.startsWith(year)) continue;
      if (level !== 'all' && item.level !== level) continue;
      const prev = counts.get(item.dateIso);
      if (prev) prev.count += 1;
      else counts.set(item.dateIso, { iso: item.dateIso, label: item.dateLabel, count: 1 });
    }
    return Array.from(counts.values()).sort((a, b) => b.iso.localeCompare(a.iso));
  }, [shiftGroups, level, year]);

  useEffect(() => {
    if (!isGroupedShiftMode) return;
    const params = new URLSearchParams(window.location.search);
    const paramLevel = params.get('level');
    const paramLang = params.get('lang');
    const paramDate = params.get('date');
    const paramQ = params.get('q');
    if (isNtpc && (paramLevel === 'graduate' || paramLevel === 'undergraduate')) setLevel(paramLevel);
    if (paramLang === 'en' || paramLang === 'hi') setLangFilter(paramLang);
    const requestedYear = params.get('year') ?? '';
    const requestedShift = params.get('shift') ?? '';
    const requestedOrder = params.get('sort') ?? '';
    const requestedStatus = params.get('status') ?? '';
    if (years.includes(requestedYear)) setYear(requestedYear);
    if (shifts.includes(requestedShift)) setShift(requestedShift);
    if (Object.hasOwn(labels.orders, requestedOrder)) setOrder(requestedOrder);
    if (Object.hasOwn(labels.statuses, requestedStatus)) setStatus(requestedStatus);
    if (paramDate && shiftGroups.some(item => item.dateIso === paramDate &&
      (!years.includes(requestedYear) || item.dateIso.startsWith(requestedYear)) &&
      (!isNtpc || paramLevel !== 'graduate' && paramLevel !== 'undergraduate' || item.level === paramLevel))) setDateFilter(paramDate);
    if (paramQ) setQuery(paramQ);
    setHydrated(true);
  }, [isGroupedShiftMode, isNtpc, years, shifts, shiftGroups]);

  useEffect(() => {
    if (!isGroupedShiftMode || !hydrated) return;
    const url = new URL(window.location.href);
    for (const [key, value] of Object.entries({ year, shift, status, sort: order })) {
      if (value === 'all' || value === 'newest') url.searchParams.delete(key);
      else url.searchParams.set(key, value);
    }
    if (level === 'all' || !isNtpc) url.searchParams.delete('level');
    else url.searchParams.set('level', level);
    if (langFilter === 'all') url.searchParams.delete('lang');
    else url.searchParams.set('lang', langFilter);
    if (dateFilter === 'all') url.searchParams.delete('date');
    else url.searchParams.set('date', dateFilter);
    const trimmed = query.trim();
    if (!trimmed) url.searchParams.delete('q');
    else url.searchParams.set('q', trimmed);
    window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash);
  }, [isGroupedShiftMode, isNtpc, level, langFilter, dateFilter, query, year, shift, order, status, hydrated]);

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

  const indexedGroups = useMemo(() => shiftGroups.map(item => ({
    item,
    variants: (['en', 'hi'] as const).flatMap(lang => {
      const test = item[lang];
      if (!test) return [];
      const words = new Set(searchTerms([
        item.title, item.dateIso, item.dateLabel, item.level, test.titleEn, test.titleHi, test.slug,
        new Date(item.dateIso).toLocaleString('en', { month: 'long', timeZone: 'UTC' }),
        lang === 'en' ? 'English अंग्रेजी' : 'Hindi हिंदी हिन्दी',
      ].join(' ')));
      return [{ lang, test, words }];
    }),
  })), [shiftGroups]);

  const filteredShiftGroups = useMemo(() => {
    const terms = searchTerms(query);
    if (query.trim() && !terms.length) return [];
    const matches = indexedGroups.flatMap(({ item, variants }) => {
      if (level !== 'all' && item.level !== level) return [];
      if (dateFilter !== 'all' && item.dateIso !== dateFilter) return [];
      if (year !== 'all' && !item.dateIso.startsWith(year)) return [];
      if (shift !== 'all' && String(item.shiftNum) !== shift) return [];
      const available = variants.flatMap(({ lang, test, words }) => {
        if (langFilter !== 'all' && langFilter !== lang) return [];
        const state = progress.get(test.slug) ?? unattempted;
        if (status !== 'all' && state.status !== status) return [];
        if (!terms.every(term => words.has(term) ||
          (/^[a-z]{3,}$/.test(term) && [...words].some(word => word.startsWith(term))))) return [];
        return [{ lang, test, state }];
      });
      if (!available.length) return [];
      return [{
        ...item, available,
        recent: Math.max(...available.map(v => v.state.timestamp)),
        score: Math.max(...available.map(v => v.state.score ?? -Infinity)),
        fresh: available.some(v => v.state.status === 'fresh'),
      }];
    });
    if (order === 'oldest') matches.sort((a,b) => a.dateIso.localeCompare(b.dateIso));
    if (order === 'recent') matches.sort((a,b) => b.recent - a.recent);
    if (order === 'score') matches.sort((a,b) => a.score === b.score ? 0 : b.score - a.score);
    if (order === 'fresh') matches.sort((a,b) => Number(b.fresh) - Number(a.fresh));
    return matches;
  }, [indexedGroups, level, dateFilter, langFilter, query, year, shift, status, order, progress]);

  function resetFilters() {
    setQuery('');
    setLevel('all');
    setLangFilter('all');
    setDateFilter('all');
    setFilter('all');
    setYear('all');
    setShift('all');
    setStatus('all');
    setOrder('newest');
    setVisibleCount(PAGE_SIZE);
  }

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

  const sectionHeading = !isNtpc
    ? `${examName ?? 'Exam'} Shift-Wise Previous Year Papers`
    : !hasMocks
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
              aria-label={isNtpc ? 'Search shift, date, or level' : 'Search shift, date, or paper'}
              placeholder={isGroupedShiftMode
                ? (isNtpc ? 'Search date, shift, or level...' : 'Search date, shift, or paper...')
                : 'Search mock, shift, or subject...'}
              className="w-full rounded-xl border border-slate-200 bg-white py-2.5 px-3.5 text-xs text-slate-800 outline-none focus:border-blue-500"
            />
          </div>
          <span
            id="prog-summary"
            role="status"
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
          {levelTabs.length > 1 && (
            <div className="flex flex-wrap gap-2" role="tablist" aria-label={isNtpc ? 'RRB NTPC exam level' : `${examName ?? 'Exam'} paper level`}>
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
                    setYear('all');
                    setDateFilter('all');
                    setVisibleCount(PAGE_SIZE);
                  }}
                  onKeyDown={(event) =>
                    handleTabKeyDown(event, idx, levelTabs.length, levelRefs, (nextIdx) => {
                      const target = levelTabs[nextIdx];
                      if (target) {
                        setLevel(target.key);
                        setYear('all');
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
          )}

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

      {showShiftCards && (
        <div role="group" aria-label={labels.filters} className="mt-3 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-end">
          {[
            { id: 'year', value: year, set: setYear, options: [['all', labels.allYears], ...years.map(y => [y,y])] },
            { id: 'shift', value: shift, set: setShift, options: [['all', labels.allShifts], ...shifts.map(n => [n, labels.shift + ' ' + n])] },
            { id: 'status', value: status, set: setStatus, options: Object.entries(labels.statuses) },
            { id: 'order', value: order, set: setOrder, options: Object.entries(labels.orders) },
          ].map(control => (
            <label key={control.id} className="min-w-0 text-xs font-semibold text-slate-600">
              {labels[control.id as 'year' | 'shift' | 'status' | 'order']}
              <select id={`pyq-${control.id}-filter`} value={control.value} onChange={event => {
                control.set(event.target.value);
                if (control.id === 'year') { setDateFilter('all'); setLevel('all'); }
                setVisibleCount(PAGE_SIZE);
              }} className="mt-1 block w-full rounded-xl border border-slate-200 bg-white px-2 py-2 max-sm:min-h-[44px] text-xs font-semibold text-slate-700">
                {control.options.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
              </select>
            </label>
          ))}
          <button type="button" onClick={resetFilters} className="min-h-[44px] text-xs font-bold text-blue-700 hover:underline">{labels.reset}</button>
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
            return (
              <article
                key={item.baseSlug + '-' + sample.slug}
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
                      {item.level === 'none'
                        ? `${examName ?? 'Exam'} ${item.dateIso.slice(0, 4)}`
                        : `${labels[item.level]} ${item.dateIso.slice(0, 4)}${item.stage && ' · ' + labels.stage + ' ' + item.stage}`}
                    </span>
                    <span className="text-[10px] font-semibold text-slate-600">{c.free}</span>
                  </div>
                  <h3 className="mt-2.5 font-display text-sm font-bold leading-snug text-slate-900">
                    {item.title}
                  </h3>
                  <p className="mt-1 font-mono text-[11px] text-slate-600">
                    {sample.totalQuestions} {c.questions} &bull; {Math.ceil(sample.durationSec / 60)}{' '}
                    {c.duration} &bull; {Number(sample.totalMarks)} {labels.marks}
                  </p>
                </div>
                <div className="mt-4 flex items-start gap-2">
                  {item.available.map(({ lang, test, state }) => (
                    <div key={test.slug} className="min-w-0 flex-1 text-center text-xs">
                      <a href={testPath(test)} lang={lang}
                        className={lang === 'en'
                          ? 'site-button flex min-h-[52px] flex-col items-center justify-center py-2 text-xs font-bold text-white'
                          : 'flex min-h-[52px] flex-col items-center justify-center rounded-xl border border-blue-200 bg-blue-50 py-2 font-bold text-blue-800 hover:bg-blue-100'}>
                        <span>{labels[lang].language}</span>
                        <span className="text-[11px] font-medium">{labels[lang][state.status]}</span>
                      </a>
                      {state.score !== undefined && (
                        <a href={resultPath(test.slug)} lang={lang} className="mt-1 flex min-h-[44px] flex-col justify-center font-semibold text-blue-700 hover:underline">
                          <span>{state.score.toFixed(2)} / {Number(test.totalMarks)}</span>
                          {labels[lang].result}
                        </a>
                      )}
                    </div>
                  ))}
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
        {showShiftCards && !legacyShown.length && !visibleShifts.length && (
          <div className="col-span-full rounded-2xl border border-slate-200 bg-white p-8 text-center">
            <p className="text-sm font-semibold text-slate-700">{c.noTests}</p>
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
