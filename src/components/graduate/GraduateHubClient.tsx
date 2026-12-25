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
  Layers,
  Target,
  Timer,
  TrainFront,
} from 'lucide-react';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ROUTES,
  ntpcTrackHubPath,
  ntpcTrackMockDetailPath,
  ntpcTrackMockListPath,
  ntpcTrackPyqDetailPath,
  ntpcTrackPyqListPath,
} from '@/config/routes';
import {
  defaultSyllabusLinks,
  filterGraduateShifts,
  getNtpcHubCopy,
  resolvePyqEmptyState,
  type GraduateMockItem,
  type GraduateShiftItem,
  type GraduateStage,
  type NtpcTrack,
} from '@/lib/ntpc-graduate';
import type { ChapterDirectoryEntry } from '@/server/catalog';
import type { Lang } from '@/types/domain';
import { GraduatePageChrome } from './GraduatePageChrome';
import { ChapterDrillRow, PaperActionRow } from './PaperActionRow';

type Props = {
  layout?: Layout;
  track?: NtpcTrack;
  shifts: GraduateShiftItem[];
  mocks: GraduateMockItem[];
  years: string[];
  featuredChapters: ChapterDirectoryEntry[];
  totalChapterCount: number;
};

export function GraduateHubClient({
  layout,
  track = 'graduate',
  shifts,
  mocks,
  years,
  featuredChapters,
  totalChapterCount,
}: Props) {
  const syllabusGroups = useMemo(() => defaultSyllabusLinks(track), [track]);
  const [lang, setLang] = useState<Lang>('en');
  const [pyqStage, setPyqStage] = useState<GraduateStage>('cbt1');
  const [pyqYear, setPyqYear] = useState<string>('all');
  const [mockStage, setMockStage] = useState<GraduateStage>('cbt1');
  const [openSyllabus, setOpenSyllabus] = useState<string>(syllabusGroups[0]?.key ?? 'math');
  const [openFaq, setOpenFaq] = useState<number>(0);
  const [activeNav, setActiveNav] = useState<string>('practice-papers');
  const tabScrollRef = useRef<HTMLDivElement | null>(null);
  const [tabScrollFade, setTabScrollFade] = useState<{ left: boolean; right: boolean }>({
    left: false,
    right: false,
  });

  const c = getNtpcHubCopy(track, lang);

  const { cbt1ShiftCount, cbt2ShiftCount } = useMemo(() => {
    let cbt1 = 0;
    let cbt2 = 0;
    for (const shift of shifts) {
      if (shift.stage === 'cbt1') cbt1 += 1;
      else if (shift.stage === 'cbt2') cbt2 += 1;
    }
    return { cbt1ShiftCount: cbt1, cbt2ShiftCount: cbt2 };
  }, [shifts]);

  const visiblePyqs = useMemo(
    () =>
      filterGraduateShifts(shifts, {
        stage: pyqStage,
        year: pyqYear,
      }).slice(0, 4),
    [shifts, pyqStage, pyqYear],
  );

  const pyqEmptyState = useMemo(
    () =>
      resolvePyqEmptyState({
        stage: pyqStage,
        year: pyqYear,
        cbt1Count: cbt1ShiftCount,
        cbt2Count: cbt2ShiftCount,
        copy: c,
      }),
    [pyqStage, pyqYear, cbt1ShiftCount, cbt2ShiftCount, c],
  );

  const visibleMocks = useMemo(
    () => mocks.filter((mock) => mock.stage === mockStage).slice(0, 4),
    [mocks, mockStage],
  );

  useEffect(() => {
    const el = tabScrollRef.current;
    if (!el) return;

    const updateFades = () => {
      const maxScrollLeft = el.scrollWidth - el.clientWidth;
      const canScrollLeft = el.scrollLeft > 1;
      const canScrollRight = maxScrollLeft - el.scrollLeft > 1;
      setTabScrollFade((prev) =>
        prev.left === canScrollLeft && prev.right === canScrollRight
          ? prev
          : { left: canScrollLeft, right: canScrollRight },
      );
    };

    updateFades();
    el.addEventListener('scroll', updateFades, { passive: true });
    window.addEventListener('resize', updateFades);

    let resizeObserver: ResizeObserver | undefined;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(updateFades);
      resizeObserver.observe(el);
    }

    return () => {
      el.removeEventListener('scroll', updateFades);
      window.removeEventListener('resize', updateFades);
      resizeObserver?.disconnect();
    };
  }, [lang]);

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

  const fallbackYear = track === 'undergraduate' ? '2025' : '2026';
  const activeYearHeading =
    pyqYear === 'all'
      ? `${years[0] ?? fallbackYear} ${c.yearGroupSuffix}`
      : `${pyqYear} ${c.yearGroupSuffix}`;

  const highlightIcons = [ClipboardList, Layers, FileText, Clock, Target] as const;

  return (
    <GraduatePageChrome
      lang={lang}
      onLanguageChange={setLang}
      track={track}
      activeNavHref={ntpcTrackHubPath(track)}
    >
      <div className="grad-container">
        <nav aria-label="Breadcrumb" className="grad-breadcrumb">
          <Link href={ROUTES.home} prefetch={false}>
            {c.bcHome}
          </Link>
          <span aria-hidden="true">/</span>
          <Link href={ROUTES.mockTests} prefetch={false}>
            {c.bcRailways}
          </Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{c.bcGraduate}</span>
        </nav>

        {/* Hero Card */}
        <section className="grad-card grad-hero-grid">
          <div className="min-w-0">
            <div className="flex items-start gap-3.5">
              <div className="grad-emblem" aria-hidden="true">
                <TrainFront size={28} />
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
        <nav
          className="grad-sticky-bar"
          aria-label={`${c.heroTitle} Sections`}
          data-scroll-left={tabScrollFade.left ? 'true' : 'false'}
          data-scroll-right={tabScrollFade.right ? 'true' : 'false'}
        >
          <div ref={tabScrollRef} className="grad-sticky-scroll">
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
                    aria-pressed={pyqStage === 'cbt1'}
                    onClick={() => setPyqStage('cbt1')}
                  >
                    {c.cbt1Tab} ({cbt1ShiftCount})
                  </button>
                  <button
                    type="button"
                    className="grad-seg-btn"
                    aria-pressed={pyqStage === 'cbt2'}
                    onClick={() => setPyqStage('cbt2')}
                  >
                    {c.cbt2Tab} ({cbt2ShiftCount})
                  </button>
                </div>

                <div className="w-36 sm:w-44">
                  <select
                    aria-label={lang === 'hi' ? 'वर्ष चुनें' : 'Select year'}
                    value={pyqYear}
                    onChange={(event) => setPyqYear(event.target.value)}
                    className="grad-select"
                  >
                    <option value="all">{c.allYears}</option>
                    {years.map((year) => (
                      <option key={year} value={year}>
                        {year}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grad-column-body">
                {visiblePyqs.length > 0 ? (
                  <>
                    <div className="grad-year-band">{activeYearHeading}</div>
                    <div className="mt-2.5 space-y-2.5">
                      {visiblePyqs.map((item) => (
                        <PaperActionRow
                          key={item.baseSlug}
                          kind="pyq"
                          item={item}
                          detailHref={ntpcTrackPyqDetailPath(track, item.baseSlug)}
                          pageLang={lang}
                        />
                      ))}
                    </div>
                  </>
                ) : (
                  <div className="mt-4 flex flex-1 flex-col items-start justify-center rounded-xl border border-dashed border-[var(--study-line)] bg-[var(--study-bg)] p-5">
                    <p className="text-sm font-semibold text-[var(--study-ink)]">
                      {pyqEmptyState.message}
                    </p>
                    {pyqEmptyState.action ? (
                      <button
                        type="button"
                        onClick={() => {
                          if (pyqEmptyState.action?.kind === 'reset-year') {
                            setPyqYear('all');
                          } else if (pyqEmptyState.action?.kind === 'switch-stage') {
                            setPyqStage(pyqEmptyState.action.targetStage);
                            setPyqYear('all');
                          }
                        }}
                        className="mt-3 rounded-lg bg-[var(--site-brand)] px-3.5 py-2 text-xs font-bold text-white hover:bg-[var(--site-brand-hover)]"
                      >
                        {pyqEmptyState.action.label}
                      </button>
                    ) : null}
                  </div>
                )}

                <div className="mt-auto">
                  <Link
                    href={ntpcTrackPyqListPath(track)}
                    prefetch={false}
                    className="grad-outline-btn"
                  >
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

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5">
                <div className="grad-seg-tabs" role="group" aria-label={c.mockTitle}>
                  <button
                    type="button"
                    className="grad-seg-btn"
                    aria-pressed={mockStage === 'cbt1'}
                    onClick={() => setMockStage('cbt1')}
                  >
                    {c.cbt1Tab} ({mocks.filter((m) => m.stage === 'cbt1').length})
                  </button>
                  <button
                    type="button"
                    className="grad-seg-btn"
                    aria-pressed={mockStage === 'cbt2'}
                    onClick={() => setMockStage('cbt2')}
                  >
                    {c.cbt2Tab} ({mocks.filter((m) => m.stage === 'cbt2').length})
                  </button>
                </div>

                {totalChapterCount > 0 ? (
                  <span className="rounded-md bg-[var(--grad-tint)] px-2.5 py-1 text-xs font-bold text-[var(--study-ink)] tabular">
                    {totalChapterCount} {lang === 'hi' ? 'अध्याय ड्रिल्स' : 'Chapter Drills'}
                  </span>
                ) : null}
              </div>

              <div className="grad-column-body">
                {visibleMocks.length > 0 ? (
                  <div className="mt-3.5 space-y-2.5">
                    {visibleMocks.map((item) => (
                      <PaperActionRow
                        key={item.baseSlug}
                        kind="mock"
                        item={item}
                        detailHref={ntpcTrackMockDetailPath(track, item.baseSlug)}
                        pageLang={lang}
                      />
                    ))}
                  </div>
                ) : (
                  <>
                    <div className="mt-3.5 rounded-xl border border-dashed border-[var(--study-line)] bg-[var(--study-bg)] p-3.5">
                      <p className="text-xs font-bold text-[var(--study-ink)]">
                        {c.mockEmptyTitle}
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-[var(--study-muted)]">
                        {c.mockEmptyDesc}
                      </p>
                    </div>
                    {featuredChapters.length > 0 ? (
                      <>
                        <div className="grad-year-band">{c.drillsFallbackLabel}</div>
                        <div className="mt-2.5 space-y-2.5">
                          {featuredChapters.slice(0, 3).map((chapter) => (
                            <ChapterDrillRow
                              key={chapter.chapterSlug}
                              chapter={chapter}
                              pageLang={lang}
                              track={track}
                            />
                          ))}
                        </div>
                      </>
                    ) : null}
                  </>
                )}

                <div className="mt-auto">
                  <Link
                    href={ntpcTrackMockListPath(track)}
                    prefetch={false}
                    className="grad-outline-btn"
                  >
                    <span>
                      {c.viewAllMocks}
                      {mocks.length > 0
                        ? ` (${mocks.length})`
                        : totalChapterCount > 0
                          ? ` (${totalChapterCount} Drills)`
                          : ''}
                    </span>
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
                        {value === 'rrbcdg.gov.in' ? (
                          <a
                            href="https://www.rrbcdg.gov.in/"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[var(--study-link)] hover:underline"
                          >
                            <span>rrbcdg.gov.in</span>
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
                  {c.patternRows.map(([subject, cbt1, cbt2], idx) => (
                    <tr
                      key={subject}
                      className={idx === 3 ? 'font-bold bg-[var(--grad-tint)]' : undefined}
                    >
                      <th
                        scope="row"
                        className={
                          idx === 3
                            ? 'text-[var(--study-ink)] !bg-transparent font-bold'
                            : 'text-[var(--study-ink)] !bg-transparent !font-normal'
                        }
                      >
                        {subject}
                      </th>
                      <td className="text-right font-mono font-semibold text-[var(--study-ink)]">
                        {cbt1}
                      </td>
                      <td className="text-right font-mono font-semibold text-[var(--study-ink)]">
                        {cbt2}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </DataTable>
            </div>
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
                        {group.items.map((topic) => (
                          <li key={topic.name} className="flex items-center justify-between gap-2 text-xs">
                            <Link
                              href={topic.href}
                              prefetch={false}
                              className="text-[var(--study-ink)] hover:text-[var(--study-link)] hover:underline font-medium"
                            >
                              {topic.name}
                            </Link>
                            <span className="flex-none rounded bg-[var(--grad-tint)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--study-muted)]">
                              {topic.yieldLabel}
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
                  data-emphasis={index === 2 ? 'true' : undefined}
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
                <li key={point} className="flex items-start gap-2 text-xs sm:text-sm text-[var(--study-ink)]">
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
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--study-line)] bg-[var(--study-bg)] px-3 py-1.5 text-xs font-bold text-[var(--study-link)] hover:border-[var(--study-link)]"
              >
                <span>{c.strategyLinks.revision}</span>
                <ArrowRight size={13} aria-hidden="true" />
              </Link>
              <Link
                href={ROUTES.typingTool}
                prefetch={false}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--study-line)] bg-[var(--study-bg)] px-3 py-1.5 text-xs font-bold text-[var(--study-link)] hover:border-[var(--study-link)]"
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
