'use client';

import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from 'react';
import { HERO_PREVIEW_QUESTIONS } from '@/config/hero-preview';
import { usePractice } from './usePractice';

type HeroProps = {
  query: string;
  onQueryChange: (value: string) => void;
  onSearchGo: () => void;
  onChipSearch: (value: string) => void;
};

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

export function Hero({ query, onQueryChange, onSearchGo, onChipSearch }: HeroProps) {
  const [current, setCurrent] = useState(0);
  const [answers, setAnswers] = useState<(number | null)[]>([null, null, null]);
  const [secondsLeft, setSecondsLeft] = useState(59 * 60 + 48);
  const previewTabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const { data: practiceData } = usePractice();
  const practiceCounts = practiceData ? Object.values(practiceData.counts) : [];
  const totalMocks = practiceCounts.reduce((sum, entry) => sum + (entry.mocks ?? 0), 0);
  const totalShifts = practiceCounts.reduce((sum, entry) => sum + (entry.shifts ?? 0), 0);
  const totalUniqueDrills = practiceCounts.reduce((sum, entry) => sum + (entry.uniqueDrills ?? 0), 0);
  const totalPyqs = practiceCounts.reduce((sum, entry) => sum + (entry.pyqs ?? 0), 0);
  const heroStatValue = practiceData
    ? totalMocks > 0
      ? `${totalMocks}+`
      : totalShifts > 0
        ? `${totalShifts}`
        : `${totalPyqs}`
    : '81';
  const heroStatLabel = practiceData
    ? totalMocks > 0
      ? 'Free Mocks & PYQs'
      : totalShifts > 0
        ? `Free Shifts • ${totalUniqueDrills || totalPyqs} Drills`
        : 'Free PYQs & Drills'
    : 'Free Shifts & Drills';

  function handlePreviewTabKeyDown(event: ReactKeyboardEvent<HTMLButtonElement>, index: number) {
    const count = HERO_PREVIEW_QUESTIONS.length;
    let nextIndex: number | null = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % count;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + count) % count;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = count - 1;
    if (nextIndex === null) return;
    event.preventDefault();
    setCurrent(nextIndex);
    previewTabRefs.current[nextIndex]?.focus();
  }

  useEffect(() => {
    const timer = setInterval(() => {
      setSecondsLeft((value) => (value > 0 ? value - 1 : 60 * 60));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const question = HERO_PREVIEW_QUESTIONS[current] ?? HERO_PREVIEW_QUESTIONS[0];
  if (!question) return null;
  const chosen = answers[current] ?? null;
  const attempted = answers.filter((answer) => answer !== null).length;
  const score = answers.reduce<number>((total, answer, index) => {
    if (answer === null) return total;
    const target = HERO_PREVIEW_QUESTIONS[index];
    if (!target) return total;
    return total + (answer === target.correctIndex ? 2 : -0.25);
  }, 0);

  function selectOption(optionIndex: number) {
    if (answers[current] !== null) return;
    setAnswers((previous) => previous.map((answer, index) => (index === current ? optionIndex : answer)));
  }

  function resetPreview() {
    setAnswers([null, null, null]);
    setCurrent(0);
  }

  const minutes = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const seconds = String(secondsLeft % 60).padStart(2, '0');

  return (
    <section className="relative hero-surface text-white overflow-hidden pt-10 pb-20 lg:pt-14 lg:pb-24">
      {/* Subtle Dot-Grid Background Layer */}
      <div className="absolute inset-0 bg-dot-grid opacity-70 pointer-events-none"></div>

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left Hero Column */}
          <div className="lg:col-span-7 space-y-6">
            {/* Pulsing Emerald Badge */}
            <div className="inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-400/25 text-emerald-300 text-xs sm:text-sm font-medium">
              <span className="w-2 h-2 rounded-full bg-emerald-400 pulse-emerald shrink-0"></span>
              <span>100% Free &bull; Zero Login or OTP &bull; Real Exam Interface</span>
            </div>

            {/* Headline */}
            <h1 className="font-display font-extrabold text-4xl sm:text-5xl lg:text-[3.55rem] leading-[1.08] tracking-tight text-white">
              Practice Like Exam Day.{' '}
              <span className="block mt-1 bg-gradient-to-r from-blue-400 via-indigo-400 to-emerald-400 bg-clip-text text-transparent">
                Zero Paywalls.
              </span>
            </h1>

            {/* Subheadline */}
            <p className="text-slate-300 text-base sm:text-lg leading-relaxed max-w-2xl">
              Instant RRB NTPC CBT practice, shift-wise previous year papers, and chapter-wise
              accuracy analytics; SSC, Railway, Police &amp; Banking coming soon.
            </p>

            {/* Hero Live Search Input */}
            <div className="max-w-xl">
              <div className="relative group">
                <div className="absolute -inset-0.5 rounded-2xl bg-gradient-to-r from-blue-500/40 via-indigo-500/40 to-emerald-500/30 opacity-60 group-focus-within:opacity-100 blur-sm transition-opacity"></div>
                <div className="relative flex items-center bg-slate-900/95 border border-slate-700/90 rounded-2xl p-1.5 shadow-2xl">
                  <svg
                    className="w-5 h-5 text-slate-400 ml-3 shrink-0"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="2"
                      d="M21 21l-4.35-4.35m0 0A7.5 7.5 0 105.1 5.1a7.5 7.5 0 0011.55 11.55z"
                    />
                  </svg>
                  <input
                    id="heroSearchInput"
                    type="text"
                    placeholder="Search SSC GD, RRB NTPC, UP Police..."
                    autoComplete="off"
                    className="w-full bg-transparent text-white placeholder-slate-400 text-sm sm:text-base px-3 py-2.5 focus:outline-none"
                    aria-label="Search exam hubs"
                    value={query}
                    onChange={(event) => onQueryChange(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') {
                        event.preventDefault();
                        onSearchGo();
                      }
                    }}
                  />
                  <button
                    id="heroSearchGoBtn"
                    type="button"
                    className="shrink-0 px-4 sm:px-5 py-2.5 site-button text-sm font-semibold transition-all"
                    onClick={onSearchGo}
                  >
                    Find Mocks
                  </button>
                </div>
              </div>

              {/* Popular Shortcut Chips */}
              <div className="flex flex-wrap items-center gap-2 mt-3.5">
                <span className="text-xs font-medium text-slate-300 mr-1">Popular:</span>
                <button
                  type="button"
                  data-chip-search="RRB NTPC"
                  className="hero-chip px-3 py-1 max-sm:min-h-[44px] rounded-lg bg-slate-800/80 hover:bg-slate-700/80 border border-slate-700/80 text-xs font-medium text-slate-200 transition-colors"
                  onClick={() => onChipSearch('RRB NTPC')}
                >
                  RRB NTPC
                </button>
                <button
                  type="button"
                  data-chip-search="SSC CGL"
                  className="hero-chip px-3 py-1 max-sm:min-h-[44px] rounded-lg bg-slate-800/80 hover:bg-slate-700/80 border border-slate-700/80 text-xs font-medium text-slate-200 transition-colors"
                  onClick={() => onChipSearch('SSC CGL')}
                >
                  SSC CGL
                </button>
                <button
                  type="button"
                  data-chip-search="SSC GD"
                  className="hero-chip px-3 py-1 max-sm:min-h-[44px] rounded-lg bg-slate-800/80 hover:bg-slate-700/80 border border-slate-700/80 text-xs font-medium text-slate-200 transition-colors"
                  onClick={() => onChipSearch('SSC GD')}
                >
                  SSC GD
                </button>
                <button
                  type="button"
                  data-chip-search="UP Police"
                  className="hero-chip px-3 py-1 max-sm:min-h-[44px] rounded-lg bg-slate-800/80 hover:bg-slate-700/80 border border-slate-700/80 text-xs font-medium text-slate-200 transition-colors"
                  onClick={() => onChipSearch('UP Police')}
                >
                  UP Police
                </button>
              </div>
            </div>

            {/* Compact Trust Stats Row */}
            <div className="pt-3 flex flex-wrap items-center gap-x-6 gap-y-3 text-sm text-slate-300 border-t border-slate-800/80 max-w-xl">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-blue-400"></span>
                <span className="font-mono font-semibold text-white">16</span>
                <span>Exam Hubs</span>
              </div>
              <div className="hidden sm:block h-4 w-px bg-slate-800"></div>
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-indigo-400"></span>
                <span className="font-mono font-semibold text-white">{heroStatValue}</span>
                <span>{heroStatLabel}</span>
              </div>
              <div className="hidden sm:block h-4 w-px bg-slate-800"></div>
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
                <span className="font-medium text-white">Instant Chapter Report</span>
              </div>
            </div>
          </div>

          {/* Right Hero Column: Interactive Floating CBT Mini-Preview Card */}
          <div className="lg:col-span-5">
            <div className="relative">
              {/* Soft Glow Behind Card */}
              <div className="absolute -inset-3 bg-gradient-to-tr from-blue-600/20 via-indigo-500/20 to-emerald-500/15 rounded-3xl blur-2xl pointer-events-none"></div>

              <div className="relative glass-card-dark rounded-3xl overflow-hidden">
                {/* Top Micro Label */}
                <div className="px-5 py-3 bg-slate-900/70 border-b border-slate-700/60 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                    <span className="text-xs font-semibold tracking-wide uppercase text-slate-200">
                      Try a Live Question &mdash; Zero Login
                    </span>
                  </div>
                  <div className="font-mono text-xs px-2.5 py-0.5 rounded-full bg-slate-800 border border-slate-700 text-amber-300 font-semibold">
                    Score: <span id="heroPreviewScore">{score.toFixed(2)}</span>
                  </div>
                </div>

                {/* Realistic CBT Header Bar */}
                <div className="px-5 py-3 bg-slate-950/60 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-display font-bold text-white">Sample &bull; 3 Qs</span>
                    <span className="px-2 py-0.5 rounded-md bg-blue-500/15 border border-blue-400/30 text-blue-300 font-mono text-[11px] font-semibold">
                      +2.0 / -0.25
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 font-mono text-slate-200 bg-slate-800/90 px-2.5 py-1 rounded-lg border border-slate-700/80">
                    <svg className="w-3.5 h-3.5 text-amber-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth="2"
                        d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
                      />
                    </svg>
                    <span id="heroCbtTimer">
                      {minutes}:{seconds}
                    </span>
                  </div>
                </div>

                {/* Subject Switcher Tabs (3 Questions) */}
                <div
                  className="px-5 pt-4 flex items-center gap-2"
                  role="tablist"
                  aria-label="Sample CBT Questions"
                >
                  {HERO_PREVIEW_QUESTIONS.map((item, index) => {
                    const answered = (answers[index] ?? null) !== null;
                    const isCorrect = answered && answers[index] === item.correctIndex;
                    let tabClasses =
                      'hero-q-tab flex-1 py-1.5 px-2.5 max-sm:min-h-[44px] rounded-xl text-xs font-semibold transition-all border ';
                    if (index === current) {
                      tabClasses += 'bg-blue-600/25 border-blue-400/70 text-white shadow-sm';
                    } else if (answered) {
                      tabClasses += isCorrect
                        ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                        : 'bg-rose-500/15 border-rose-500/40 text-rose-300';
                    } else {
                      tabClasses += 'bg-slate-800/70 border-slate-700/70 text-slate-300 hover:text-white';
                    }
                    return (
                      <button
                        key={item.subject}
                        ref={(el) => {
                          previewTabRefs.current[index] = el;
                        }}
                        type="button"
                        role="tab"
                        aria-selected={index === current}
                        tabIndex={index === current ? 0 : -1}
                        data-q-index={index}
                        className={tabClasses}
                        onClick={() => setCurrent(index)}
                        onKeyDown={(event) => handlePreviewTabKeyDown(event, index)}
                      >
                        Q{index + 1} &bull; {item.subject}
                      </button>
                    );
                  })}
                </div>

                {/* Question & Options Container */}
                <div className="p-5 space-y-4">
                  <p
                    id="heroQuestionText"
                    className="text-sm sm:text-[15px] font-medium text-slate-100 leading-relaxed min-h-[3.2rem]"
                  >
                    {question.text}
                  </p>

                  {/* Clickable A/B/C/D Options */}
                  <div id="heroOptionsGrid" className="space-y-2.5">
                    {question.options.map((option, optionIndex) => {
                      let buttonClasses =
                        'w-full text-left px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm font-medium flex items-center justify-between gap-3 transition-all ';
                      let letterClasses =
                        'w-6 h-6 rounded-lg font-mono text-xs font-bold flex items-center justify-center shrink-0 ';
                      let trailing: ReactNode = null;

                      if (chosen === null) {
                        buttonClasses +=
                          'bg-slate-800/60 hover:bg-slate-800 border-slate-700/80 hover:border-blue-400/60 text-slate-200';
                        letterClasses += 'bg-slate-900 text-slate-300 border border-slate-700';
                      } else if (optionIndex === question.correctIndex) {
                        buttonClasses += 'bg-emerald-500/15 border-emerald-400/70 text-emerald-100';
                        letterClasses += 'bg-emerald-500 text-slate-950';
                        trailing = (
                          <span className="text-[11px] font-mono font-bold text-emerald-300">+2.0</span>
                        );
                      } else if (optionIndex === chosen) {
                        buttonClasses += 'bg-rose-500/15 border-rose-400/70 text-rose-100';
                        letterClasses += 'bg-rose-500 text-white';
                        trailing = (
                          <span className="text-[11px] font-mono font-bold text-rose-300">-0.25</span>
                        );
                      } else {
                        buttonClasses += 'bg-slate-900/40 border-slate-800 text-slate-300 opacity-90';
                        letterClasses += 'bg-slate-800 text-slate-300';
                      }

                      return (
                        <button
                          key={option}
                          type="button"
                          className={buttonClasses}
                          onClick={() => selectOption(optionIndex)}
                        >
                          <span className="flex items-center gap-3 min-w-0">
                            <span className={letterClasses}>{OPTION_LETTERS[optionIndex]}</span>{' '}
                            <span className="truncate">{option}</span>
                          </span>
                          {trailing === null ? null : <> {trailing}</>}
                        </button>
                      );
                    })}
                  </div>

                  {/* Instant 1-Line Shortcut Explanation */}
                  <div
                    id="heroExplanationBox"
                    className={
                      chosen === null
                        ? 'hidden rounded-xl p-3 text-xs leading-relaxed border'
                        : chosen === question.correctIndex
                          ? 'rounded-xl p-3 text-xs leading-relaxed border bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
                          : 'rounded-xl p-3 text-xs leading-relaxed border bg-amber-500/10 border-amber-500/30 text-amber-200'
                    }
                  >
                    {chosen === null ? null : (
                      <>
                        <strong className="font-semibold">
                          {chosen === question.correctIndex ? 'Correct!' : 'Shortcut:'}
                        </strong>{' '}
                        {question.shortcut}
                      </>
                    )}
                  </div>

                  {/* Bottom Action Strip */}
                  <div className="pt-2 border-t border-slate-800/90 flex items-center justify-between text-xs">
                    <span id="heroAttemptStatus" className="text-slate-300 font-mono">
                      {attempted} / {HERO_PREVIEW_QUESTIONS.length} attempted
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        id="heroResetPreviewBtn"
                        type="button"
                        className="px-2.5 py-1.5 max-sm:min-h-[44px] rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 transition-colors"
                        onClick={resetPreview}
                      >
                        Reset
                      </button>
                      <button
                        id="heroNextQBtn"
                        type="button"
                        className="px-3 py-1.5 max-sm:min-h-[44px] rounded-lg bg-blue-600/90 hover:bg-blue-500 text-white font-semibold transition-colors"
                        onClick={() => setCurrent((index) => (index + 1) % HERO_PREVIEW_QUESTIONS.length)}
                      >
                        Next Q &rarr;
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
