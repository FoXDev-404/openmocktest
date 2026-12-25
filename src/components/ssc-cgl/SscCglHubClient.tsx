'use client';

import { DataTable } from '@/components/AccessibleTable';
import { HubSections } from '@/components/PageSections';
import type { Layout } from '@/lib/page-builder';

import {
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  Clock,
  ExternalLink,
  FileText,
  HelpCircle,
  Info,
  Landmark,
  Layers,
  Target,
  Timer,
} from 'lucide-react';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { ROUTES } from '@/config/routes';
import { getSscCglHubCopy } from '@/lib/ssc-cgl-copy';
import {
  filterSscCglShifts,
  formatSscCglDateLabel,
  sscCglPatternRows,
  sscCglShiftDates,
  sscCglSyllabusGroups,
  type SscCglCompletenessFilter,
  type SscCglSectionSummary,
  type SscCglShiftItem,
} from '@/lib/ssc-cgl-hub';
import type { Lang } from '@/types/domain';
import { GraduatePageChrome } from '@/components/graduate/GraduatePageChrome';
import { SscCglPaperRow } from './SscCglPaperRow';

type Props = {
  layout?: Layout;
  shifts: SscCglShiftItem[];
  sections: SscCglSectionSummary[];
};

export function SscCglHubClient({ shifts, sections, layout }: Props) {
  const syllabusGroups = useMemo(() => sscCglSyllabusGroups(), []);
  const [lang, setLang] = useState<Lang>('en');
  const [completeness, setCompleteness] = useState<SscCglCompletenessFilter>('all');
  const [pyqDate, setPyqDate] = useState<string>('all');
  const [openSyllabus, setOpenSyllabus] = useState<string>(syllabusGroups[0]?.key ?? 'reasoning');
  const [openFaq, setOpenFaq] = useState<number>(0);
  const [activeNav, setActiveNav] = useState<string>('practice-papers');

  const c = getSscCglHubCopy(lang);

  const dates = useMemo(() => sscCglShiftDates(shifts), [shifts]);

  const filteredPyqs = useMemo(
    () => filterSscCglShifts(shifts, { completeness, dateIso: pyqDate }),
    [shifts, completeness, pyqDate],
  );
  const visiblePyqs = filteredPyqs.slice(0, 4);

  const patternRows = sscCglPatternRows(sections, lang, c.patternTotalLabel);
  const rows = patternRows.length > 0 ? patternRows : c.patternRows;

  useEffect(() => {
    const ids = c.navTabs.map((item) => item.id);
    const elements = ids
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => Boolean(el));
    if (!elements.length || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setActiveNav(entry.target.id);
          }
        }
      },
      { rootMargin: '-110px 0px -65% 0px', threshold: 0 },
    );
    for (const el of elements) observer.observe(el);
    return () => observer.disconnect();
  }, [c.navTabs]);

  const fullCount = shifts.filter((s) => s.isComplete).length;
  const shortCount = shifts.filter((s) => !s.isComplete).length;

  const yearBandHeading =
    pyqDate === 'all'
      ? `${shifts[0]?.year ?? '2025'} ${c.yearGroupSuffix}`
      : `${formatSscCglDateLabel(pyqDate, lang)} · ${filteredPyqs.length} ${c.shiftWord}`;

  const highlightIcons = [ClipboardList, Layers, FileText, Clock, Target] as const;

  return (
    <GraduatePageChrome
      lang={lang}
      onLanguageChange={setLang}
      hubHref={ROUTES.sscCgl}
      activeNavHref={ROUTES.sscCgl}
    >
      <div className="grad-container">
        <nav aria-label="Breadcrumb" className="grad-breadcrumb">
          <Link href={ROUTES.home} prefetch={false}>
            {c.bcHome}
          </Link>
          <span aria-hidden="true">/</span>
          <Link href={ROUTES.mockTests} prefetch={false}>
            {c.bcMockTests}
          </Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{c.bcSscCgl}</span>
        </nav>

        {/* Hero Card */}
        <section className="grad-card grad-hero-grid">
          <div className="min-w-0">
            <div className="flex items-start gap-3.5">
              <div className="grad-emblem" aria-hidden="true">
                <Landmark size={28} />
              </div>
              <div className="min-w-0">
                <p className="grad-authority">{c.authority}</p>
                <h1 className="grad-hero-title mt-0.5">{c.heroTitle}</h1>
                <p className="mt-1 text-sm font-medium text-[var(--study-muted)]">
                  {c.heroSubtitle}
                </p>
              </div>
            </div>

            <p className="mt-4 max-w-2xl text-sm leading-relaxed text-[var(--study-muted)]">
              {c.heroDesc}
            </p>

            <div className="grad-check-strip">
              {c.chips.map((label) => (
                <span key={label} className="grad-check-item">
                  <CheckCircle2 size={15} aria-hidden="true" />
                  <span>{label}</span>
                </span>
              ))}
            </div>
          </div>

          <aside className="grad-highlights-panel" aria-label={c.highlightsTitle}>
            <h2 className="font-display text-base font-extrabold text-[var(--study-ink)] mb-2">
              {c.highlightsTitle}
            </h2>
            <div>
              {c.highlights.map(([label, value], index) => {
                const Icon = highlightIcons[index] ?? ClipboardList;
                return (
                  <div key={label} className="grad-kv-row">
                    <span className="inline-flex items-center gap-2 text-[var(--study-muted)] font-medium">
                      <Icon size={14} aria-hidden="true" />
                      <span>{label}</span>
                    </span>
                    <span className="font-semibold text-[var(--study-ink)] tabular">
                      {value}
                    </span>
                  </div>
                );
              })}
            </div>
          </aside>
        </section>

        {/* Sticky Sub-Nav */}
        <nav className="grad-sticky-bar" aria-label={`${c.heroTitle} Sections`}>
          <div className="grad-sticky-scroll">
            {c.navTabs.map((item) => (
              <a
                key={item.id}
                href={`#${item.id}`}
                aria-current={activeNav === item.id ? 'true' : undefined}
                onClick={() => setActiveNav(item.id)}
                className="grad-anchor-link"
              >
                {item.label}
              </a>
            ))}
          </div>
        </nav>

        <HubSections layout={layout} lang={lang} papers={<>
        <section id="practice-papers" className="grad-section">
          <div>
            <h2 className="grad-section-title">{c.practiceHeading}</h2>
            <p className="mt-1 text-sm text-[var(--study-muted)]">{c.practiceSub}</p>
          </div>

          <div className="grad-practice-grid mt-4">
            {/* Left Column: Previous Year Question Papers */}
            <section className="grad-card grad-column-card" aria-labelledby="hub-pyq-heading">
              <div className="flex items-start gap-3">
                <span
                  aria-hidden="true"
                  className="inline-flex h-10 w-10 flex-none items-center justify-center rounded-xl border border-[var(--study-line)] bg-[var(--grad-pill-bg)] text-[var(--study-link)]"
                >
                  <FileText size={20} />
                </span>
                <div>
                  <h3
                    id="hub-pyq-heading"
                    className="font-display text-lg font-extrabold text-[var(--study-ink)]"
                  >
                    {c.pyqTitle}
                  </h3>
                  <p className="mt-0.5 text-xs sm:text-sm text-[var(--study-muted)]">
                    {c.pyqSub}
                  </p>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5">
                <div className="grad-seg-tabs" role="group" aria-label={c.pyqTitle}>
                  <button
                    type="button"
                    className="grad-seg-btn"
                    aria-pressed={completeness === 'all'}
                    onClick={() => setCompleteness('all')}
                  >
                    {c.pyqTabAll} ({shifts.length})
                  </button>
                  <button
                    type="button"
                    className="grad-seg-btn"
                    aria-pressed={completeness === 'full'}
                    onClick={() => setCompleteness('full')}
                  >
                    {c.pyqTabFull} ({fullCount})
                  </button>
                  <button
                    type="button"
                    className="grad-seg-btn"
                    aria-pressed={completeness === 'short'}
                    onClick={() => setCompleteness('short')}
                  >
                    {c.pyqTabShort} ({shortCount})
                  </button>
                </div>

                <div className="w-44 sm:w-52">
                  <select
                    aria-label={c.pyqDateLabel}
                    value={pyqDate}
                    onChange={(event) => setPyqDate(event.target.value)}
                    className="grad-select"
                  >
                    <option value="all">{c.allDates}</option>
                    {dates.map((date) => (
                      <option key={date} value={date}>
                        {formatSscCglDateLabel(date, lang)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grad-column-body">
                {visiblePyqs.length > 0 ? (
                  <>
                    <div className="grad-year-band">{yearBandHeading}</div>
                    <div className="mt-2.5 space-y-2.5">
                      {visiblePyqs.map((item) => (
                        <SscCglPaperRow key={item.baseSlug} item={item} pageLang={lang} />
                      ))}
                    </div>
                  </>
                ) : (
                  <div className="mt-4 flex flex-1 flex-col items-start justify-center rounded-xl border border-dashed border-[var(--study-line)] bg-[var(--study-bg)] p-5">
                    <p className="text-sm font-semibold text-[var(--study-ink)]">
                      {c.pyqEmpty}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setCompleteness('all');
                        setPyqDate('all');
                      }}
                      className="mt-3 inline-flex items-center justify-center rounded-lg bg-[var(--site-brand)] px-3.5 py-2 text-xs font-bold text-white hover:bg-[var(--site-brand-hover)] max-sm:min-h-[44px]"
                    >
                      {c.resetFilters}
                    </button>
                  </div>
                )}

                <div className="mt-auto">
                  <Link href={ROUTES.sscCglPyq} prefetch={false} className="grad-outline-btn">
                    <span>
                      {c.viewAllPyqs} ({shifts.length})
                    </span>
                    <ArrowRight size={15} aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </section>

            {/* Right Column: Mock Test Series */}
            <section className="grad-card grad-column-card" aria-labelledby="hub-mock-heading">
              <div className="flex items-start gap-3">
                <span
                  aria-hidden="true"
                  className="inline-flex h-10 w-10 flex-none items-center justify-center rounded-xl border border-[var(--study-line)] bg-[var(--grad-pill-bg)] text-[var(--study-link)]"
                >
                  <Timer size={20} />
                </span>
                <div>
                  <h3
                    id="hub-mock-heading"
                    className="font-display text-lg font-extrabold text-[var(--study-ink)]"
                  >
                    {c.mockTitle}
                  </h3>
                  <p className="mt-0.5 text-xs sm:text-sm text-[var(--study-muted)]">
                    {c.mockSub}
                  </p>
                </div>
              </div>

              <div className="grad-column-body">
                <div className="mt-3.5 rounded-xl border border-dashed border-[var(--study-line)] bg-[var(--study-bg)] p-3.5">
                  <p className="text-xs font-bold text-[var(--study-ink)]">
                    {c.mockEmptyTitle}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--study-muted)]">
                    {c.mockEmptyDesc}
                  </p>
                  <Link
                    href={ROUTES.sscCglPyq}
                    prefetch={false}
                    className="mt-2 inline-flex min-h-[44px] items-center gap-1.5 text-xs font-bold text-[var(--study-link)] hover:underline"
                  >
                    <span>{c.mockFallbackLink}</span>
                    <ArrowRight size={13} aria-hidden="true" />
                  </Link>
                </div>

                <div className="mt-auto">
                  <Link
                    href={ROUTES.sscCglMockTest}
                    prefetch={false}
                    className="grad-outline-btn"
                  >
                    <span>{c.viewAllMocks}</span>
                    <ArrowRight size={15} aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </section>
          </div>
        </section>

        </>} guide={<>
        <section className="grad-section grad-ref-grid">
          {/* Column 1: About Exam Overview */}
          <article id="exam-overview" className="grad-card p-5 scroll-mt-32">
            <div className="flex items-start gap-2.5">
              <span
                aria-hidden="true"
                className="inline-flex h-8 w-8 flex-none items-center justify-center rounded-lg bg-[var(--grad-pill-bg)] text-[var(--study-link)]"
              >
                <Info size={17} />
              </span>
              <div>
                <h2 className="font-display text-base font-extrabold text-[var(--study-ink)]">
                  {c.aboutTitle}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-[var(--study-muted)]">
                  {c.aboutDesc}
                </p>
              </div>
            </div>

            <div className="mt-4 overflow-x-auto">
              <DataTable caption={c.aboutTitle} captionVisuallyHidden className="grad-table">
                <tbody>
                  {c.aboutRows.map(([field, value]) => (
                    <tr key={field}>
                      <th scope="row" className="w-[46%] font-semibold text-[var(--study-muted)]">
                        {field}
                      </th>
                      <td className="font-semibold text-[var(--study-ink)]">
                        {value === 'ssc.gov.in' ? (
                          <a
                            href="https://ssc.gov.in/"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[var(--study-link)] hover:underline"
                          >
                            <span>ssc.gov.in</span>
                            <ExternalLink size={12} aria-hidden="true" />
                          </a>
                        ) : (
                          value
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </DataTable>
            </div>
          </article>

          {/* Column 2: Exam Pattern */}
          <article id="exam-pattern" className="grad-card p-5 scroll-mt-32">
            <div className="flex items-start gap-2.5">
              <span
                aria-hidden="true"
                className="inline-flex h-8 w-8 flex-none items-center justify-center rounded-lg bg-[var(--grad-pill-bg)] text-[var(--study-link)]"
              >
                <ClipboardList size={17} />
              </span>
              <div>
                <h2 className="font-display text-base font-extrabold text-[var(--study-ink)]">
                  {c.patternTitle}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-[var(--study-muted)]">
                  {c.patternSub}
                </p>
              </div>
            </div>

            <div className="mt-4 overflow-x-auto">
              <DataTable caption={c.patternTitle} captionVisuallyHidden className="grad-table tabular">
                <thead>
                  <tr>
                    <th scope="col">{c.patternCols[0]}</th>
                    <th scope="col" className="text-right">{c.patternCols[1]}</th>
                    <th scope="col" className="text-right">{c.patternCols[2]}</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map(([subject, first, second], idx) => (
                    <tr
                      key={subject}
                      className={
                        idx === rows.length - 1 ? 'font-bold bg-[var(--grad-tint)]' : undefined
                      }
                    >
                      <th
                        scope="row"
                        className={
                          idx === rows.length - 1
                            ? 'text-[var(--study-ink)] !bg-transparent font-bold'
                            : 'text-[var(--study-ink)] !bg-transparent !font-normal'
                        }
                      >
                        {subject}
                      </th>
                      <td className="text-right font-mono font-semibold text-[var(--study-ink)]">
                        {first}
                      </td>
                      <td className="text-right font-mono font-semibold text-[var(--study-ink)]">
                        {second}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </DataTable>
            </div>

            <p className="mt-3 text-xs leading-relaxed text-[var(--study-muted)]">
              {c.patternNote}
            </p>
          </article>

          {/* Column 3: Syllabus Accordion */}
          <article id="syllabus" className="grad-card p-5 scroll-mt-32">
            <div className="flex items-start gap-2.5">
              <span
                aria-hidden="true"
                className="inline-flex h-8 w-8 flex-none items-center justify-center rounded-lg bg-[var(--grad-pill-bg)] text-[var(--study-link)]"
              >
                <BookOpen size={17} />
              </span>
              <div>
                <h2 className="font-display text-base font-extrabold text-[var(--study-ink)]">
                  {c.syllabusTitle}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-[var(--study-muted)]">
                  {c.syllabusSub}
                </p>
              </div>
            </div>

            <div className="mt-4 space-y-2.5">
              {syllabusGroups.map((group) => {
                const isOpen = openSyllabus === group.key;
                const heading = lang === 'hi' ? group.titleHi : group.titleEn;
                const badge = lang === 'hi' ? group.badgeHi : group.badgeEn;
                return (
                  <div
                    key={group.key}
                    className="overflow-hidden rounded-xl border border-[var(--study-line)] bg-[var(--study-bg)]"
                  >
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => setOpenSyllabus(isOpen ? '' : group.key)}
                      className="flex w-full items-center justify-between gap-2 px-3.5 py-3 text-left max-sm:min-h-[44px]"
                    >
                      <span className="min-w-0">
                        <span className="block text-sm font-bold text-[var(--study-ink)]">
                          {heading}
                        </span>
                        <span className="block text-[11px] font-semibold text-[var(--study-muted)]">
                          {badge}
                        </span>
                      </span>
                      <ChevronDown
                        size={17}
                        aria-hidden="true"
                        className={`flex-none text-[var(--study-muted)] transition-transform ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    {isOpen ? (
                      <ul className="border-t border-[var(--study-line)] bg-[var(--study-card)] px-3.5 py-2.5 space-y-1.5">
                        {group.chapters.map((chapter) => (
                          <li
                            key={chapter.slug}
                            className="flex items-center justify-between gap-2 text-xs"
                          >
                            <span className="min-w-0 font-medium text-[var(--study-ink)]">
                              {lang === 'hi' ? chapter.nameHi : chapter.nameEn}
                            </span>
                            <span className="flex-none rounded bg-[var(--grad-tint)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--study-muted)]">
                              {c.syllabusTopicBadge}
                            </span>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </article>
        </section>

        {/* Selection Process & Preparation Strategy */}
        <section className="grad-section grad-stage-grid">
          <article id="selection-process" className="grad-card p-5 scroll-mt-32">
            <div className="flex items-start gap-2.5">
              <span
                aria-hidden="true"
                className="inline-flex h-8 w-8 flex-none items-center justify-center rounded-lg bg-[var(--grad-pill-bg)] text-[var(--study-link)]"
              >
                <Layers size={17} />
              </span>
              <div>
                <h2 className="font-display text-base font-extrabold text-[var(--study-ink)]">
                  {c.selectionTitle}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-[var(--study-muted)]">
                  {c.selectionSub}
                </p>
              </div>
            </div>

            <ol className="grad-stepper">
              {c.selectionSteps.map((step, index) => (
                <li
                  key={step.label}
                  className="grad-step-box"
                  data-emphasis={index === 0 ? 'true' : undefined}
                >
                  <span className="grad-step-num" aria-hidden="true">
                    {index + 1}
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-[var(--study-ink)]">
                      {step.label}
                    </div>
                    <div className="mt-0.5 text-[11px] font-medium text-[var(--study-muted)]">
                      {step.sub}
                    </div>
                  </div>
                </li>
              ))}
            </ol>

            <p className="mt-3 text-xs leading-relaxed text-[var(--study-muted)]">
              {c.selectionNote}
            </p>
          </article>

          <article id="preparation-strategy" className="grad-card p-5 scroll-mt-32">
            <div className="flex items-start gap-2.5">
              <span
                aria-hidden="true"
                className="inline-flex h-8 w-8 flex-none items-center justify-center rounded-lg bg-[var(--grad-pill-bg)] text-[var(--study-link)]"
              >
                <Target size={17} />
              </span>
              <div>
                <h2 className="font-display text-base font-extrabold text-[var(--study-ink)]">
                  {c.strategyTitle}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-[var(--study-muted)]">
                  {c.strategySub}
                </p>
              </div>
            </div>

            <ul className="mt-3.5 space-y-2">
              {c.strategyPoints.map((point) => (
                <li
                  key={point}
                  className="flex items-start gap-2 text-xs sm:text-sm text-[var(--study-ink)]"
                >
                  <Check
                    size={15}
                    aria-hidden="true"
                    className="mt-0.5 flex-none text-[var(--grad-tick)]"
                  />
                  <span>{point}</span>
                </li>
              ))}
            </ul>

            <div className="mt-4 flex flex-wrap gap-2">
              <Link
                href={ROUTES.revision}
                prefetch={false}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--study-line)] bg-[var(--study-bg)] px-3 py-1.5 text-xs font-bold text-[var(--study-link)] hover:border-[var(--study-link)] max-sm:min-h-[44px]"
              >
                <span>{c.strategyLinks.revision}</span>
                <ArrowRight size={13} aria-hidden="true" />
              </Link>
              <Link
                href={ROUTES.typingTool}
                prefetch={false}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--study-line)] bg-[var(--study-bg)] px-3 py-1.5 text-xs font-bold text-[var(--study-link)] hover:border-[var(--study-link)] max-sm:min-h-[44px]"
              >
                <span>{c.strategyLinks.typing}</span>
                <ArrowRight size={13} aria-hidden="true" />
              </Link>
            </div>
          </article>
        </section>

        </>} />
        {/* FAQs */}
        <section id="faqs" className="grad-section grad-card p-5 scroll-mt-32">
          <div className="flex items-center gap-2.5">
            <span
              aria-hidden="true"
              className="inline-flex h-8 w-8 flex-none items-center justify-center rounded-lg bg-[var(--grad-pill-bg)] text-[var(--study-link)]"
            >
              <HelpCircle size={17} />
            </span>
            <h2 className="font-display text-base sm:text-lg font-extrabold text-[var(--study-ink)]">
              {c.faqTitle}
            </h2>
          </div>

          <div className="mt-3.5 divide-y divide-[var(--study-line)] border-t border-[var(--study-line)]">
            {c.faqs.map(([question, answer], index) => {
              const isOpen = openFaq === index;
              return (
                <div key={question}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? -1 : index)}
                    className="flex w-full items-center justify-between gap-4 py-3.5 text-left text-sm font-bold text-[var(--study-ink)] max-sm:min-h-[44px]"
                  >
                    <span>{question}</span>
                    <ChevronDown
                      size={17}
                      aria-hidden="true"
                      className={`flex-none text-[var(--study-muted)] transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen ? (
                    <p className="pb-4 text-xs sm:text-sm leading-relaxed text-[var(--study-muted)]">
                      {answer}
                    </p>
                  ) : null}
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </GraduatePageChrome>
  );
}
