'use client';
import Image from 'next/image';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { bookmarkPrefix, loadGuestBookmarks, reviewCopy, setGuestBookmark } from '@/lib/review-bookmarks';
import { questionReportHref } from '@/lib/question-report';
import { API_ROUTES, ROUTES } from '@/config/routes';
import { RichText } from '@/components/RichText';
import { QuestionSource } from '@/components/QuestionSource';
import { formatMarkNumber } from '@/lib/cbt';
import { t } from '@/lib/i18n';
import { formatTopicTitleEn } from '@/lib/question-prose';
import type { Lang, SolutionQuestion, TestSummary } from '@/types/domain';
import { partLabel } from './ChapterTable';

type ReviewProps = {
  lang: Lang;
  authenticated: boolean;
  test: TestSummary;
  onToast: (message: string) => void;
};
export type ReviewFilter = 'all' | 'right' | 'wrong' | 'unattempted' | 'marked' | 'bookmarked';

export type ReviewFilterCounts = Record<ReviewFilter, number>;

export type VisibleReviewItem = {
  q: SolutionQuestion;
  index: number;
};

function status(q: SolutionQuestion) {
  if (q.selectedIndex === undefined) return 'unknown';
  if (q.selectedIndex === null) return 'unattempted';
  return q.correctIndex === q.selectedIndex ? 'right' : 'wrong';
}

export function computeReviewFilters(
  solutions: readonly SolutionQuestion[],
  ids: ReadonlySet<string>,
  filter: ReviewFilter,
): { counts: ReviewFilterCounts; visible: VisibleReviewItem[] } {
  const counts: ReviewFilterCounts = {
    all: solutions.length,
    right: 0,
    wrong: 0,
    unattempted: 0,
    marked: 0,
    bookmarked: 0,
  };
  const visible: VisibleReviewItem[] = [];

  for (let index = 0; index < solutions.length; index += 1) {
    const q = solutions[index];
    if (!q) continue;

    const kind = status(q);
    if (kind === 'right') counts.right += 1;
    else if (kind === 'wrong') counts.wrong += 1;
    else if (kind === 'unattempted') counts.unattempted += 1;

    const isMarked = q.markedForReview === true;
    if (isMarked) counts.marked += 1;

    const isBookmarked = ids.has(q.id);
    if (isBookmarked) counts.bookmarked += 1;

    const isVisible =
      filter === 'all'
        ? true
        : filter === 'bookmarked'
          ? isBookmarked
          : filter === 'marked'
            ? isMarked
            : kind === filter;

    if (isVisible) {
      visible.push({ q, index });
    }
  }

  return { counts, visible };
}

export function QuestionReview({
  solutions,
  lang,
  authenticated,
  test,
  onToast,
}: ReviewProps & { solutions: SolutionQuestion[] }) {
  const [filter, setFilter] = useState<ReviewFilter>('all');
  const hi = lang === 'hi';
  const [guestIds, setGuestIds] = useState(() => new Set<string>());
  const [accountIds, setAccountIds] = useState(() => new Set<string>());
  const ids = authenticated ? accountIds : guestIds;
  const copy = reviewCopy[lang];
  const onToastRef = useRef(onToast);
  useEffect(() => {
    onToastRef.current = onToast;
  }, [onToast]);
  const handleToast = useCallback((message: string) => {
    onToastRef.current(message);
  }, []);
  useEffect(() => {
    if (authenticated) return;
    function reload(event?: StorageEvent) {
      if (event?.key && !event.key.startsWith(bookmarkPrefix)) return;
      try {
        setGuestIds(loadGuestBookmarks(solutions.map(q => q.id), window.localStorage));
      } catch {
        // Private browsing may deny access. Report the error on a save attempt.
        setGuestIds(new Set());
      }
    }
    reload();
    window.addEventListener('storage', reload);
    return () => window.removeEventListener('storage', reload);
  }, [solutions, authenticated]);
  const updateBookmark = useCallback(
    (id: string, save: boolean) => {
      if (!authenticated) {
        try {
          setGuestBookmark(id, save, window.localStorage);
        } catch {
          handleToast(copy.failed);
          return;
        }
        handleToast(save ? copy.saved : copy.removed);
      }
      const update = authenticated ? setAccountIds : setGuestIds;
      update((previous) => {
        const next = new Set(previous);
        if (save) next.add(id);
        else next.delete(id);
        return next;
      });
    },
    [authenticated, copy, handleToast],
  );
  const { counts, visible } = useMemo(
    () => computeReviewFilters(solutions, ids, filter),
    [solutions, ids, filter],
  );
  return (
    <section
      id="question-review-section"
      className="site-card overflow-hidden"
      aria-labelledby="review-heading"
    >
      <div className="p-5 sm:p-6 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span
            className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 mb-1.5"
            data-i18n="reviewBadge"
          >
            {t(lang, 'reviewBadge')}
          </span>
          <a className="ml-3 text-sm font-bold text-blue-700 underline" href={ROUTES.revision}>{t(lang, 'navRevision')} →</a>
          <h2
            id="review-heading"
            className="text-lg sm:text-xl font-extrabold text-[var(--site-navy)]"
            data-i18n="reviewTitle"
          >
            {t(lang, 'reviewTitle').split(' (')[0]}
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5" data-i18n="reviewSub">
            {hi
              ? 'अपने उत्तर, सही विकल्प और उपलब्ध समाधान देखें।'
              : 'Review your answers, correct options and available solutions.'}
          </p>
        </div>

        <div className="no-print flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            data-qfilter="all"
            onClick={() => setFilter('all')}
            aria-pressed={filter === 'all'}
            className={
              filter === 'all'
                ? 'q-tab px-3 py-1.5 rounded-xl text-xs font-bold bg-[var(--site-navy)] text-white border border-[var(--site-navy)]'
                : 'q-tab px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-100 text-slate-700 border border-slate-200'
            }
          >
            <span data-i18n="qTabAll">{t(lang, 'qTabAll')}</span> (
            <span id="q-count-all">{counts.all}</span>)
          </button>
          <button
            type="button"
            data-qfilter="right"
            onClick={() => setFilter('right')}
            aria-pressed={filter === 'right'}
            className={
              filter === 'right'
                ? 'q-tab px-3 py-1.5 rounded-xl text-xs font-bold bg-[var(--site-navy)] text-white border border-[var(--site-navy)]'
                : 'q-tab px-3 py-1.5 rounded-xl text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200'
            }
          >
            <span data-i18n="qTabRight">{t(lang, 'qTabRight')}</span> (
            <span id="q-count-right">{counts.right}</span>)
          </button>
          <button
            type="button"
            data-qfilter="wrong"
            onClick={() => setFilter('wrong')}
            aria-pressed={filter === 'wrong'}
            className={
              filter === 'wrong'
                ? 'q-tab px-3 py-1.5 rounded-xl text-xs font-bold bg-[var(--site-navy)] text-white border border-[var(--site-navy)]'
                : 'q-tab px-3 py-1.5 rounded-xl text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200'
            }
          >
            <span data-i18n="qTabWrong">{t(lang, 'qTabWrong')}</span> (
            <span id="q-count-wrong">{counts.wrong}</span>)
          </button>
          <button
            type="button"
            data-qfilter="unattempted"
            onClick={() => setFilter('unattempted')}
            aria-pressed={filter === 'unattempted'}
            className={
              filter === 'unattempted'
                ? 'q-tab px-3 py-1.5 rounded-xl text-xs font-bold bg-[var(--site-navy)] text-white border border-[var(--site-navy)]'
                : 'q-tab px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200'
            }
          >
            <span data-i18n="qTabSkip">{t(lang, 'qTabSkip')}</span> (
            <span id="q-count-skip">{counts.unattempted}</span>)
          </button>
          {(['marked', 'bookmarked'] as const).map(key => (
            <button
              key={key}
              type="button"
              data-qfilter={key}
              onClick={() => setFilter(key)}
              aria-pressed={filter === key}
              className={filter === key
                ? 'q-tab px-3 py-1.5 rounded-xl text-xs font-bold bg-[var(--site-navy)] text-white border border-[var(--site-navy)]'
                : 'q-tab px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200'}
            >
              {copy[key]} ({counts[key]})
            </button>
          ))}
        </div>
      </div>

      <div id="question-review-list" className="p-5 sm:p-6 space-y-5 bg-slate-50/40">
        {visible.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-600">
            <p>
              {hi
                ? 'इस फ़िल्टर से मेल खाने वाला कोई प्रश्न नहीं मिला।'
                : 'No questions match this filter.'}
            </p>
            {filter !== 'all' ? (
              <button
                type="button"
                onClick={() => setFilter('all')}
                className="mt-3 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-bold text-[var(--site-brand)] hover:bg-blue-100"
              >
                {hi ? 'सभी प्रश्न दिखाएँ' : 'Show All Questions'}
              </button>
            ) : null}
          </div>
        ) : (
          visible.map(({ q, index }) => (
            <ReviewCard
              key={q.id}
              q={q}
              index={index}
              lang={lang}
              test={test}
              authenticated={authenticated}
              saved={ids.has(q.id)}
              onChange={updateBookmark}
              onToast={handleToast}
            />
          ))
        )}
      </div>
    </section>
  );
}
export const ReviewCard = memo(function ReviewCard({
  q,
  index,
  lang,
  test,
  authenticated,
  onToast,
  saved,
  onChange,
}: ReviewProps & { q: SolutionQuestion; index: number; saved: boolean; onChange: (id: string, save: boolean) => void }) {
  const [saving, setSaving] = useState(false);
  const hi = lang === 'hi';
  const qText = (hi ? q.textHi ?? q.textEn : q.textEn ?? q.textHi) ?? '';
  const opts = (hi ? q.optionsHi ?? q.optionsEn : q.optionsEn ?? q.optionsHi) ?? [];
  const sol = hi ? q.explanationHi ?? q.explanationEn : q.explanationEn ?? q.explanationHi;
  const passage = hi ? (q.passageHi ?? q.passageEn) : q.passageEn ?? q.passageHi;
  const chap = hi ? q.chapterNameHi : q.chapterNameEn ? formatTopicTitleEn(q.chapterNameEn) : null;
  const reportHref = questionReportHref(test, q, index + 1, lang);
  const kind = status(q);
  const pill =
    kind === 'right'
      ? [
          'bg-emerald-50 text-emerald-700 border-emerald-200',
          '✓ ' + t(lang, 'lblRight') + ' (+' + formatMarkNumber(test.marksCorrect) + ')',
        ]
      : kind === 'wrong'
        ? [
            'bg-rose-50 text-rose-700 border-rose-200',
            '✗ ' + t(lang, 'lblWrong') + ' (-' + formatMarkNumber(test.marksWrong) + ')',
          ]
        : [
            'bg-slate-100 text-slate-600 border-slate-200',
            kind === 'unknown'
              ? hi
                ? 'उत्तर उपलब्ध नहीं'
                : 'Answer unavailable'
              : '– ' + t(lang, 'lblSkipped') + ' (0.00)',
          ];
  const statusPill = (
    <span className={'px-2.5 py-0.5 rounded-full text-xs font-extrabold border ' + pill[0]}>{pill[1]}</span>
  );
  async function bookmark() {
    if (!authenticated) {
      onChange(q.id, !saved);
      return;
    }
    setSaving(true);
    try {
      const response = await fetch(API_ROUTES.bookmarks, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ questionId: q.id }),
      });
      if (!response.ok) throw new Error();
      onChange(q.id, true);
    } catch {
      onToast(hi ? 'बुकमार्क सहेजा नहीं जा सका।' : 'Could not save bookmark.');
    } finally {
      setSaving(false);
    }
  }
  const letters = ['A', 'B', 'C', 'D'];
  const optionsHtml = opts.map((opt, idx) => {
    const isCorrect = idx === q.correctIndex;
    const selected = idx === q.selectedIndex;
    const isUserWrong = selected && !isCorrect;
    const cls = isUserWrong
      ? 'border-rose-500 bg-rose-50/70 text-rose-950 font-semibold'
      : isCorrect
        ? selected
          ? 'border-emerald-500 bg-emerald-50/70 text-emerald-950 font-semibold'
          : 'border-emerald-400 bg-emerald-50/40 text-emerald-950 font-semibold'
        : 'border-slate-200 bg-white text-slate-700';
    const tag = (isCorrect || selected) && (
      <span
        className={
          'text-[11px] font-bold bg-white px-2 py-0.5 rounded border ' +
          (isUserWrong ? 'text-rose-700 border-rose-200' : 'text-emerald-700 border-emerald-200')
        }
      >
        {isUserWrong ? '✗ ' : '✓ '}
        {t(lang, selected ? 'yourAnswer' : 'correctAnswer')}
      </span>
    );
    return (
      <div
        key={idx}
        className={`px-3.5 py-2.5 rounded-xl border ${cls} flex items-center justify-between gap-2 text-xs sm:text-sm`}
      >
        <div className="flex items-center gap-2">
          <span
            className={`w-5 h-5 rounded flex items-center justify-center text-[11px] font-extrabold ${isCorrect ? 'bg-[var(--status-success-bg)] text-white' : isUserWrong ? 'bg-[var(--status-danger-bg)] text-white' : 'bg-slate-100 text-slate-600'}`}
          >
            {letters[idx]}
          </span>
          <RichText html={opt} questionProse />
        </div>
        {tag}
      </div>
    );
  });
  return (
    <article className="print-break-avoid bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
        <div className="flex flex-wrap items-center gap-2">
          <span className="px-2.5 py-0.5 rounded-lg bg-[var(--site-navy)] text-white text-xs font-extrabold">
            Q.{index + 1}
          </span>
          <span className="text-xs font-bold text-[var(--site-brand)]">{partLabel(lang, q.sectionCode)}</span>
          <span className="text-xs font-semibold text-slate-500">• {chap}</span>
          <QuestionSource lang={lang} provenance={q.provenance} />
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-slate-500">
            {q.timeSpentSec === undefined ? null : q.timeSpentSec + 's'}
          </span>
          {statusPill}
        </div>
      </div>

      <RichText html={passage ?? ''} className="mt-3 text-sm" />
      <RichText html={qText} questionProse className="mt-3 text-sm sm:text-base font-bold text-[var(--site-navy)] leading-relaxed" />
      {q.imageUrl && (
        <Image
          src={q.imageUrl}
          alt={hi ? 'प्रश्न का चित्र' : 'Question diagram'}
          width={600}
          height={400}
          unoptimized
          className="max-h-80 w-auto max-w-full object-contain"
        />
      )}

      <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5">{optionsHtml}</div>

      {sol && (
        <details className="mt-4 p-3.5 rounded-xl bg-blue-50/60 border border-blue-100">
          <summary className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--site-brand)] mb-1">
            {t(lang, 'solTitle')}
          </summary>
          <RichText className="text-xs sm:text-sm text-slate-700 leading-relaxed" html={sol} />
        </details>
      )}

      <div className="no-print mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center gap-2">
        {q.links?.short && (
          <a
            href={q.links.short}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold transition-colors"
          >
            ▶ {t(lang, 'btnYtShort')}
          </a>
        )}
        {q.links?.doubt && (
          <a
            href={q.links.doubt}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-xs font-bold transition-colors"
          >
            💬 {t(lang, 'btnFbDoubt')}
          </a>
        )}
        <button
          className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-bold"
          type="button"
          aria-pressed={saved}
          disabled={saving || (authenticated && saved)}
          onClick={bookmark}
        >
          {saved ? (authenticated ? (hi ? 'सहेजा गया' : 'Bookmarked') : reviewCopy[lang].remove) : hi ? 'बुकमार्क' : 'Bookmark'}
        </button>
        <a
          href={reportHref}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-blue-300 hover:text-blue-700 transition-colors"
        >
          {hi ? 'त्रुटि रिपोर्ट करें' : 'Report Question'}
        </a>
      </div>
    </article>
  );
});
