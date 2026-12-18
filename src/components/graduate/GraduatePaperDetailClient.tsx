'use client';

import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Clock,
  FileText,
  Info,
  Search,
  ShieldCheck,
} from 'lucide-react';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { RichText } from '@/components/RichText';
import { QuestionSource } from '@/components/QuestionSource';
import {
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
  availableLanguages,
  computePublicSectionBreakdown,
  formatMarksRule,
  getNtpcHubCopy,
  resolveDirectLaunchHref,
  type GraduateMockItem,
  type GraduateShiftItem,
  type NtpcTrack,
} from '@/lib/ntpc-graduate';
import { readPaperProgress, unattempted, type PaperProgress } from '@/lib/pyq-progress';
import type { CatalogTest } from '@/server/catalog';
import type { Lang, PaperPayload } from '@/types/domain';
import { GraduatePageChrome } from './GraduatePageChrome';

type Props = {
  track?: NtpcTrack;
  kind: 'pyq' | 'mock';
  item: GraduateShiftItem | GraduateMockItem;
  requestedLang: Lang | null;
  enPaper: PaperPayload | null;
  hiPaper: PaperPayload | null;
  relatedShifts: GraduateShiftItem[];
  relatedMocks: GraduateMockItem[];
};

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

export function GraduatePaperDetailClient({
  track = 'graduate',
  kind,
  item,
  requestedLang,
  enPaper,
  hiPaper,
  relatedShifts,
  relatedMocks,
}: Props) {
  const langs = availableLanguages(item);
  const initialLang: Lang =
    requestedLang && ((requestedLang === 'en' && langs.en) || (requestedLang === 'hi' && langs.hi))
      ? requestedLang
      : langs.en
        ? 'en'
        : 'hi';

  const [lang, setLang] = useState<Lang>(initialLang);
  const [sectionFilter, setSectionFilter] = useState<string>('all');
  const [query, setQuery] = useState('');
  const [visibleCount, setVisibleCount] = useState(20);
  const [progress, setProgress] = useState<PaperProgress>(unattempted);

  const c = getNtpcHubCopy(track, lang);
  const d = c.detail;
  const hubHref = ntpcTrackHubPath(track);
  const pyqListHref = ntpcTrackPyqListPath(track);
  const mockListHref = ntpcTrackMockListPath(track);

  const activePaper = (lang === 'hi' ? hiPaper ?? enPaper : enPaper ?? hiPaper) ?? null;
  const activeTest: CatalogTest | null =
    lang === 'hi'
      ? (item.hiTest ?? (item as GraduateMockItem).bilingualTest ?? item.enTest)
      : (item.enTest ?? (item as GraduateMockItem).bilingualTest ?? item.hiTest);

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

  const sections = useMemo(
    () => (activePaper ? computePublicSectionBreakdown(activePaper, lang) : []),
    [activePaper, lang],
  );

  const filteredQuestions = useMemo(() => {
    if (!activePaper) return [];
    const qLower = query.trim().toLowerCase();
    return activePaper.questions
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
  }, [activePaper, sectionFilter, query, lang]);

  const title = lang === 'hi' ? item.titleHi : item.titleEn;
  const directHref = resolveDirectLaunchHref(item, lang) ?? hubHref;
  const marksPositive = activePaper?.test.marksCorrect ?? 1;
  const marksNegative = activePaper?.test.marksWrong ?? 0.3333333333;

  return (
    <GraduatePageChrome
      lang={lang}
      onLanguageChange={setLang}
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
                    onClick={() => setLang('en')}
                  >
                    {c.langEn}
                  </button>
                  <button
                    type="button"
                    className="grad-lang-opt"
                    aria-pressed={lang === 'hi'}
                    disabled={!langs.hi}
                    onClick={() => setLang('hi')}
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
                <table className="grad-table tabular">
                  <thead>
                    <tr>
                      <th>{d.patternCols[0]}</th>
                      <th className="text-right">{d.patternCols[1]}</th>
                      <th className="text-right">{d.patternCols[2]}</th>
                      <th className="text-right">{d.patternCols[3]}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sections.map((sec) => (
                      <tr key={sec.code}>
                        <td>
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
                        </td>
                        <td className="text-right font-mono font-semibold">{sec.questionCount}</td>
                        <td className="text-right font-mono font-semibold">{sec.maxMarks}</td>
                        <td className="text-right font-mono font-semibold">{sec.sharePercent}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="mt-3 overflow-x-auto" role="region" aria-labelledby="pyq-paper-pattern-title" tabIndex={0}>
                <table className="grad-table tabular">
                  <thead>
                    <tr>
                      <th>{c.patternCols[0]}</th>
                      <th className="text-right">{c.patternCols[1]}</th>
                      <th className="text-right">{c.patternCols[2]}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {c.patternRows.map(([subj, c1, c2]) => (
                      <tr key={subj}>
                        <td>{subj}</td>
                        <td className="text-right font-mono">{c1}</td>
                        <td className="text-right font-mono">{c2}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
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
                {d.questionsHeading} ({filteredQuestions.length})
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
                        setVisibleCount(20);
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
                    setVisibleCount(20);
                  }}
                  className="grad-select grad-search-input"
                />
              </div>
            </div>
          </div>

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

              {filteredQuestions.length > visibleCount ? (
                <button
                  type="button"
                  onClick={() => setVisibleCount((prev) => prev + 25)}
                  className="grad-outline-btn"
                >
                  {d.loadMore} ({filteredQuestions.length - visibleCount} remaining)
                </button>
              ) : null}
            </div>
          ) : (
            <p className="mt-4 text-sm text-[var(--study-muted)]">
              No questions matched your current filter.
            </p>
          )}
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
