'use client';
import { useState } from 'react';
import { chapterPyqPath, resolvePublicExamHubSlug } from '@/config/routes';
import { formatMarkNumber } from '@/lib/cbt';
import { accessibilityCopy, t } from '@/lib/i18n';
import { formatTopicTitleEn } from '@/lib/question-prose';
import { buildYoutubeLink, chapterTotals, csvCell, downloadBlob } from '@/lib/result-analysis';
import { buildUtm } from '@/lib/utm';
import type {
  ChapterSummary,
  ExamPatternSection,
  GradeResponse,
  Lang,
  ResultPreviews,
  TestSummary,
} from '@/types/domain';

export type AnalysisProps = {
  lang: Lang;
  test: TestSummary;
  result: GradeResponse;
  sections: ExamPatternSection[];
  previews?: ResultPreviews;
};
type SortKey = 'index' | 'total' | 'attempted' | 'right' | 'wrong' | 'unattempted' | 'netMarks' | 'accuracy';
export const partLabel = (lang: Lang, code: string) => (lang === 'hi' ? 'भाग ' : 'Part ') + code;
const formatSigned = (n: number) => (n > 0 ? '+' : '') + n.toFixed(2);
const partColors: Record<string, string> = {
  A: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  B: 'bg-sky-50 text-sky-700 border-sky-200',
  C: 'bg-violet-50 text-violet-700 border-violet-200',
  D: 'bg-emerald-50 text-emerald-700 border-emerald-200',
};

export function ChapterTable({
  lang,
  test,
  result,
  sections,
  onToast,
}: AnalysisProps & { onToast: (s: string) => void }) {
  const [section, setSection] = useState('ALL');
  const [status, setStatus] = useState('all');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<{ key: SortKey; ascending: boolean }>({ key: 'index', ascending: true });
  const query = search.trim().toLowerCase();
  const rows = result.chapters.filter(
    (r) =>
      (section === 'ALL' || r.sectionCode === section) &&
      (status === 'all' || (status === 'weak' ? 'needs_focus' : status) === r.status) &&
      (r.nameEn + ' ' + r.nameHi).toLowerCase().includes(query),
  );
  const column = sort.key;
  if (column === 'index') {
    if (!sort.ascending) rows.reverse();
  } else rows.sort((a, b) => (a[column] - b[column]) * (sort.ascending ? 1 : -1));
  const sum = chapterTotals(rows, test.marksCorrect, test.marksWrong);
  const isFiltered = rows.length !== result.chapters.length;
  function sortBy(key: SortKey) {
    setSort({ key, ascending: key === column ? !sort.ascending : key === 'index' });
  }
  function reset() {
    setSection('ALL');
    setStatus('all');
    setSearch('');
  }
  const gradedQuestions = result.attempted + result.unattempted || test.totalQuestions;
  const gradedMarks = result.totalMarks > 0 ? result.totalMarks : test.totalMarks;
  function sectionLabel(code: string) {
    if (code === 'ALL') return t(lang, 'tabAll').replace('80', String(gradedQuestions));
    const s = sections.find((item) => item.code === code);
    let name = s ? (lang === 'hi' ? s.nameHi : s.nameEn) : partLabel(lang, code);
    if (code === 'D' && result.partD)
      name =
        partLabel(lang, code) +
        ': ' +
        (result.partD === 'english'
          ? lang === 'hi'
            ? 'अंग्रेज़ी'
            : 'English'
          : lang === 'hi'
            ? 'हिंदी'
            : 'Hindi');
    return (
      name +
      ' (' +
      result.chapters.filter((r) => r.sectionCode === code).reduce((n, r) => n + r.total, 0) +
      ')'
    );
  }
  async function copyCleanTable() {
    const source = document.getElementById('chapterwise-result-table');
    if (!source) return;
    const copy = source.cloneNode(true) as HTMLTableElement;
    copy.querySelectorAll('.no-print, [id^="sort-ind-"]').forEach((node) => node.remove());
    for (const el of [copy, ...copy.querySelectorAll('*')]) {
      for (const attribute of Array.from(el.attributes)) {
        if (!['colspan', 'scope'].includes(attribute.name)) el.removeAttribute(attribute.name);
      }
    }
    const printStyle =
      '<style>table{border-collapse:collapse}th,td{padding:4px;border:1px solid #bbb}@media print{tr{break-inside:avoid}thead{display:table-header-group}}</style>';
    try {
      await navigator.clipboard.writeText(printStyle + copy.outerHTML);
      onToast(lang === 'hi' ? 'तालिका HTML कॉपी हो गया।' : 'Clean table HTML copied.');
    } catch {
      document.body.classList.add('print-chapters');
      window.addEventListener('afterprint', () => document.body.classList.remove('print-chapters'), {
        once: true,
      });
      window.print();
    }
  }
  function exportCsv() {
    const headings = [
      'thChapter',
      'thTotal',
      'thAttempted',
      'thRight',
      'thWrong',
      'thSkipped',
      'thMarks',
      'thAccuracy',
    ] as const;
    const cells = (r: typeof sum) => [
      r.total,
      r.attempted,
      r.right,
      r.wrong,
      r.unattempted,
      r.netMarks.toFixed(2),
      r.accuracy.toFixed(2),
    ];
    const records = [
      headings.map((key) => t(lang, key)),
      ...rows.map((r) => [lang === 'hi' ? r.nameHi : formatTopicTitleEn(r.nameEn), ...cells(r)]),
      [t(lang, isFiltered ? 'filteredTotal' : 'grandTotal'), ...cells(sum)],
    ];
    downloadBlob(
      new Blob(['\uFEFF' + records.map((r) => r.map(csvCell).join(',')).join('\r\n')], {
        type: 'text/csv;charset=utf-8',
      }),
      test.slug + '-chapters.csv',
    );
  }
  return (
    <section
      id="chapterwise-section"
      className="site-card overflow-hidden"
      aria-labelledby="chapter-table-heading"
    >
      <div className="p-5 sm:p-6 border-b border-slate-200">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <span
              className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 text-[var(--site-brand)] border border-blue-200 mb-1.5"
              data-i18n="coreBadge"
            >
              {t(lang, 'coreBadge')
                .replace('80', String(gradedQuestions))
                .replace('160', formatMarkNumber(gradedMarks))}
            </span>
            <h2
              id="chapter-table-heading"
              className="text-lg sm:text-xl font-extrabold text-[var(--site-navy)]"
              data-i18n="tableTitle"
            >
              {t(lang, 'tableTitle')}
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5" data-i18n="tableSub">
              {t(lang, 'tableSub')}
            </p>
          </div>

          <div className="no-print flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={copyCleanTable}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--site-brand)] hover:bg-blue-800 text-white text-xs font-bold shadow-sm transition-colors"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M17.25 6.75L22.5 12l-5.25 5.25m-10.5 0L1.5 12l5.25-5.25m7.5-3l-4.5 16.5"
                />
              </svg>
              <span data-i18n="btnCopyCleanHtml">{t(lang, 'btnCopyCleanHtml')}</span>
            </button>
            <button
              type="button"
              onClick={exportCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-bold shadow-sm transition-colors"
            >
              <svg
                className="w-4 h-4 text-emerald-600"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3"
                />
              </svg>
              <span data-i18n="btnExportCsv">{t(lang, 'btnExportCsv')}</span>
            </button>
          </div>
        </div>

        <div className="no-print mt-5 space-y-3">
          <div
            className="flex flex-wrap items-center gap-1.5"
            role="tablist"
            aria-label="Filter by Section"
            onKeyDown={(event) => {
              const codes = ['ALL', ...new Set(result.chapters.map((row) => row.sectionCode))];
              const cur = codes.indexOf(section);
              let next = -1;
              if (event.key === 'ArrowRight') next = (cur + 1) % codes.length;
              else if (event.key === 'ArrowLeft') next = (cur - 1 + codes.length) % codes.length;
              else if (event.key === 'Home') next = 0;
              else if (event.key === 'End') next = codes.length - 1;
              if (next < 0) return;
              event.preventDefault();
              setSection(codes[next]!);
              const tabs = event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]');
              tabs[next]?.focus();
            }}
          >
            {['ALL', ...new Set(result.chapters.map((row) => row.sectionCode))].map((code) => (
              <button
                key={code}
                type="button"
                role="tab"
                data-sec={code}
                aria-selected={section === code}
                tabIndex={section === code ? 0 : -1}
                onClick={() => setSection(code)}
                className={`sec-tab px-3 py-1.5 rounded-xl text-xs border transition-all ${section === code ? 'font-bold bg-[var(--site-navy)] text-white border-[var(--site-navy)]' : 'font-semibold bg-slate-50 text-slate-700 border-slate-200 hover:bg-blue-50'}`}
              >
                <span
                  id={code === 'D' ? 'tab-part-d-label' : undefined}
                  data-i18n={code === 'ALL' ? 'tabAll' : 'tabPart' + code}
                >
                  {sectionLabel(code)}
                </span>
              </button>
            ))}
          </div>

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                data-status="all"
                onClick={() => setStatus('all')}
                aria-pressed={status === 'all'}
                className={
                  status === 'all'
                    ? 'status-pill px-3 py-1.5 rounded-lg text-xs font-bold bg-[var(--site-navy)] text-white'
                    : 'status-pill px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200'
                }
                data-i18n="stAll"
              >
                {t(lang, 'stAll')}
              </button>
              <button
                type="button"
                data-status="strong"
                onClick={() => setStatus('strong')}
                aria-pressed={status === 'strong'}
                className={
                  status === 'strong'
                    ? 'status-pill px-3 py-1.5 rounded-lg text-xs font-bold bg-[var(--site-navy)] text-white'
                    : 'status-pill px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200'
                }
                data-i18n="stStrong"
              >
                {t(lang, 'stStrong')}
              </button>
              <button
                type="button"
                data-status="average"
                onClick={() => setStatus('average')}
                aria-pressed={status === 'average'}
                className={
                  status === 'average'
                    ? 'status-pill px-3 py-1.5 rounded-lg text-xs font-bold bg-[var(--site-navy)] text-white'
                    : 'status-pill px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200'
                }
                data-i18n="stAverage"
              >
                {t(lang, 'stAverage')}
              </button>
              <button
                type="button"
                data-status="weak"
                onClick={() => setStatus('weak')}
                aria-pressed={status === 'weak'}
                className={
                  status === 'weak'
                    ? 'status-pill px-3 py-1.5 rounded-lg text-xs font-bold bg-[var(--site-navy)] text-white'
                    : 'status-pill px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200'
                }
                data-i18n="stWeak"
              >
                {t(lang, 'stWeak')}
              </button>
            </div>

            <div className="relative w-full md:w-64">
              <svg
                className="w-4 h-4 text-slate-600 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z"
                />
              </svg>
              <input
                type="search"
                id="chapter-search-input"
                aria-label={accessibilityCopy[lang].searchChapter}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={lang === 'hi' ? 'अध्याय खोजें...' : 'Search chapter...'}
                className="w-full pl-9 pr-3 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1D4ED8] focus:bg-white"
              />
            </div>
          </div>
        </div>
      </div>

      <div className="overflow-x-auto table-scroll">
        <table id="chapterwise-result-table" className="site-table w-full text-left border-collapse min-w-[1040px]">
          <thead>
            <tr className="bg-slate-100 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-600 select-none">
              <th
                scope="col"
                onClick={() => sortBy('index')}
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') sortBy('index');
                }}
                className="py-3.5 pl-5 pr-3 w-[25%] cursor-pointer hover:text-[var(--site-brand)]"
              >
                <span data-i18n="thChapter">{t(lang, 'thChapter')}</span>{' '}
                <span id="sort-ind-index" className="text-[10px]">
                  {sort.key === 'index' ? (sort.ascending ? '▲' : '▼') : ''}
                </span>
              </th>
              <th
                scope="col"
                onClick={() => sortBy('total')}
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') sortBy('total');
                }}
                className="py-3.5 px-2 text-center cursor-pointer hover:text-[var(--site-brand)]"
              >
                <span data-i18n="thTotal">{t(lang, 'thTotal')}</span>{' '}
                <span id="sort-ind-total" className="text-[10px]">
                  {sort.key === 'total' ? (sort.ascending ? '▲' : '▼') : ''}
                </span>
              </th>
              <th
                scope="col"
                onClick={() => sortBy('attempted')}
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') sortBy('attempted');
                }}
                className="py-3.5 px-2 text-center cursor-pointer hover:text-[var(--site-brand)]"
              >
                <span data-i18n="thAttempted">{t(lang, 'thAttempted')}</span>{' '}
                <span id="sort-ind-attempted" className="text-[10px]">
                  {sort.key === 'attempted' ? (sort.ascending ? '▲' : '▼') : ''}
                </span>
              </th>
              <th
                scope="col"
                onClick={() => sortBy('right')}
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') sortBy('right');
                }}
                className="py-3.5 px-2 text-center text-emerald-700 cursor-pointer hover:underline"
              >
                <span data-i18n="thRight">{t(lang, 'thRight')}</span>{' '}
                <span id="sort-ind-right" className="text-[10px]">
                  {sort.key === 'right' ? (sort.ascending ? '▲' : '▼') : ''}
                </span>
              </th>
              <th
                scope="col"
                onClick={() => sortBy('wrong')}
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') sortBy('wrong');
                }}
                className="py-3.5 px-2 text-center text-rose-700 cursor-pointer hover:underline"
              >
                <span data-i18n="thWrong">{t(lang, 'thWrong')}</span>{' '}
                <span id="sort-ind-wrong" className="text-[10px]">
                  {sort.key === 'wrong' ? (sort.ascending ? '▲' : '▼') : ''}
                </span>
              </th>
              <th
                scope="col"
                onClick={() => sortBy('unattempted')}
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') sortBy('unattempted');
                }}
                className="py-3.5 px-2 text-center text-slate-500 cursor-pointer hover:underline"
              >
                <span data-i18n="thSkipped">{t(lang, 'thSkipped')}</span>{' '}
                <span id="sort-ind-unattempted" className="text-[10px]">
                  {sort.key === 'unattempted' ? (sort.ascending ? '▲' : '▼') : ''}
                </span>
              </th>
              <th
                scope="col"
                onClick={() => sortBy('netMarks')}
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') sortBy('netMarks');
                }}
                className="py-3.5 px-2.5 text-right cursor-pointer hover:text-[var(--site-brand)]"
              >
                <span data-i18n="thMarks">{t(lang, 'thMarks')}</span>{' '}
                <span id="sort-ind-netMarks" className="text-[10px]">
                  {sort.key === 'netMarks' ? (sort.ascending ? '▲' : '▼') : ''}
                </span>
              </th>
              <th
                scope="col"
                onClick={() => sortBy('accuracy')}
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') sortBy('accuracy');
                }}
                className="py-3.5 px-3 w-[15%] cursor-pointer hover:text-[var(--site-brand)]"
              >
                <span data-i18n="thAccuracy">{t(lang, 'thAccuracy')}</span>{' '}
                <span id="sort-ind-accuracy" className="text-[10px]">
                  {sort.key === 'accuracy' ? (sort.ascending ? '▲' : '▼') : ''}
                </span>
              </th>
              <th scope="col" className="py-3.5 px-2 text-center" data-i18n="thStatus">
                {t(lang, 'thStatus')}
              </th>
              <th
                scope="col"
                className="no-print py-3.5 pl-2 pr-5 text-right whitespace-nowrap"
                data-i18n="thActions"
              >
                {t(lang, 'thActions')}
              </th>
            </tr>
          </thead>
          <tbody id="chapterwise-tbody" className="divide-y divide-slate-100 text-sm">
            {rows.map((row, index) => (
              <ChapterRow key={row.chapterId} r={row} i={index} lang={lang} test={test} result={result} />
            ))}
            {!rows.length && (
              <tr>
                <td colSpan={10} className="py-10 text-center text-slate-500 text-sm">
                  {lang === 'hi' ? 'कोई अध्याय नहीं मिला।' : 'No chapters match your filter.'}{' '}
                  <button onClick={reset} className="text-[var(--site-brand)] font-bold underline ml-1">
                    Reset
                  </button>
                </td>
              </tr>
            )}
          </tbody>
          <tfoot
            id="chapterwise-tfoot"
            className="bg-[var(--site-navy)] text-white font-bold text-xs sm:text-sm border-t-2 border-slate-300"
          >
            {rows.length > 0 && (
              <tr>
                <td className="py-3.5 pl-5 pr-3 uppercase">
                  {isFiltered ? t(lang, 'filteredTotal') : t(lang, 'grandTotal')} ({rows.length})
                </td>
                <td className="py-3.5 px-2 text-center tabular-nums">{sum.total}</td>
                <td className="py-3.5 px-2 text-center tabular-nums">{sum.attempted}</td>
                <td className="py-3.5 px-2 text-center text-emerald-400 tabular-nums">{sum.right}</td>
                <td className="py-3.5 px-2 text-center text-rose-300 tabular-nums">{sum.wrong}</td>
                <td className="py-3.5 px-2 text-center text-slate-300 tabular-nums">{sum.unattempted}</td>
                <td className="py-3.5 px-2.5 text-right tabular-nums whitespace-nowrap">
                  {formatSigned(sum.netMarks)} / {sum.maxMarks}
                </td>
                <td className="py-3.5 px-3 text-emerald-300 tabular-nums">{sum.accuracy.toFixed(1)}%</td>
                <td colSpan={2} className="py-3.5 pl-2 pr-5 text-right text-xs text-slate-300">
                  {lang === 'hi'
                    ? `कुल समय: ${test.durationSec / 60} मिनट`
                    : `Composite ${test.durationSec / 60} Mins`}
                </td>
              </tr>
            )}
          </tfoot>
        </table>
      </div>

      <div className="no-print px-5 py-3 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
        <span id="table-row-count-note">
          {lang === 'hi'
            ? `कुल ${result.chapters.length} में से ${rows.length} अध्याय (${sum.total} प्रश्न)`
            : `Showing ${rows.length} of ${result.chapters.length} chapters (${sum.total} Questions)`}
        </span>
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-[#10B981]"></span>{' '}
            <span data-i18n="legendRight">{t(lang, 'legendRight')}</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-600"></span>{' '}
            <span data-i18n="legendWrong">{t(lang, 'legendWrong')}</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-slate-300"></span>{' '}
            <span data-i18n="legendSkipped">{t(lang, 'legendSkipped')}</span>
          </span>
        </div>
      </div>
    </section>
  );
}

function ChapterRow({
  r,
  i,
  lang,
  test,
  result,
}: Pick<AnalysisProps, 'lang' | 'test' | 'result'> & { r: ChapterSummary; i: number }) {
  const formattedEn = formatTopicTitleEn(r.nameEn);
  const primary = lang === 'hi' ? r.nameHi : formattedEn;
  const other = lang === 'hi' ? formattedEn : r.nameHi;
  const secondary = primary !== other ? other : '';
  const link = result.chapterLinks?.[r.chapterSlug];
  const publicHubSlug = resolvePublicExamHubSlug(test.examSlug, test.slug);
  const practice = link?.drill_url ?? chapterPyqPath(publicHubSlug, r.chapterSlug);
  const sec = link?.yt_t;
  const timestamp =
    sec === undefined
      ? ''
      : [Math.floor(sec / 60), sec % 60].map((n) => String(n).padStart(2, '0')).join(':');
  const ytUrl =
    test.youtubeUrl && sec !== undefined
      ? buildUtm(buildYoutubeLink(test.youtubeUrl, sec), { source: 'openmocktest', medium: 'chapter_row' })
      : null;
  const rightW = (r.right * 100) / r.total,
    wrongW = (r.wrong * 100) / r.total,
    skipW = (r.unattempted * 100) / r.total;
  const accText = r.attempted ? r.accuracy.toFixed(0) + '%' : '—';
  const badge =
    r.status === 'strong'
      ? (['statusStrong', 'bg-emerald-50 text-emerald-700 border-emerald-200'] as const)
      : r.status === 'average'
        ? (['statusAverage', 'bg-amber-50 text-amber-800 border-amber-200'] as const)
        : (['statusWeak', 'bg-rose-50 text-rose-700 border-rose-200'] as const);
  const statusBadge = (
    <span className={'px-2 py-0.5 rounded-full text-[11px] font-bold border ' + badge[1]}>
      {t(lang, badge[0])}
    </span>
  );
  return (
    <tr className="hover:bg-blue-50/40 transition-colors">
      <td className="py-3 pl-5 pr-3">
        <div className="flex items-start gap-2">
          <span className="text-xs font-bold text-slate-600 tabular-nums mt-0.5">{i + 1}.</span>
          <div className="min-w-0">
            <span
              className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-bold border mb-0.5 ${partColors[r.sectionCode]}`}
            >
              {partLabel(lang, r.sectionCode)}
            </span>
            <p className="text-xs sm:text-sm font-bold text-[var(--site-navy)] leading-snug">{primary}</p>
            {secondary && <p className="text-[11px] text-slate-500">{secondary}</p>}
          </div>
        </div>
      </td>
      <td className="py-3 px-2 text-center font-bold text-slate-700 tabular-nums">{r.total}</td>
      <td className="py-3 px-2 text-center font-bold text-slate-900 tabular-nums">{r.attempted}</td>
      <td className="py-3 px-2 text-center tabular-nums">
        <span
          className={`inline-flex justify-center min-w-[1.75rem] px-1.5 py-0.5 rounded-full text-xs font-extrabold ${r.right > 0 ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'text-slate-600'}`}
        >
          {r.right}
        </span>
      </td>
      <td className="py-3 px-2 text-center tabular-nums">
        <span
          className={`inline-flex justify-center min-w-[1.75rem] px-1.5 py-0.5 rounded-full text-xs font-extrabold ${r.wrong > 0 ? 'bg-rose-50 text-rose-700 border border-rose-200' : 'text-slate-600'}`}
        >
          {r.wrong}
        </span>
      </td>
      <td className="py-3 px-2 text-center text-xs font-semibold text-slate-500 tabular-nums">
        {r.unattempted}
      </td>
      <td className="py-3 px-2.5 text-right tabular-nums whitespace-nowrap">
        <span
          className={`text-xs sm:text-sm font-extrabold ${r.netMarks < 0 ? 'text-rose-700' : 'text-[var(--site-navy)]'}`}
        >
          {formatSigned(r.netMarks)}
        </span>
        <span className="text-[10px] text-slate-600">/{r.maxMarks}</span>
      </td>
      <td className="py-3 px-3">
        <div className="flex justify-between text-[11px] font-bold tabular-nums mb-1">
          <span>{accText}</span>
          <span className="text-slate-600 font-medium">
            {r.right}/{r.total}
          </span>
        </div>
        <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden flex">
          <div className="h-full bg-[#10B981]" style={{ width: rightW.toFixed(1) + '%' }}></div>
          <div className="h-full bg-rose-600" style={{ width: wrongW.toFixed(1) + '%' }}></div>
          <div className="h-full bg-slate-300" style={{ width: skipW.toFixed(1) + '%' }}></div>
        </div>
      </td>
      <td className="py-3 px-2 text-center whitespace-nowrap">{statusBadge}</td>
      <td className="no-print py-3 pl-2 pr-5 text-right whitespace-nowrap">
        <div className="inline-flex items-center gap-1.5">
          {ytUrl && (
            <a
              href={ytUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[11px] font-bold transition-colors"
              title={`Watch Video Solution at ${timestamp}`}
            >
              ▶ {timestamp} YT
            </a>
          )}
          <a
            href={practice}
            data-internal-route={practice}
            className="inline-flex items-center px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-[var(--site-brand)] border border-blue-200 text-[11px] font-bold transition-colors"
          >
            {t(lang, 'practiceBtn')} →
          </a>
        </div>
      </td>
    </tr>
  );
}
