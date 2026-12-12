'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { EXAM_HUBS } from '@/config/exams';
import { ROUTES, SOCIAL_ROUTES, examHubPath } from '@/config/routes';
import {
  buildSectionBreakdownRows,
  formatMarkNumber,
  type SectionBreakdownRow,
} from '@/lib/cbt';
import { t } from '@/lib/i18n';
import type { StoredResultPayload } from '@/store/useCbtStore';
import type { Lang, PaperPayload, PartDChoice, PublicQuestion } from '@/types/domain';

type CbtBlueprintLandingProps = {
  paper: PaperPayload;
  activeQuestions: readonly PublicQuestion[];
  lang: Lang;
  partD: PartDChoice | null;
  hasPartDVariants: boolean;
  hasInProgressAttempt: boolean;
  paperMismatch: boolean;
  previousResult: StoredResultPayload | null;
  onToggleLang: () => void;
  onChangePartD: (variant: PartDChoice) => void;
  onLaunchCbt: (startIndex?: number) => void;
  onRestartFresh: () => void;
};

type ChipFilter = 'all' | 'high' | 'multi';

const SPLIT_BAR_COLORS = [
  'bg-[#0F2544]',
  'bg-amber-500',
  'bg-emerald-500',
  'bg-blue-600',
] as const;

const SPLIT_DOT_COLORS = [
  { dot: 'bg-[#0F2544]', text: 'text-[#0F2544]' },
  { dot: 'bg-amber-500', text: 'text-amber-700' },
  { dot: 'bg-emerald-500', text: 'text-emerald-700' },
  { dot: 'bg-blue-600', text: 'text-blue-700' },
] as const;

function subjectBadgeClass(subjectKey: SectionBreakdownRow['subjectKey']): string {
  if (subjectKey === 'gk') return 'bg-[#0F2544]/10 text-[#0F2544]';
  if (subjectKey === 'maths') return 'bg-amber-100 text-amber-900';
  if (subjectKey === 'reasoning') return 'bg-emerald-100 text-emerald-800';
  return 'bg-blue-100 text-blue-800';
}

export function CbtBlueprintLanding({
  paper,
  activeQuestions,
  lang,
  partD,
  hasPartDVariants,
  hasInProgressAttempt,
  paperMismatch,
  previousResult,
  onToggleLang,
  onChangePartD,
  onLaunchCbt,
  onRestartFresh,
}: CbtBlueprintLandingProps) {
  const { test, sections } = paper;
  const [sectionFilter, setSectionFilter] = useState<string>('all');
  const [chipFilter, setChipFilter] = useState<ChipFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedCode, setExpandedCode] = useState<string | null>(sections[0]?.code ?? null);
  const [openFaqIndex, setOpenFaqIndex] = useState<number>(0);
  const [jsonModalOpen, setJsonModalOpen] = useState(false);
  const [copiedJson, setCopiedJson] = useState(false);

  const breakdownRows = useMemo(
    () => buildSectionBreakdownRows(sections, activeQuestions, test.durationSec, lang),
    [sections, activeQuestions, test.durationSec, lang],
  );

  const totalQs = useMemo(
    () => breakdownRows.reduce((sum, row) => sum + row.qs, 0) || test.totalQuestions,
    [breakdownRows, test.totalQuestions],
  );
  const maxQsPerRow = useMemo(
    () => Math.max(1, ...breakdownRows.map((row) => row.qs)),
    [breakdownRows],
  );
  const avgQsPerRow = useMemo(
    () => (breakdownRows.length > 0 ? totalQs / breakdownRows.length : 0),
    [breakdownRows.length, totalQs],
  );

  const filteredRows = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return breakdownRows.filter((row) => {
      if (sectionFilter !== 'all' && row.code !== sectionFilter) return false;
      if (chipFilter === 'high' && row.qs < avgQsPerRow) return false;
      if (chipFilter === 'multi' && row.topics.split(',').length < 2) return false;
      if (
        query &&
        !(
          row.name.toLowerCase().includes(query) ||
          row.topics.toLowerCase().includes(query) ||
          row.subjectKey.toLowerCase().includes(query)
        )
      ) {
        return false;
      }
      return true;
    });
  }, [breakdownRows, sectionFilter, chipFilter, avgQsPerRow, searchQuery]);

  const filteredTotalQs = filteredRows.reduce((sum, row) => sum + row.qs, 0);
  const filteredTotalMin = filteredRows.reduce((sum, row) => sum + row.idealMin, 0);

  const durationMin = Math.max(1, Math.round(test.durationSec / 60));
  const mcLabel = formatMarkNumber(test.marksCorrect);
  const mwLabel = formatMarkNumber(test.marksWrong);
  const examName = lang === 'hi' ? test.examNameHi : test.examNameEn;
  const testTitle = lang === 'hi' ? test.titleHi : test.titleEn;

  const blueprintJson = useMemo(
    () =>
      JSON.stringify(
        {
          testSlug: test.slug,
          exam: test.examNameEn,
          title: test.titleEn,
          totalQuestions: totalQs,
          durationMinutes: durationMin,
          marking: {
            correct: test.marksCorrect,
            wrong: -test.marksWrong,
            unattempted: 0,
          },
          sections: breakdownRows.map((row) => ({
            code: row.code,
            name: row.name,
            questions: row.qs,
            qRange: row.qRange,
            idealTimeMin: row.idealMin,
            topics: row.topics,
          })),
        },
        null,
        2,
      ),
    [test, totalQs, durationMin, breakdownRows],
  );

  const faqs = useMemo(
    () => [
      {
        q: `What is the section-wise breakdown for ${test.titleEn}?`,
        a: `This test covers ${breakdownRows.length} sections totaling ${totalQs} questions (${formatMarkNumber(test.totalMarks)} marks) in ${durationMin} minutes: ${breakdownRows.map((r) => `${r.name} (${r.qs} Qs)`).join(', ')}.`,
      },
      {
        q: `How is negative marking calculated in ${test.examNameEn}?`,
        a: `Each correct answer awards +${mcLabel} mark${test.marksCorrect === 1 ? '' : 's'}, each wrong answer deducts ${mwLabel} mark${test.marksWrong === 1 ? '' : 's'}, and unattempted questions carry zero penalty.`,
      },
      {
        q: 'Can I switch between English and Hindi during the CBT?',
        a: 'Yes. You can toggle between English and हिंदी at any point inside the live CBT interface without losing your current question or saved responses.',
      },
      {
        q: 'Do I need to register or verify an OTP to attempt this mock test?',
        a: 'No. OpenMockTest.com is 100% Free and Zero-OTP. Your in-progress attempt auto-saves locally in your browser so a page reload never loses your answers.',
      },
    ],
    [test, breakdownRows, totalQs, durationMin, mcLabel, mwLabel],
  );

  async function copyBlueprintJson() {
    try {
      await navigator.clipboard.writeText(blueprintJson);
      setCopiedJson(true);
      setTimeout(() => setCopiedJson(false), 2000);
    } catch {
      // Clipboard write unavailable in headless contexts without permissions.
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 pb-20 md:pb-0 selection:bg-amber-400 selection:text-slate-950">
      {/* 1. TOP NAVIGATION BAR */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#09182E]/95 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link href={ROUTES.home} prefetch={false} className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-amber-600 p-[1.5px] shadow-lg shadow-amber-500/20">
              <div className="flex h-full w-full items-center justify-center rounded-[10px] bg-[#0F2544]">
                <svg
                  className="h-5 w-5 text-amber-400"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M9 11l3 3L22 4" />
                  <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
                </svg>
              </div>
            </div>
            <div>
              <span className="font-display text-base font-extrabold tracking-tight text-white">
                OpenMockTest<span className="text-amber-400">.com</span>
              </span>{' '}
              <span className="block text-[10px] font-medium uppercase tracking-widest text-slate-400">
                Zero-OTP Free CBT
              </span>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-1" aria-label="Test Page Sections">
            <a
              href="#blueprint-overview"
              className="rounded-lg px-3 py-2 text-xs font-semibold text-slate-300 transition hover:bg-white/10 hover:text-white"
            >
              Blueprint
            </a>
            <a
              href="#chapter-breakdown"
              className="rounded-lg px-3 py-2 text-xs font-semibold text-slate-300 transition hover:bg-white/10 hover:text-white"
            >
              Section Breakdown
            </a>
            <a
              href="#instructions"
              className="rounded-lg px-3 py-2 text-xs font-semibold text-slate-300 transition hover:bg-white/10 hover:text-white"
            >
              Instructions
            </a>
            <a
              href="#faqs"
              className="rounded-lg px-3 py-2 text-xs font-semibold text-slate-300 transition hover:bg-white/10 hover:text-white"
            >
              FAQs
            </a>
          </nav>

          <button
            type="button"
            data-launch-cbt
            onClick={() => onLaunchCbt(0)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 px-4 py-2 text-xs font-bold text-slate-950 shadow-lg shadow-amber-500/25 transition hover:from-amber-400 hover:to-amber-500"
          >
            <span>{hasInProgressAttempt ? 'Resume Test' : 'Start Free Test'}</span>{' '}
            <span aria-hidden="true">→</span>
          </button>
        </div>

        <div className="border-t border-white/10 bg-[#071326]">
          <div className="mx-auto flex max-w-7xl items-center gap-2 overflow-x-auto whitespace-nowrap px-4 py-2 text-xs text-slate-400 sm:px-6 lg:px-8">
            <Link href={ROUTES.home} prefetch={false} className="hover:text-white transition">
              Home
            </Link>
            <span className="text-slate-600">›</span>
            <Link
              href={examHubPath(test.examSlug)}
              prefetch={false}
              className="hover:text-white transition"
            >
              {examName}
            </Link>
            <span className="text-slate-600">›</span>
            <span className="font-semibold text-amber-300" aria-current="page">
              {testTitle}
            </span>
          </div>
        </div>
      </header>

      <main id="main-content">
        {/* 2. GLASSMORPHIC HERO & TEST SUMMARY CARD */}
        <section
          id="blueprint-overview"
          className="hero-bg relative overflow-hidden pt-8 pb-12 sm:pt-11 sm:pb-16"
        >
          <div className="dot-grid pointer-events-none absolute inset-0 opacity-60" />

          <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
              <div className="lg:col-span-7">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full border border-amber-400/40 bg-amber-500/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-amber-300">
                    {test.sourceLabel ?? `${examName} Pattern`}
                  </span>
                  <span className="rounded-full border border-emerald-400/35 bg-emerald-500/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                    100% Free • Zero OTP
                  </span>
                  <span className="rounded-full border border-blue-400/35 bg-blue-500/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-blue-200">
                    Bilingual EN / HI
                  </span>
                  <span className="rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-slate-200">
                    {test.startsAt ?? 'No Sectional Lock'}
                  </span>
                </div>

                <h1 className="mt-4 font-display text-3xl font-extrabold tracking-tight text-white sm:text-4xl lg:text-[2.65rem] lg:leading-[1.12]">
                  {examName} —{' '}
                  <span className="bg-gradient-to-r from-amber-300 via-amber-400 to-blue-300 bg-clip-text text-transparent">
                    {testTitle}
                  </span>
                </h1>

                <p className="mt-3.5 text-sm sm:text-base leading-relaxed text-slate-300">
                  Mirrors the exact TCS-iON CBT pattern (
                  <strong>
                    {totalQs} Qs, {durationMin} Min, +{mcLabel} / -{mwLabel}, no sectional timer
                  </strong>
                  ). Every section and syllabus topic tested in this paper is listed below so you
                  can plan your attempt and track chapter-level accuracy.
                </p>

                <div className="mt-6 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                  <div className="rounded-2xl border border-white/10 bg-white/[0.06] p-3 backdrop-blur-md">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      Questions
                    </div>
                    <div className="mt-0.5 font-display text-base font-extrabold text-white tabular">
                      {totalQs} Questions
                    </div>
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-white/[0.06] p-3 backdrop-blur-md">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      Max Marks
                    </div>
                    <div className="mt-0.5 font-display text-base font-extrabold text-white tabular">
                      {formatMarkNumber(test.totalMarks)} Marks
                    </div>
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-white/[0.06] p-3 backdrop-blur-md">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      Duration
                    </div>
                    <div className="mt-0.5 font-display text-base font-extrabold text-amber-300 tabular">
                      {durationMin} Minutes
                    </div>
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-white/[0.06] p-3 backdrop-blur-md">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      Marking Scheme
                    </div>
                    <div className="mt-0.5 font-display text-base font-extrabold text-emerald-300 tabular">
                      +{mcLabel} / -{mwLabel}
                    </div>
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-white/[0.06] p-3 backdrop-blur-md">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      Blueprint
                    </div>
                    <div className="mt-0.5 font-display text-base font-extrabold text-blue-300 tabular">
                      {breakdownRows.length} Sections
                    </div>
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-white/[0.06] p-3 backdrop-blur-md">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      Interface
                    </div>
                    <div className="mt-0.5 font-display text-base font-extrabold text-white">
                      EN / हिंदी
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Column: Live Readiness Card */}
              <div className="lg:col-span-5">
                <div className="rounded-3xl border border-white/15 bg-slate-900/80 p-5 sm:p-6 shadow-2xl backdrop-blur-xl">
                  <div className="flex items-center justify-between border-b border-white/10 pb-3.5">
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-widest text-amber-300">
                        Live Readiness Card
                      </span>
                      <h2 className="mt-0.5 font-display text-lg font-bold text-white">
                        Your Attempt Status
                      </h2>
                    </div>
                    <span
                      id="hero-attempt-badge"
                      className={
                        hasInProgressAttempt
                          ? 'rounded-full bg-amber-500/20 px-2.5 py-1 text-[11px] font-bold text-amber-300 tabular'
                          : previousResult
                            ? 'rounded-full bg-emerald-500/20 px-2.5 py-1 text-[11px] font-bold text-emerald-300 tabular'
                            : 'rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-bold text-slate-200'
                      }
                    >
                      {hasInProgressAttempt
                        ? 'In Progress'
                        : previousResult
                          ? 'Completed'
                          : 'Zero-OTP'}
                    </span>
                  </div>

                  <div
                    id="hero-saved-box"
                    className="mt-4 rounded-2xl border border-white/10 bg-white/[0.05] p-4"
                  >
                    {paperMismatch ? (
                      <div>
                        <div className="text-xs font-bold text-amber-300">
                          Paper Updated Since Your Saved Attempt
                        </div>
                        <p className="mt-1 text-xs text-slate-300">
                          This paper&apos;s questions or timing changed. Start fresh to load the
                          latest version cleanly.
                        </p>
                        <button
                          type="button"
                          onClick={onRestartFresh}
                          className="mt-2.5 rounded-lg bg-amber-500 px-3 py-1.5 text-[11px] font-bold text-slate-950 hover:bg-amber-400"
                        >
                          Restart Fresh Attempt
                        </button>
                      </div>
                    ) : hasInProgressAttempt ? (
                      <div>
                        <div className="text-xs font-bold text-amber-300">
                          Saved Attempt Active — Auto-Save Ready
                        </div>
                        <p className="mt-1 text-xs text-slate-300">
                          Your timer and saved answers remain intact. Resume right where you left
                          off or start fresh.
                        </p>
                      </div>
                    ) : previousResult ? (
                      <div>
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-emerald-300">
                            Last Score: {previousResult.score.toFixed(2)} /{' '}
                            {formatMarkNumber(previousResult.totalMarks)}
                          </span>
                          <span className="font-semibold text-amber-300 tabular">
                            Accuracy: {previousResult.accuracy}%
                          </span>
                        </div>
                        <div className="mt-1.5 text-[11px] text-slate-300 tabular">
                          Correct: <strong>{previousResult.correct}</strong> • Wrong:{' '}
                          <strong>{previousResult.wrong}</strong> • Skipped:{' '}
                          <strong>{previousResult.unattempted}</strong>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="text-xs font-semibold text-emerald-300">
                          Not Attempted Yet — Zero OTP Instant Start
                        </div>
                        <p className="mt-1 text-xs text-slate-300">
                          Launch the bilingual TCS-iON CBT interface with live timer, auto-save,
                          and instant chapter-wise scorecard.
                        </p>
                      </>
                    )}
                  </div>

                  {/* Language Toggle */}
                  <div className="mt-4 flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5 text-xs">
                    <span className="font-medium text-slate-300">
                      Exam Language:{' '}
                      <strong id="hero-lang-label" className="text-white">
                        {test.language === 'hi'
                          ? t(lang, 'cbtHindiOnly')
                          : test.language === 'en'
                            ? t(lang, 'cbtEnglishOnly')
                            : lang === 'hi'
                              ? 'Hindi + English'
                              : 'English + Hindi'}
                      </strong>
                    </span>
                    <button
                      id="hero-lang-toggle"
                      type="button"
                      disabled={test.language !== null}
                      onClick={onToggleLang}
                      className="rounded-lg border border-amber-400/40 bg-amber-500/15 px-2.5 py-1 text-[11px] font-bold text-amber-300 hover:bg-amber-500/25 disabled:cursor-not-allowed disabled:opacity-70"
                    >
                      {test.language === 'hi'
                        ? t(lang, 'cbtHindiOnly')
                        : test.language === 'en'
                          ? t(lang, 'cbtEnglishOnly')
                          : lang === 'en'
                            ? 'Default: EN ⇄ HI'
                            : 'Default: हिंदी ⇄ EN'}
                    </button>
                  </div>

                  {hasPartDVariants && (
                    <div className="mt-3 flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5 text-xs">
                      <span className="font-medium text-slate-300">Part D Subject:</span>
                      <div className="flex gap-1.5" role="group" aria-label="Part D language choice">
                        {(['hindi', 'english'] as const).map((choice) => {
                          const active = (partD ?? 'hindi') === choice;
                          return (
                            <button
                              key={choice}
                              type="button"
                              aria-pressed={active}
                              onClick={() => onChangePartD(choice)}
                              className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                                active
                                  ? 'bg-amber-500 text-slate-950'
                                  : 'border border-white/15 bg-white/5 text-slate-300 hover:bg-white/10'
                              }`}
                            >
                              {choice === 'hindi' ? 'Hindi' : 'English'}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <div className="mt-5 space-y-2.5">
                    <button
                      type="button"
                      data-launch-cbt
                      onClick={() => onLaunchCbt(0)}
                      className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-500 to-amber-600 px-5 py-3.5 text-sm font-extrabold text-slate-950 shadow-xl shadow-amber-500/25 transition hover:-translate-y-0.5 hover:from-amber-400 hover:to-amber-500"
                    >
                      <span>
                        {hasInProgressAttempt
                          ? 'Resume Live CBT Test'
                          : `Start Live CBT Test (${totalQs} Qs)`}
                      </span>
                      <span aria-hidden="true">→</span>
                    </button>
                    <a
                      href="#chapter-breakdown"
                      className="flex w-full items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/5 px-5 py-3 text-xs font-bold text-white transition hover:bg-white/10"
                    >
                      <span>View Section &amp; Syllabus Breakdown</span>
                      <span aria-hidden="true">↓</span>
                    </a>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3. SECTION & SYLLABUS BREAKDOWN */}
        <section
          id="chapter-breakdown"
          className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 scroll-mt-24"
        >
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
            <div>
              <span className="inline-flex rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-bold text-amber-800">
                100% Transparent Test Blueprint • {breakdownRows.length} Sections
              </span>
              <h2 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
                Section-Wise Pattern &amp; Syllabus Breakdown
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Exact distribution of all <strong>{totalQs} questions</strong> and{' '}
                <strong>{durationMin} minutes</strong> across {breakdownRows.length} sections (
                {breakdownRows.map((row) => row.name).join(', ')}). Click any section row below to
                inspect covered syllabus topics.
              </p>
            </div>

            <button
              id="open-json-btn"
              type="button"
              onClick={() => setJsonModalOpen(true)}
              className="inline-flex w-fit items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-800 shadow-sm transition hover:border-navy-900 hover:bg-slate-50"
            >
              <span className="font-mono text-amber-600">&lt;/&gt;</span>{' '}
              <span>View Test Blueprint JSON</span>
            </button>
          </div>

          {/* Visual Section Split Bar & Palette Rules Strip */}
          <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="lg:col-span-7 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                <span>
                  Section-Wise Question Split ({totalQs} Qs / {durationMin} Min)
                </span>
                <span className="tabular text-slate-500">No Sectional Lock</span>
              </div>
              <div className="mt-3 flex h-3.5 w-full overflow-hidden rounded-full bg-slate-100">
                {breakdownRows.map((row, idx) => (
                  <div
                    key={row.code}
                    className={`${SPLIT_BAR_COLORS[idx % SPLIT_BAR_COLORS.length]} h-full`}
                    style={{ width: `${row.pct}%` }}
                    title={`${row.name}: ${row.pct}%`}
                  />
                ))}
              </div>
              <div className="mt-3.5 grid grid-cols-1 gap-2 sm:grid-cols-3 text-xs">
                {breakdownRows.map((row, idx) => {
                  const style = SPLIT_DOT_COLORS[idx % SPLIT_DOT_COLORS.length]!;
                  return (
                    <div
                      key={row.code}
                      className="rounded-xl bg-slate-50 p-2.5 border border-slate-200"
                    >
                      <div className={`flex items-center gap-1.5 font-bold ${style.text}`}>
                        <span className={`h-2.5 w-2.5 rounded-full ${style.dot}`} />
                        <span className="truncate">{row.name}</span>
                      </div>
                      <div className="mt-1 font-semibold text-slate-700 tabular">
                        {row.qs} Qs ({row.pct}%) • {row.idealMin} min
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 5-State Palette Legend Card */}
            <div className="lg:col-span-5 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm flex flex-col justify-between">
              <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                <span>CBT Question Palette Symbols</span>
                <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] text-amber-800">
                  5 Live States
                </span>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2 text-[11px] font-semibold text-slate-700">
                <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-emerald-500 font-bold text-white">
                    1
                  </span>
                  <span>Answered</span>
                </div>
                <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-rose-500 font-bold text-white">
                    2
                  </span>
                  <span>Not Answered</span>
                </div>
                <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded border border-slate-300 bg-white font-bold text-slate-700">
                    3
                  </span>
                  <span>Not Visited</span>
                </div>
                <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-violet-600 font-bold text-white">
                    4
                  </span>
                  <span>Marked</span>
                </div>
                <div className="col-span-2 flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-violet-600 font-bold text-white ring-2 ring-emerald-400">
                    5
                  </span>
                  <span>Answered &amp; Marked for Review (evaluated)</span>
                </div>
              </div>
            </div>
          </div>

          {/* Interactive Filter Toolbar */}
          <div className="mt-6 rounded-3xl border border-slate-200 bg-white p-4 sm:p-5 shadow-sm">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-wrap gap-2" role="tablist">
                <button
                  type="button"
                  data-subj-tab="all"
                  onClick={() => setSectionFilter('all')}
                  className={
                    sectionFilter === 'all'
                      ? 'subj-tab-btn rounded-xl bg-[#0F2544] px-3.5 py-2 text-xs font-bold text-white shadow-sm'
                      : 'subj-tab-btn rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-600 hover:text-slate-900'
                  }
                >
                  All Sections ({totalQs} Qs)
                </button>
                {breakdownRows.map((row) => (
                  <button
                    key={row.code}
                    type="button"
                    data-subj-tab={row.code}
                    onClick={() => setSectionFilter(row.code)}
                    className={
                      sectionFilter === row.code
                        ? 'subj-tab-btn rounded-xl bg-[#0F2544] px-3.5 py-2 text-xs font-bold text-white shadow-sm'
                        : 'subj-tab-btn rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-600 hover:text-slate-900'
                    }
                  >
                    {row.name} ({row.qs})
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  id="chap-search"
                  type="text"
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  placeholder="Search section or syllabus topic..."
                  className="w-full sm:w-64 rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 text-xs font-medium text-slate-900 outline-none focus:border-amber-500 focus:bg-white"
                />
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    data-chip="all"
                    onClick={() => setChipFilter('all')}
                    className={
                      chipFilter === 'all'
                        ? 'chip-btn rounded-lg bg-amber-500 px-2.5 py-1.5 text-[11px] font-bold text-slate-950'
                        : 'chip-btn rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-600'
                    }
                  >
                    All
                  </button>
                  <button
                    type="button"
                    data-chip="high"
                    onClick={() => setChipFilter('high')}
                    className={
                      chipFilter === 'high'
                        ? 'chip-btn rounded-lg bg-amber-500 px-2.5 py-1.5 text-[11px] font-bold text-slate-950'
                        : 'chip-btn rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-600'
                    }
                  >
                    High Weightage
                  </button>
                  <button
                    type="button"
                    data-chip="multi"
                    onClick={() => setChipFilter('multi')}
                    className={
                      chipFilter === 'multi'
                        ? 'chip-btn rounded-lg bg-amber-500 px-2.5 py-1.5 text-[11px] font-bold text-slate-950'
                        : 'chip-btn rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-600'
                    }
                  >
                    Multi-Topic
                  </button>
                </div>
              </div>
            </div>

            {/* Desktop Table */}
            <div className="mt-5 hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-y border-slate-200 bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-3 py-3 font-bold">Section &amp; Part</th>
                    <th className="px-3 py-3 font-bold">Qs Taken</th>
                    <th className="px-3 py-3 font-bold">Q. Nos</th>
                    <th className="px-3 py-3 font-bold">Max Marks</th>
                    <th className="px-3 py-3 font-bold">Ideal Time</th>
                    <th className="px-3 py-3 font-bold">Weightage</th>
                    <th className="px-3 py-3 font-bold text-right">Details</th>
                  </tr>
                </thead>
                <tbody id="chapter-tbody" className="divide-y divide-slate-100">
                  {filteredRows.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                        No sections match your filter.
                      </td>
                    </tr>
                  ) : (
                    filteredRows.map((row) => {
                      const isOpen = expandedCode === row.code;
                      const barPct = Math.min(100, Math.round((row.qs / maxQsPerRow) * 100));
                      return (
                        <tr
                          key={row.code}
                          onClick={() => setExpandedCode(isOpen ? null : row.code)}
                          className="cursor-pointer transition hover:bg-slate-50/90"
                        >
                          <td className="px-3 py-3">
                            <div className="font-bold text-slate-900">
                              Part {row.code}. {row.name}
                            </div>
                            <span
                              className={`mt-1 inline-block rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${subjectBadgeClass(row.subjectKey)}`}
                            >
                              {row.subjectKey}
                            </span>
                            {isOpen && (
                              <div className="mt-2.5 flex flex-col justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 sm:flex-row sm:items-center">
                                <div className="text-xs text-slate-800">
                                  <strong className="text-[#0F2544]">Syllabus Topics: </strong>
                                  {row.topics}
                                </div>
                                <button
                                  type="button"
                                  onClick={(event) => {
                                    event.stopPropagation();
                                    onLaunchCbt(row.firstQuestionIndex);
                                  }}
                                  className="shrink-0 rounded-xl bg-[#0F2544] px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-500 hover:text-slate-950 transition"
                                >
                                  Start at {row.qRange.split('–')[0]} →
                                </button>
                              </div>
                            )}
                          </td>
                          <td className="px-3 py-3 tabular">
                            <div className="font-extrabold text-slate-900">
                              {row.qs} Q{row.qs === 1 ? '' : 's'}
                            </div>
                            <div className="mt-1 h-1.5 w-16 rounded-full bg-slate-200">
                              <div
                                className="h-full rounded-full bg-amber-500"
                                style={{ width: `${barPct}%` }}
                              />
                            </div>
                          </td>
                          <td className="px-3 py-3 font-mono text-[11px] font-semibold text-slate-600">
                            {row.qRange}
                          </td>
                          <td className="px-3 py-3 font-mono font-bold text-slate-800 tabular">
                            {formatMarkNumber(row.qs * test.marksCorrect)} M
                          </td>
                          <td className="px-3 py-3 font-semibold text-slate-700 tabular">
                            {row.idealMin} min
                          </td>
                          <td className="px-3 py-3">
                            <span className="rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                              {row.pct}%
                            </span>
                          </td>
                          <td className="px-3 py-3 text-right font-bold text-blue-600">
                            {isOpen ? 'Hide ▲' : 'Topics ▼'}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
                <tfoot
                  id="chapter-tfoot"
                  className="border-t-2 border-slate-200 bg-slate-50 font-bold text-slate-900 tabular"
                >
                  <tr>
                    <td className="px-3 py-3">
                      Filtered Sections: {filteredRows.length} / {breakdownRows.length}
                    </td>
                    <td className="px-3 py-3 text-[#0F2544]">{filteredTotalQs} Qs</td>
                    <td className="px-3 py-3">—</td>
                    <td className="px-3 py-3">
                      {formatMarkNumber(filteredTotalQs * test.marksCorrect)} M
                    </td>
                    <td className="px-3 py-3">{filteredTotalMin} min</td>
                    <td colSpan={2} className="px-3 py-3 text-right text-emerald-700">
                      100% Blueprint Verified
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            {/* Mobile Cards */}
            <div id="chapter-mobile-cards" className="mt-4 space-y-3 md:hidden">
              {filteredRows.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 p-6 text-center text-xs text-slate-500">
                  No sections match your filter.
                </div>
              ) : (
                filteredRows.map((row) => (
                  <div
                    key={row.code}
                    className="rounded-2xl border border-slate-200 bg-slate-50/60 p-3.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span
                          className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${subjectBadgeClass(row.subjectKey)}`}
                        >
                          {row.subjectKey}
                        </span>
                        <h3 className="mt-1 font-display text-sm font-bold text-slate-900">
                          Part {row.code}. {row.name}
                        </h3>
                      </div>
                      <span className="shrink-0 rounded-lg bg-[#0F2544] px-2.5 py-1 text-xs font-extrabold text-amber-300 tabular">
                        {row.qs} Qs
                      </span>
                    </div>
                    <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[11px] tabular">
                      <span className="font-mono text-slate-500">{row.qRange}</span>
                      <span className="rounded bg-emerald-100 px-1.5 py-0.5 font-bold text-emerald-800">
                        {formatMarkNumber(row.qs * test.marksCorrect)} M
                      </span>
                      <span className="text-slate-600 font-semibold">⏱ {row.idealMin}m</span>
                    </div>
                    <div className="mt-2.5 border-t border-slate-200 pt-2 text-xs text-slate-700">
                      <strong>Syllabus Topics:</strong> {row.topics}
                    </div>
                    <button
                      type="button"
                      onClick={() => onLaunchCbt(row.firstQuestionIndex)}
                      className="mt-3 w-full rounded-xl bg-[#0F2544] py-2 text-xs font-bold text-white"
                    >
                      Start at {row.qRange.split('–')[0]} in CBT →
                    </button>
                  </div>
                ))
              )}
            </div>
            <div
              id="chapter-mobile-totals"
              className="mt-4 rounded-2xl bg-[#0F2544] p-4 text-xs text-white md:hidden tabular"
            >
              <div className="flex justify-between font-bold">
                <span>Filtered: {filteredRows.length} Sections</span>
                <span className="text-amber-300">
                  {filteredTotalQs} Qs • {filteredTotalMin} min
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* 4. OFFICIAL INSTRUCTIONS & SCORING STRATEGY PANEL */}
        <section
          id="instructions"
          className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 scroll-mt-24"
        >
          <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
            <div className="flex flex-col justify-between gap-3 border-b border-slate-200 pb-4 sm:flex-row sm:items-center">
              <div>
                <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700">
                  CBT Exam Rules
                </span>
                <h2 className="mt-2 font-display text-2xl font-extrabold text-slate-900">
                  CBT Instructions &amp; Scoring Strategy
                </h2>
              </div>
              <button
                type="button"
                data-launch-cbt
                onClick={() => onLaunchCbt(0)}
                className="rounded-xl bg-[#0F2544] px-4 py-2.5 text-xs font-bold text-white hover:bg-amber-500 hover:text-slate-950 transition"
              >
                Launch CBT Interface →
              </button>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 text-xs leading-relaxed text-slate-600">
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <div className="font-display text-sm font-bold text-slate-900">
                  1. Marking &amp; Penalty
                </div>
                <p className="mt-1.5">
                  <strong>+{mcLabel} mark</strong> for every correct answer,{' '}
                  <strong>-{mwLabel} mark</strong> deducted for each wrong answer, and{' '}
                  <strong>0 marks</strong> for unattempted questions.
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <div className="font-display text-sm font-bold text-slate-900">
                  2. Duration &amp; Free Navigation
                </div>
                <p className="mt-1.5">
                  Total duration is <strong>{durationMin} minutes</strong>. There is{' '}
                  <strong>no sectional timer</strong>—switch freely between all sections at any
                  point during the exam.
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <div className="font-display text-sm font-bold text-slate-900">
                  3. Auto-Save &amp; Review Rules
                </div>
                <p className="mt-1.5">
                  Responses save locally on every click. Questions marked as{' '}
                  <strong>Answered &amp; Marked for Review</strong> are included in your final score.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 5. SEO FAQ ACCORDION */}
        <section id="faqs" className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8 scroll-mt-24">
          <div className="text-center">
            <span className="rounded-full bg-slate-200/70 px-3 py-1 text-xs font-bold text-slate-700">
              Quick Answers
            </span>
            <h2 className="mt-2 font-display text-2xl font-extrabold text-slate-900 sm:text-3xl">
              Frequently Asked Questions
            </h2>
          </div>
          <div id="faq-container" className="mt-7 space-y-3">
            {faqs.map((faq, index) => {
              const isOpen = openFaqIndex === index;
              return (
                <div
                  key={faq.q}
                  className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
                >
                  <button
                    type="button"
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left font-display text-sm font-bold text-slate-900"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaqIndex(isOpen ? -1 : index)}
                  >
                    <span>{faq.q}</span>
                    <span className="font-mono text-lg text-slate-500">{isOpen ? '−' : '+'}</span>
                  </button>
                  <div
                    className={`${isOpen ? '' : 'hidden '}px-5 pb-4 text-xs sm:text-sm leading-relaxed text-slate-600`}
                  >
                    {faq.a}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </main>

      {/* FOOTER */}
      <footer className="border-t border-slate-800 bg-[#09182E] text-slate-300">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <span className="font-display text-base font-extrabold text-white">
                OpenMockTest<span className="text-amber-400">.com</span>
              </span>
              <p className="mt-2 text-xs leading-relaxed text-slate-400">
                100% Free, Zero-OTP Computer-Based Testing platform with transparent section
                blueprints and instant diagnostic scorecards.
              </p>
            </div>
            <div>
              <h3 className="font-display text-xs font-bold uppercase tracking-wider text-white">
                Exam Hubs
              </h3>
              <ul className="mt-3 space-y-2 text-xs">
                {EXAM_HUBS.slice(0, 5).map((hub) => (
                  <li key={hub.id}>
                    <Link
                      href={hub.url}
                      prefetch={false}
                      className="hover:text-amber-400 transition"
                    >
                      {hub.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="font-display text-xs font-bold uppercase tracking-wider text-white">
                Study Loop
              </h3>
              <ul className="mt-3 space-y-2 text-xs">
                <li>
                  <Link
                    href={SOCIAL_ROUTES.telegram}
                    prefetch={false}
                    className="text-sky-300 hover:underline"
                  >
                    Telegram — Daily Chapter PDFs
                  </Link>
                </li>
                <li>
                  <Link
                    href={SOCIAL_ROUTES.whatsapp}
                    prefetch={false}
                    className="text-emerald-300 hover:underline"
                  >
                    WhatsApp — Exam &amp; Mock Alerts
                  </Link>
                </li>
                <li>
                  <Link
                    href={SOCIAL_ROUTES.youtube}
                    prefetch={false}
                    className="text-rose-300 hover:underline"
                  >
                    YouTube — Video Solutions
                  </Link>
                </li>
              </ul>
            </div>
            <div>
              <h3 className="font-display text-xs font-bold uppercase tracking-wider text-white">
                Platform
              </h3>
              <ul className="mt-3 space-y-2 text-xs">
                <li>
                  <Link href={ROUTES.mockTests} prefetch={false} className="hover:text-amber-400 transition">
                    All Mock Tests
                  </Link>
                </li>
                <li>
                  <Link href={ROUTES.privacyPolicy} prefetch={false} className="hover:text-amber-400 transition">
                    Privacy Policy
                  </Link>
                </li>
                <li>
                  <Link href={ROUTES.disclaimer} prefetch={false} className="hover:text-amber-400 transition">
                    Disclaimer
                  </Link>
                </li>
              </ul>
            </div>
          </div>
          <div className="mt-8 border-t border-white/10 pt-5 text-center text-xs text-slate-400">
            &copy; {new Date().getUTCFullYear()} OpenMockTest.com. Independent exam preparation
            platform; not affiliated with any government exam body.
          </div>
        </div>
      </footer>

      {/* Sticky Mobile Bottom CTA Bar */}
      <div className="fixed bottom-0 inset-x-0 z-30 border-t border-slate-200 bg-white/95 p-3 backdrop-blur-md md:hidden">
        <button
          type="button"
          data-launch-cbt
          onClick={() => onLaunchCbt(0)}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 py-3 text-xs font-extrabold text-slate-950 shadow-lg"
        >
          <span>{hasInProgressAttempt ? 'Resume CBT Test' : `Start Free CBT Test (${totalQs} Qs)`}</span>
          <span aria-hidden="true">→</span>
        </button>
      </div>

      {/* MODAL: BLUEPRINT JSON VIEWER */}
      <div
        id="json-modal"
        className={`${jsonModalOpen ? 'flex' : 'hidden'} fixed inset-0 z-50 items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm`}
        role="dialog"
        aria-modal="true"
        aria-label="Test Blueprint JSON"
      >
        <div className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl fade-in">
          <div className="flex items-center justify-between bg-[#0F2544] px-5 py-3.5 text-white">
            <div className="font-display text-sm font-bold">
              OpenMockTest Blueprint JSON ({breakdownRows.length} Sections • {totalQs} Qs)
            </div>
            <div className="flex items-center gap-2">
              <button
                id="copy-json-btn"
                type="button"
                onClick={copyBlueprintJson}
                className="rounded-lg bg-amber-500 px-3 py-1 text-xs font-bold text-slate-950 hover:bg-amber-400"
              >
                {copiedJson ? 'Copied!' : 'Copy JSON'}
              </button>
              <button
                id="close-json-btn"
                type="button"
                onClick={() => setJsonModalOpen(false)}
                className="rounded-lg border border-white/20 px-2.5 py-1 text-xs font-bold hover:bg-white/10"
              >
                ✕
              </button>
            </div>
          </div>
          <pre
            id="json-code-box"
            className="flex-1 overflow-auto bg-slate-900 p-4 font-mono text-[11px] leading-relaxed text-emerald-300 thin-scroll"
          >
            {blueprintJson}
          </pre>
        </div>
      </div>
    </div>
  );
}
