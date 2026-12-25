'use client';

import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Clock,
  FileText,
  Info,
  Loader2,
  RotateCcw,
  Search,
  ShieldCheck,
} from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { DataTable } from '@/components/AccessibleTable';
import { RichText } from '@/components/RichText';
import { QuestionSource } from '@/components/QuestionSource';
import {
  API_ROUTES,
  ROUTES,
  ntpcTrackChapterPath,
  ntpcTrackHubPath,
  ntpcTrackMockDetailPath,
  ntpcTrackMockListPath,
  ntpcTrackPyqDetailPath,
  ntpcTrackPyqListPath,
  resultPath,
} from '@/config/routes';
import { formatMarkNumber } from '@/lib/cbt';
import { questionSourceCopy } from '@/lib/i18n';
import {
  DETAIL_PREVIEW_QUESTION_LIMIT,
  availableLanguages,
  computePublicSectionBreakdown,
  formatMarksRule,
  getNtpcHubCopy,
  resolveDirectLaunchHref,
  type GraduateMockItem,
  type GraduateShiftItem,
  type NtpcPaperPreview,
  type NtpcTrack,
} from '@/lib/ntpc-graduate';
import { readPaperProgress, unattempted, type PaperProgress } from '@/lib/pyq-progress';
import type { CatalogTest } from '@/server/catalog';
import type { Lang, PaperPayload } from '@/types/domain';
import { GraduatePageChrome } from './GraduatePageChrome';

type ApiPaperEnvelope =
  | { ok: true; data: PaperPayload }
  | { ok: false; error: { code?: string; message?: string } };

type Props = {
  track?: NtpcTrack;
  kind: 'pyq' | 'mock';
  item: GraduateShiftItem | GraduateMockItem;
  requestedLang: Lang | null;
  initialPreview: NtpcPaperPreview | null;
  relatedShifts: GraduateShiftItem[];
  relatedMocks: GraduateMockItem[];
};

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

export function needsFullPaperFetch(params: {
  activeTestSlug: string | null;
  hasLoadedPaper: boolean;
  hasError: boolean;
  lang: Lang;
  initialPreview: NtpcPaperPreview | null;
  visibleCount: number;
  sectionFilter: string;
  query: string;
}): boolean {
  const {
    activeTestSlug,
    hasLoadedPaper,
    hasError,
    lang,
    initialPreview,
    visibleCount,
    sectionFilter,
    query,
  } = params;
  if (!activeTestSlug || hasLoadedPaper || hasError) return false;
  if (!initialPreview || initialPreview.language !== lang) return true;
  if (initialPreview.questions.length >= initialPreview.totalQuestions) return false;
  return (
    visibleCount > DETAIL_PREVIEW_QUESTION_LIMIT ||
    sectionFilter !== 'all' ||
    query.trim().length > 0
  );
}

export async function fetchPublicPaper(
  testSlug: string,
  signal?: AbortSignal,
): Promise<PaperPayload> {
  const response = await fetch(API_ROUTES.mockPaper(testSlug), {
    headers: { accept: 'application/json' },
    signal,
  });
  const body = (await response.json().catch(() => null)) as ApiPaperEnvelope | null;
  if (
    response.ok &&
    body?.ok &&
    body.data?.test &&
    Array.isArray(body.data.questions) &&
    Array.isArray(body.data.sections)
  ) {
    return body.data;
  }
  throw new Error(
    (body?.ok === false ? body.error?.message : null) ??
      'Could not load the full paper. Please try again.',
  );
}

export function GraduatePaperDetailClient({
  track = 'graduate',
  kind,
  item,
  requestedLang,
  initialPreview,
  relatedShifts,
  relatedMocks,
}: Props) {
  const langs = availableLanguages(item);
  const defaultLang: Lang =
    requestedLang && ((requestedLang === 'en' && langs.en) || (requestedLang === 'hi' && langs.hi))
      ? requestedLang
      : langs.en
        ? 'en'
        : 'hi';
  const initialLang: Lang = initialPreview?.language ?? defaultLang;

  const [lang, setLang] = useState<Lang>(initialLang);
  const [sectionFilter, setSectionFilter] = useState<string>('all');
  const [query, setQuery] = useState('');
  const [visibleCount, setVisibleCount] = useState(DETAIL_PREVIEW_QUESTION_LIMIT);
  const [progress, setProgress] = useState<PaperProgress>(unattempted);
  const [loadedPapers, setLoadedPapers] = useState<Record<string, PaperPayload>>({});
  const [loadingSlug, setLoadingSlug] = useState<string | null>(null);
  const [errorBySlug, setErrorBySlug] = useState<Record<string, string>>({});
  const [retryNonce, setRetryNonce] = useState(0);

  const c = getNtpcHubCopy(track, lang);
  const d = c.detail;
  const hubHref = ntpcTrackHubPath(track);
  const pyqListHref = ntpcTrackPyqListPath(track);
  const mockListHref = ntpcTrackMockListPath(track);

  const activeTest: CatalogTest | null =
    lang === 'hi'
      ? (item.hiTest ?? (item as GraduateMockItem).bilingualTest ?? item.enTest)
      : (item.enTest ?? (item as GraduateMockItem).bilingualTest ?? item.hiTest);
  const activeTestSlug = activeTest?.slug ?? null;
  const activeFullPaper = activeTestSlug ? (loadedPapers[activeTestSlug] ?? null) : null;
  const isUsingInitialPreview = Boolean(
    !activeFullPaper && initialPreview && initialPreview.language === lang,
  );

  const clearErrorForSlug = useCallback((slug: string | null) => {
    if (!slug) return;
    setErrorBySlug((prev) => {
      if (!(slug in prev)) return prev;
      const next = { ...prev };
      delete next[slug];
      return next;
    });
  }, []);

  const handleRetry = useCallback(() => {
    clearErrorForSlug(activeTestSlug);
    setRetryNonce((prev) => prev + 1);
  }, [activeTestSlug, clearErrorForSlug]);

  const handleLanguageChange = useCallback(
    (nextLang: Lang) => {
      setLang(nextLang);
      const nextTest: CatalogTest | null =
        nextLang === 'hi'
          ? (item.hiTest ?? (item as GraduateMockItem).bilingualTest ?? item.enTest)
          : (item.enTest ?? (item as GraduateMockItem).bilingualTest ?? item.hiTest);
      clearErrorForSlug(nextTest?.slug ?? null);
    },
    [item, clearErrorForSlug],
  );

  const shouldFetchFullPaper = needsFullPaperFetch({
    activeTestSlug,
    hasLoadedPaper: Boolean(activeFullPaper),
    hasError: Boolean(activeTestSlug && errorBySlug[activeTestSlug]),
    lang,
    initialPreview,
    visibleCount,
    sectionFilter,
    query,
  });

  useEffect(() => {
    if (!shouldFetchFullPaper || !activeTestSlug) return;
    const controller = new AbortController();
    setLoadingSlug(activeTestSlug);

    void fetchPublicPaper(activeTestSlug, controller.signal)
      .then((paper) => {
        if (controller.signal.aborted) return;
        setLoadedPapers((prev) => ({ ...prev, [activeTestSlug]: paper }));
        setErrorBySlug((prev) => {
          if (!(activeTestSlug in prev)) return prev;
          const next = { ...prev };
          delete next[activeTestSlug];
          return next;
        });
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        const message = err instanceof Error && err.message ? err.message : d.loadPaperError;
        setErrorBySlug((prev) => ({ ...prev, [activeTestSlug]: message }));
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoadingSlug((prev) => (prev === activeTestSlug ? null : prev));
        }
      });

    return () => {
      controller.abort();
    };
  }, [shouldFetchFullPaper, activeTestSlug, retryNonce, d.loadPaperError]);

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

  const sections = useMemo(() => {
    if (activeFullPaper) return computePublicSectionBreakdown(activeFullPaper, lang);
    if (isUsingInitialPreview && initialPreview) return initialPreview.sections;
    return [];
  }, [activeFullPaper, isUsingInitialPreview, initialPreview, lang]);

  const sourceQuestions = useMemo(() => {
    if (activeFullPaper) return activeFullPaper.questions;
    if (isUsingInitialPreview && initialPreview) return initialPreview.questions;
    return [];
  }, [activeFullPaper, isUsingInitialPreview, initialPreview]);

  const filteredQuestions = useMemo(() => {
    const qLower = query.trim().toLowerCase();
    return sourceQuestions
      .map((question, idx) => ({ question, number: idx + 1 }))
      .filter(({ question }) => {
        if (sectionFilter !== 'all' && question.sectionCode !== sectionFilter) return false;
        if (!qLower) return true;
        const promptText =
          (lang === 'hi' ? question.textHi ?? question.textEn : question.textEn ?? question.textHi) ?? '';
        const chapterText =
          (lang === 'hi'
            ? question.topic?.nameHi ?? question.topic?.nameEn
            : question.topic?.nameEn ?? question.topic?.nameHi) ?? '';
        return `${promptText} ${chapterText}`.toLowerCase().includes(qLower);
      });
  }, [sourceQuestions, sectionFilter, query, lang]);

  const isUnfilteredPreview =
    isUsingInitialPreview && sectionFilter === 'all' && query.trim().length === 0;
  const totalMatchingCount = isUnfilteredPreview
    ? (initialPreview?.totalQuestions ?? filteredQuestions.length)
    : filteredQuestions.length;
  const remainingCount = Math.max(0, totalMatchingCount - visibleCount);
  const isLoadingPaper = Boolean(activeTestSlug && loadingSlug === activeTestSlug);
  const activeError = activeTestSlug ? (errorBySlug[activeTestSlug] ?? null) : null;

  const title = lang === 'hi' ? item.titleHi : item.titleEn;
  const directHref = resolveDirectLaunchHref(item, lang) ?? hubHref;
  const marksPositive =
    activeFullPaper?.test.marksCorrect ??
    initialPreview?.marksCorrect ??
    (activeTest ? Number(activeTest.marksCorrect) : 1);
  const marksNegative =
    activeFullPaper?.test.marksWrong ??
    initialPreview?.marksWrong ??
    (activeTest ? Number(activeTest.marksWrong) : 0.3333333333);

  return (
    <GraduatePageChrome
      lang={lang}
      onLanguageChange={handleLanguageChange}
      track={track}
      activeNavHref={kind === 'pyq' ? ROUTES.rrbNtpcGraduatePyq : ROUTES.mockTests}
    >
      <div className="grad-container">
        <nav aria-label="Breadcrumb" className="grad-breadcrumb">
          <Link href={ROUTES.home} prefetch={false}>
            {c.bcHome}
          </Link>
          <span aria-hidden="true">/</span>
          <Link href={hubHref} prefetch={false}>
            {c.bcGraduate}
          </Link>
          <span aria-hidden="true">/</span>
          <Link href={kind === 'pyq' ? pyqListHref : mockListHref} prefetch={false}>
            {kind === 'pyq' ? c.bcPyqs : c.bcMocks}
          </Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{title}</span>
        </nav>

        {/* Paper Hero */}
        <section className="grad-card p-5 sm:p-6">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="grad-authority">{c.authority}</span>
                <span className="rounded-md bg-[var(--grad-tint)] px-2 py-0.5 text-xs font-bold text-[var(--study-ink)]">
                  {item.stage === 'cbt2' ? c.cbt2Tab : c.cbt1Tab}
                </span>
              </div>
              <h1 className="grad-hero-title mt-1.5">
                {kind === 'pyq'
                  ? lang === 'hi'
                    ? (item as GraduateShiftItem).fullTitleHi
                    : (item as GraduateShiftItem).fullTitleEn
                  : title}
              </h1>
              {kind === 'pyq' && <p className="mt-2 text-sm text-[var(--study-muted)]">{questionSourceCopy[lang].paper}</p>}

              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs sm:text-sm font-semibold text-[var(--study-muted)] tabular">
                <span className="inline-flex items-center gap-1.5">
                  <FileText size={15} aria-hidden="true" className="text-[var(--study-link)]" />
                  {item.totalQuestions} {lang === 'hi' ? 'प्रश्न' : 'Questions'}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Clock size={15} aria-hidden="true" className="text-[var(--study-link)]" />
                  {item.durationMin} {lang === 'hi' ? 'मिनट' : 'Minutes'}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <ClipboardList size={15} aria-hidden="true" className="text-[var(--study-link)]" />
                  {formatMarksRule(marksPositive, marksNegative, lang)}
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-2.5 sm:items-end flex-none">
              <div className="flex min-w-0 flex-wrap items-center gap-2.5">
                <div
                  className="grad-lang-seg"
                  role="group"
                  aria-label="Select exam language"
                >
                  <button
                    type="button"
                    className="grad-lang-opt"
                    aria-pressed={lang === 'en'}
                    disabled={!langs.en}
                    onClick={() => handleLanguageChange('en')}
                  >
                    {c.langEn}
                  </button>
                  <button
                    type="button"
                    className="grad-lang-opt"
                    aria-pressed={lang === 'hi'}
                    disabled={!langs.hi}
                    onClick={() => handleLanguageChange('hi')}
                  >
                    {c.langHi}
                  </button>
                </div>

                <Link href={directHref} prefetch={false} className="grad-launch-btn">
                  <span>{progress.status === 'active' ? d.resumeDirect : d.attemptDirect}</span>
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
              </div>

              {progress.status === 'completed' && activeTest ? (
                <Link
                  href={resultPath(activeTest.slug)}
                  prefetch={false}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 hover:underline"
                >
                  <CheckCircle2 size={14} aria-hidden="true" />
                  <span>
                    {d.savedResultCta}
                    {progress.score !== undefined
                      ? ` (${formatMarkNumber(progress.score)}/${item.totalMarks})`
                      : ''}
                  </span>
                </Link>
              ) : null}
            </div>
          </div>
        </section>

        {/* Subject Distribution & Exam Pattern */}
        <section className="grad-section grad-stage-grid">
          <article className="grad-card p-5">
            <h2 id="pyq-paper-pattern-title" className="font-display text-base font-extrabold text-[var(--study-ink)]">
              {d.patternBoxTitle}
            </h2>
            {sections.length > 0 ? (
              <div className="mt-3 overflow-x-auto" role="region" aria-labelledby="pyq-paper-pattern-title" tabIndex={0}>
                <DataTable caption={d.patternBoxTitle} captionVisuallyHidden className="grad-table tabular">
                  <thead>
                    <tr>
                      <th scope="col">{d.patternCols[0]}</th>
                      <th scope="col" className="text-right">{d.patternCols[1]}</th>
                      <th scope="col" className="text-right">{d.patternCols[2]}</th>
                      <th scope="col" className="text-right">{d.patternCols[3]}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sections.map((sec) => (
                      <tr key={sec.code}>
                        <th scope="row" className="!bg-transparent !font-normal text-left">
                          <div className="font-semibold text-[var(--study-ink)]">{sec.name}</div>
                          {sec.chapters.length > 0 ? (
                            <div className="mt-1 flex flex-wrap gap-1">
                              {sec.chapters.slice(0, 4).map((ch) =>
                                ch.slug ? (
                                  <Link
                                    key={ch.name}
                                    href={ntpcTrackChapterPath(track, ch.slug)}
                                    prefetch={false}
                                    className="rounded bg-[var(--grad-tint)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--study-link)] hover:underline"
                                  >
                                    {ch.name}
                                  </Link>
                                ) : (
                                  <span
                                    key={ch.name}
                                    className="rounded bg-[var(--grad-tint)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--study-muted)]"
                                  >
                                    {ch.name}
                                  </span>
                                ),
                              )}
                            </div>
                          ) : null}
                        </th>
                        <td className="text-right font-mono font-semibold">{sec.questionCount}</td>
                        <td className="text-right font-mono font-semibold">{sec.maxMarks}</td>
                        <td className="text-right font-mono font-semibold">{sec.sharePercent}%</td>
                      </tr>
                    ))}
                  </tbody>
                </DataTable>
              </div>
            ) : (
              <div className="mt-3 overflow-x-auto" role="region" aria-labelledby="pyq-paper-pattern-title" tabIndex={0}>
                <DataTable caption={d.patternBoxTitle} captionVisuallyHidden className="grad-table tabular">
                  <thead>
                    <tr>
                      <th scope="col">{c.patternCols[0]}</th>
                      <th scope="col" className="text-right">{c.patternCols[1]}</th>
                      <th scope="col" className="text-right">{c.patternCols[2]}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {c.patternRows.map(([subj, c1, c2]) => (
                      <tr key={subj}>
                        <th scope="row" className="!bg-transparent !font-normal text-left">{subj}</th>
                        <td className="text-right font-mono">{c1}</td>
                        <td className="text-right font-mono">{c2}</td>
                      </tr>
                    ))}
                  </tbody>
                </DataTable>
              </div>
            )}
          </article>

          <article className="grad-card p-5 flex flex-col justify-between gap-4">
            <div>
              <h2 className="font-display text-base font-extrabold text-[var(--study-ink)] flex items-center gap-2">
                <Info size={17} aria-hidden="true" className="text-[var(--study-link)]" />
                <span>{c.aboutTitle}</span>
              </h2>
              <p className="mt-1.5 text-xs sm:text-sm leading-relaxed text-[var(--study-muted)]">
                {c.aboutDesc}
              </p>
            </div>
            <div className="rounded-xl border border-[var(--study-line)] bg-[var(--study-bg)] p-3.5 text-xs text-[var(--study-ink)] flex items-start gap-2.5">
              <ShieldCheck size={17} aria-hidden="true" className="flex-none text-[var(--grad-tick)] mt-0.5" />
              <p className="leading-relaxed text-[var(--study-muted)]">{d.questionsNotice}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                href={kind === 'pyq' ? pyqListHref : mockListHref}
                prefetch={false}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--study-line)] bg-[var(--study-bg)] px-3 py-1.5 text-xs font-bold text-[var(--study-link)]"
              >
                <ArrowLeft size={14} aria-hidden="true" />
                <span>{kind === 'pyq' ? d.backToAllPyqs : d.backToAllMocks}</span>
              </Link>
            </div>
          </article>
        </section>

        {/* Public Question Paper Preview (NO Answer Keys or Explanations) */}
        <section className="grad-section grad-card p-5" aria-labelledby="detail-questions-heading">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2
                id="detail-questions-heading"
                className="font-display text-lg font-extrabold text-[var(--study-ink)]"
              >
                {d.questionsHeading} ({totalMatchingCount})
              </h2>
            </div>

            <div className="flex min-w-0 flex-wrap items-center gap-2.5">
              {sections.length > 0 ? (
                <div className="grad-seg-tabs" role="group" aria-label="Filter preview by section">
                  <button
                    type="button"
                    className="grad-seg-btn"
                    aria-pressed={sectionFilter === 'all'}
                    onClick={() => {
                      setSectionFilter('all');
                      setVisibleCount(20);
                    }}
                  >
                    {d.allSections}
                  </button>
                  {sections.map((sec) => (
                    <button
                      key={sec.code}
                      type="button"
                      className="grad-seg-btn"
                      aria-pressed={sectionFilter === sec.code}
                      onClick={() => {
                        setSectionFilter(sec.code);
                        setVisibleCount(DETAIL_PREVIEW_QUESTION_LIMIT);
                        clearErrorForSlug(activeTestSlug);
                      }}
                    >
                      {sec.name} ({sec.questionCount})
                    </button>
                  ))}
                </div>
              ) : null}

              <div className="relative w-full sm:w-72">
                <Search
                  size={15}
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--study-muted)]"
                />
                <input
                  type="search"
                  aria-label={d.searchQuestions}
                  placeholder={d.searchQuestions}
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setVisibleCount(DETAIL_PREVIEW_QUESTION_LIMIT);
                    clearErrorForSlug(activeTestSlug);
                  }}
                  className="grad-select grad-search-input"
                />
              </div>
            </div>
          </div>

          {isLoadingPaper ? (
            <div
              role="status"
              aria-live="polite"
              className="mt-4 flex items-center gap-2 rounded-xl border border-[var(--study-line)] bg-[var(--study-bg)] px-4 py-3 text-sm font-semibold text-[var(--study-muted)]"
            >
              <Loader2 size={16} aria-hidden="true" className="animate-spin text-[var(--study-link)]" />
              <span>{d.loadingFullPaper}</span>
            </div>
          ) : null}

          {activeError ? (
            <div
              role="alert"
              className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200"
            >
              <span className="inline-flex items-center gap-2 font-semibold">
                <AlertCircle size={16} aria-hidden="true" className="flex-none" />
                <span>{activeError}</span>
              </span>
              <button
                type="button"
                onClick={handleRetry}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-current px-3 py-1 text-xs font-bold hover:opacity-80"
              >
                <RotateCcw size={13} aria-hidden="true" />
                <span>{d.retryLoad}</span>
              </button>
            </div>
          ) : null}

          {filteredQuestions.length > 0 ? (
            <div className="mt-4 space-y-3.5">
              {filteredQuestions.slice(0, visibleCount).map(({ question, number }) => {
                const passageHtml =
                  lang === 'hi'
                    ? question.passageHi ?? question.passageEn
                    : question.passageEn ?? question.passageHi;
                const qHtml =
                  (lang === 'hi'
                    ? question.textHi ?? question.textEn
                    : question.textEn ?? question.textHi) ?? '';
                const opts =
                  (lang === 'hi'
                    ? question.optionsHi ?? question.optionsEn
                    : question.optionsEn ?? question.optionsHi) ?? [];
                const topicLabel =
                  lang === 'hi'
                    ? question.topic?.nameHi ?? question.topic?.nameEn
                    : question.topic?.nameEn ?? question.topic?.nameHi;

                return (
                  <article
                    key={question.id}
                    className="rounded-xl border border-[var(--study-line)] bg-[var(--study-bg)] p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-mono font-extrabold text-[var(--study-link)]">
                        Q{number}
                      </span>
                      <QuestionSource lang={lang} provenance={question.provenance} />
                      {topicLabel ? (
                        <span className="rounded bg-[var(--grad-tint)] px-2 py-0.5 font-semibold text-[var(--study-muted)]">
                          {topicLabel}
                        </span>
                      ) : null}
                    </div>

                    {passageHtml ? (
                      <RichText
                        html={passageHtml}
                        className="mt-2 rounded-lg border border-[var(--study-line)] bg-[var(--study-card)] p-3 text-xs sm:text-sm"
                      />
                    ) : null}

                    <div className="mt-2 min-w-0 break-words text-sm font-semibold leading-relaxed text-[var(--study-ink)]">
                      <RichText html={qHtml} questionProse />
                    </div>

                    {question.imageUrl ? (
                      <div className="mt-3">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={question.imageUrl}
                          alt={lang === 'hi' ? `प्रश्न ${number} का चित्र` : `Question ${number} visual diagram`}
                          className="max-h-60 max-w-full rounded-lg border border-[var(--study-line)] bg-white object-contain"
                        />
                      </div>
                    ) : null}

                    <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {opts.map((optHtml, optIdx) => (
                        <li
                          key={`${question.id}-opt-${optIdx}`}
                          className="flex items-start gap-2 rounded-lg border border-[var(--study-line)] bg-[var(--study-card)] px-3 py-2 text-xs sm:text-sm"
                        >
                          <span className="font-mono font-bold text-[var(--study-muted)]">
                            ({OPTION_LETTERS[optIdx] ?? optIdx + 1})
                          </span>
                          <RichText html={optHtml} questionProse className="min-w-0 flex-1" />
                        </li>
                      ))}
                    </ul>
                  </article>
                );
              })}

              {remainingCount > 0 ? (
                <button
                  type="button"
                  disabled={isLoadingPaper}
                  onClick={() => {
                    clearErrorForSlug(activeTestSlug);
                    setVisibleCount((prev) => prev + 25);
                  }}
                  className="grad-outline-btn"
                >
                  {isLoadingPaper
                    ? d.loadingFullPaper
                    : `${d.loadMore} (${remainingCount} remaining)`}
                </button>
              ) : null}
            </div>
          ) : !isLoadingPaper && !activeError ? (
            <p className="mt-4 text-sm text-[var(--study-muted)]">
              No questions matched your current filter.
            </p>
          ) : null}
        </section>

        {/* Related Shifts & Mock Tests */}
        {relatedShifts.length > 0 || relatedMocks.length > 0 ? (
          <section className="grad-section grad-card p-5">
            <h2 className="font-display text-base font-extrabold text-[var(--study-ink)]">
              {d.relatedTitle}
            </h2>
            <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {relatedMocks.map((mock) => (
                <Link
                  key={mock.baseSlug}
                  href={ntpcTrackMockDetailPath(track, mock.baseSlug)}
                  prefetch={false}
                  className="rounded-xl border border-[var(--study-line)] bg-[var(--study-bg)] p-3 text-sm font-bold text-[var(--study-ink)] hover:border-[var(--study-link)] hover:text-[var(--study-link)]"
                >
                  {lang === 'hi' ? mock.titleHi : mock.titleEn}
                </Link>
              ))}
              {relatedShifts.map((shift) => (
                <Link
                  key={shift.baseSlug}
                  href={ntpcTrackPyqDetailPath(track, shift.baseSlug)}
                  prefetch={false}
                  className="rounded-xl border border-[var(--study-line)] bg-[var(--study-bg)] p-3 text-sm font-bold text-[var(--study-ink)] hover:border-[var(--study-link)] hover:text-[var(--study-link)]"
                >
                  <div>{lang === 'hi' ? shift.titleHi : shift.titleEn}</div>
                  <div className="mt-0.5 text-xs font-medium text-[var(--study-muted)] tabular">
                    {shift.totalQuestions} Qs · {shift.durationMin} Min
                  </div>
                </Link>
              ))}
            </div>
          </section>
        ) : null}
      </div>
    </GraduatePageChrome>
  );
}
