'use client';
import { ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useConfirmDialog } from '@/components/ConfirmDialog';
import { API_ROUTES } from '@/config/routes';
import {
  bookmarkFilterOptions,
  bookmarkQuestionHtml,
  bookmarkSubjectLabel,
  bookmarkTestTitle,
  filterBookmarks,
  paginateBookmarks,
  plainPreview,
  type ClientBookmark,
} from '@/lib/bookmark-table';
import { formatQuestionTarget, viewQuestionLabel } from '@/lib/a11y-labels';
import { dashboardCopy } from '@/lib/i18n';
import type { Lang } from '@/types/domain';
import { BookmarkDialog } from './BookmarkDialog';
import { formatCopy } from './format';

const PAGE_SIZE = 5;
const checkboxWrap = 'inline-flex h-11 w-11 cursor-pointer items-center justify-center';
const checkboxInput = 'h-4 w-4 accent-blue-600';
const selectClass = 'site-field min-h-[44px] min-w-0 max-w-full px-3 text-sm';
const viewButton =
  'inline-flex min-h-[44px] items-center justify-center rounded-lg border border-blue-200 px-4 text-sm font-bold text-[var(--site-brand)] hover:bg-blue-50 disabled:opacity-50';

function isOkBody(body: unknown): boolean {
  return typeof body === 'object' && body !== null && 'ok' in body && body.ok === true;
}

function Checkbox({
  checked,
  indeterminate = false,
  label,
  onChange,
}: {
  checked: boolean;
  indeterminate?: boolean;
  label: string;
  onChange: () => void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = indeterminate;
  }, [indeterminate]);
  return (
    <label className={checkboxWrap}>
      <input
        ref={ref}
        type="checkbox"
        className={checkboxInput}
        aria-label={label}
        checked={checked}
        onChange={onChange}
      />
    </label>
  );
}

export function BookmarksView({
  bookmarks,
  lang,
}: {
  bookmarks: readonly ClientBookmark[];
  lang: Lang;
}) {
  const router = useRouter();
  const c = dashboardCopy[lang];
  const [query, setQuery] = useState('');
  const [subject, setSubject] = useState('all');
  const [test, setTest] = useState('all');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [dialogItem, setDialogItem] = useState<ClientBookmark | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { confirm, dialog: confirmDialog } = useConfirmDialog(lang);

  const pageOptions = useMemo(() => bookmarkFilterOptions(bookmarks, lang), [bookmarks, lang]);
  const filtered = useMemo(
    () => filterBookmarks(bookmarks, { query, subject, test }, lang),
    [bookmarks, query, subject, test, lang],
  );
  const paged = useMemo(() => paginateBookmarks(filtered, page, PAGE_SIZE), [filtered, page]);
  const pageIds = useMemo(() => paged.items.map((row) => row.question_id), [paged.items]);
  const allOnPageSelected = pageIds.length > 0 && pageIds.every((id) => selected.has(id));
  const someOnPageSelected = pageIds.some((id) => selected.has(id));

  function resetFilters() {
    setQuery('');
    setSubject('all');
    setTest('all');
    setPage(1);
  }

  function toggleOne(id: string) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function togglePage() {
    setSelected((current) => {
      const next = new Set(current);
      for (const id of pageIds) {
        if (allOnPageSelected) next.delete(id);
        else next.add(id);
      }
      return next;
    });
  }

  async function removeSelected() {
    const ids = [...selected];
    if (ids.length === 0) return;
    const confirmed = await confirm({
      title: c.removeSelected,
      message: formatCopy(c.removeSelectedConfirm, { n: ids.length }),
      confirmLabel: c.removeSelected,
      tone: 'danger',
    });
    if (!confirmed) return;
    setBusy(true);
    setError(null);
    try {
      for (const id of ids) {
        const response = await fetch(`${API_ROUTES.bookmarks}?questionId=${encodeURIComponent(id)}`, {
          method: 'DELETE',
        });
        if (!response.ok || !isOkBody(await response.json())) throw new Error();
      }
      setSelected(new Set());
      router.refresh();
    } catch {
      setError(c.error);
    } finally {
      setBusy(false);
    }
  }

  function previewFor(row: ClientBookmark): string {
    const preview = plainPreview(bookmarkQuestionHtml(row, lang));
    return preview || c.missing;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 sm:text-3xl">{c.bookmarks}</h1>
        <p className="mt-1 text-slate-600">{c.bookmarksIntro}</p>
      </div>

      {bookmarks.length === 0 ? (
        <p className="site-card p-5 text-slate-600">{c.noBookmarks}</p>
      ) : (
        <>
          <div className="site-card flex flex-wrap items-center gap-3 p-4">
            <div className="relative min-w-[220px] flex-1">
              <label className="sr-only" htmlFor="bookmark-search">
                {c.searchBookmarks}
              </label>
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              />
              <input
                id="bookmark-search"
                type="search"
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setPage(1);
                }}
                placeholder={c.searchBookmarks}
                className="site-field min-h-[44px] w-full pl-10 pr-3 text-sm"
              />
            </div>
            <label className="flex min-w-0 max-w-full items-center gap-2 text-sm font-semibold text-slate-700">
              {c.subjectFilter}
              <select
                id="bookmark-subject"
                value={subject}
                onChange={(event) => {
                  setSubject(event.target.value);
                  setPage(1);
                }}
                className={selectClass}
              >
                <option value="all">{c.allSubjects}</option>
                {pageOptions.subjects.map((option) => (
                  <option key={option.key} value={option.key}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex min-w-0 max-w-full items-center gap-2 text-sm font-semibold text-slate-700">
              {c.testFilter}
              <select
                id="bookmark-test"
                value={test}
                onChange={(event) => {
                  setTest(event.target.value);
                  setPage(1);
                }}
                className={selectClass}
              >
                <option value="all">{c.allTests}</option>
                {pageOptions.tests.map((option) => (
                  <option key={option.key} value={option.key}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800"
            >
              {error}
            </p>
          )}

          {selected.size > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-100 bg-blue-50 px-4 py-2.5">
              <p role="status" className="text-sm font-bold text-blue-900">
                {formatCopy(c.selectedCount, { n: selected.size })}
              </p>
              <button
                type="button"
                disabled={busy}
                onClick={() => void removeSelected()}
                className="site-button-secondary inline-flex min-h-[44px] items-center px-4 text-sm font-bold disabled:opacity-50"
              >
                {c.removeSelected}
              </button>
            </div>
          )}

          {filtered.length === 0 ? (
            <div className="site-card space-y-3 p-5">
              <p className="text-slate-600">{c.noMatchingBookmarks}</p>
              <button
                type="button"
                onClick={resetFilters}
                className="site-button-secondary inline-flex min-h-[44px] items-center px-4 text-sm font-bold"
              >
                {c.clearFilters}
              </button>
            </div>
          ) : (
            <>
              <div className="site-card hidden overflow-hidden p-0 md:block">
                <table className="w-full text-sm">
                  <caption className="sr-only">{c.bookmarks}</caption>
                  <thead>
                    <tr className="border-b border-slate-100 text-left text-xs font-bold uppercase tracking-wide text-slate-600">
                      <th scope="col" className="w-12 pl-2">
                        <Checkbox
                          checked={allOnPageSelected}
                          indeterminate={someOnPageSelected && !allOnPageSelected}
                          label={c.selectAllPage}
                          onChange={togglePage}
                        />
                      </th>
                      <th scope="col" className="px-3 py-3">
                        {c.qNo}
                      </th>
                      <th scope="col" className="px-3 py-3">
                        {c.questionPreview}
                      </th>
                      <th scope="col" className="px-3 py-3">
                        {c.subject}
                      </th>
                      <th scope="col" className="px-3 py-3">
                        {c.fromTest}
                      </th>
                      <th scope="col" className="px-3 py-3">
                        {c.action}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {paged.items.map((row) => {
                      const preview = previewFor(row);
                      const subjectLabel = bookmarkSubjectLabel(row, lang);
                      const testTitle = bookmarkTestTitle(row, lang);
                      return (
                        <tr key={row.question_id} className="align-middle">
                          <td className="pl-2">
                            <Checkbox
                              checked={selected.has(row.question_id)}
                              label={formatCopy(c.selectBookmark, { title: preview })}
                              onChange={() => toggleOne(row.question_id)}
                            />
                          </td>
                          <td className="whitespace-nowrap px-3 py-3 font-semibold text-slate-700">
                            {row.paper ? `Q. ${row.paper.qNo}` : '—'}
                          </td>
                          <td className="max-w-md px-3 py-3">
                            <p className="line-clamp-2 font-medium text-slate-900">{preview}</p>
                          </td>
                          <td className="px-3 py-3 text-slate-700">
                            {subjectLabel ?? '—'}
                          </td>
                          <td className="px-3 py-3 text-slate-700">
                            {testTitle ?? '—'}
                          </td>
                          <td className="px-3 py-3">
                            <button
                              type="button"
                              aria-label={viewQuestionLabel(
                                formatQuestionTarget(row.paper?.qNo, preview, lang),
                                lang,
                              )}
                              onClick={() => setDialogItem(row)}
                              className={viewButton}
                            >
                              {c.view}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <ul className="site-card divide-y divide-slate-100 p-0 md:hidden">
                {paged.items.map((row) => {
                  const preview = previewFor(row);
                  const subjectLabel = bookmarkSubjectLabel(row, lang);
                  const testTitle = bookmarkTestTitle(row, lang);
                  return (
                    <li key={row.question_id} className="flex items-start gap-2 p-3">
                      <Checkbox
                        checked={selected.has(row.question_id)}
                        label={formatCopy(c.selectBookmark, { title: preview })}
                        onChange={() => toggleOne(row.question_id)}
                      />
                      <div className="min-w-0 flex-1 space-y-1">
                        <p className="text-xs font-bold text-slate-600">
                          {row.paper ? `Q. ${row.paper.qNo}` : '—'}
                        </p>
                        <p className="line-clamp-2 text-sm font-medium text-slate-900">
                          {preview}
                        </p>
                        <p className="text-xs text-slate-600">
                          {subjectLabel ?? '—'}
                          {' · '}
                          {testTitle ?? '—'}
                        </p>
                      </div>
                      <button
                        type="button"
                        aria-label={viewQuestionLabel(
                          formatQuestionTarget(row.paper?.qNo, preview, lang),
                          lang,
                        )}
                        onClick={() => setDialogItem(row)}
                        className={viewButton}
                      >
                        {c.view}
                      </button>
                    </li>
                  );
                })}
              </ul>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-slate-600">
                  {formatCopy(c.showingBookmarks, {
                    from: paged.from,
                    to: paged.to,
                    total: paged.total,
                  })}
                </p>
                <nav aria-label={c.pagination} className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    aria-label={c.previousPage}
                    disabled={paged.page <= 1}
                    onClick={() => setPage(paged.page - 1)}
                    className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  </button>
                  {Array.from({ length: paged.pageCount }, (_, index) => index + 1).map((n) => (
                    <button
                      key={n}
                      type="button"
                      aria-label={formatCopy(c.pageNumber, { n })}
                      aria-current={n === paged.page ? 'page' : undefined}
                      onClick={() => setPage(n)}
                      className={
                        n === paged.page
                          ? 'min-h-[44px] min-w-[44px] rounded-lg bg-blue-600 text-sm font-bold text-white'
                          : 'min-h-[44px] min-w-[44px] rounded-lg border border-slate-200 bg-white text-sm font-bold text-slate-700 hover:bg-slate-50'
                      }
                    >
                      {n}
                    </button>
                  ))}
                  <button
                    type="button"
                    aria-label={c.nextPage}
                    disabled={paged.page >= paged.pageCount}
                    onClick={() => setPage(paged.page + 1)}
                    className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                  >
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </nav>
              </div>
            </>
          )}

          {dialogItem && (
            <BookmarkDialog
              item={dialogItem}
              lang={lang}
              onClose={() => setDialogItem(null)}
              onChanged={() => router.refresh()}
            />
          )}
          {confirmDialog}
        </>
      )}
    </div>
  );
}
