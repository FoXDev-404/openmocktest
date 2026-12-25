'use client';

import { useEffect, useState, type ReactNode } from 'react';
import type { HeroCopy } from '@/lib/page-builder';
import { pageCopy } from '@/lib/i18n';
import { HERO_PREVIEW_QUESTIONS } from '@/config/hero-preview';
import { ArrowUpRight, BookOpen, History, Keyboard, NotebookPen, Pause, Play, Search } from 'lucide-react';
import { EXAM_HUBS } from '@/config/exams';
import { ROUTES } from '@/config/routes';
import { homeStudyCopy as c, readHomeActivity, type Activity } from '@/lib/home-study';
import { LiveRegion, Tab, TabList, TabPanel, Tabs, usePausableTimer } from '@/components/a11y';
import { usePractice } from './usePractice';

type HeroProps = {
  copy?: HeroCopy;
  query: string;
  onQueryChange: (value: string) => void;
  onSearchGo: () => void;
  onChipSearch: (value: string) => void;
};

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;
const PREVIEW_QUESTION_INDICES = HERO_PREVIEW_QUESTIONS.map((_, index) => index);

export function Hero({ copy, query, onQueryChange, onSearchGo, onChipSearch }: HeroProps) {
  const [locale, setLocale] = useState<'en' | 'hi'>('en');
  const text = copy?.[locale];
  const [current, setCurrent] = useState(0);
  const [answers, setAnswers] = useState<(number | null)[]>([null, null, null]);
  const {
    secondsLeft,
    paused: timerPaused,
    togglePaused: toggleTimerPaused,
  } = usePausableTimer(59 * 60 + 48);
  const { data: practiceData } = usePractice();
  const practiceCounts = practiceData ? Object.values(practiceData.counts) : [];
  const totalMocks = practiceCounts.reduce((sum, entry) => sum + (entry.mocks ?? 0), 0);
  const totalShifts = practiceCounts.reduce((sum, entry) => sum + (entry.shifts ?? 0), 0);
  const totalUniqueDrills = practiceCounts.reduce((sum, entry) => sum + (entry.uniqueDrills ?? 0), 0);
  const [activity, setActivity] = useState<Activity>({});
  useEffect(() => {
    function refresh() {
      try { setActivity(readHomeActivity(window.localStorage, Date.now())); }
      catch { setActivity({}); }
    }
    refresh();
    window.addEventListener('pageshow', refresh);
    window.addEventListener('focus', refresh);
    return () => {
      window.removeEventListener('pageshow', refresh);
      window.removeEventListener('focus', refresh);
    };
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
    <section className="study-intro">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="study-layout">
          <div className="study-lead">
            {text && <button type="button" className="float-right ml-2 rounded-lg border border-current px-2 py-1 text-xs font-bold"
              onClick={() => setLocale(locale === 'en' ? 'hi' : 'en')}>{pageCopy[locale].switchLang}</button>}
            <p lang={text && locale} className={text ? 'study-kicker [overflow-wrap:anywhere]' : 'study-kicker'}>{text?.badge ?? c.label}</p>
            <h1 lang={text && locale} className={text ? 'font-display [overflow-wrap:anywhere]' : 'font-display'}>{text?.heading ?? 'Practice Like Exam Day.'}{' '}<span>{text?.highlight ?? 'Zero Paywalls.'}</span></h1>
            <p lang={text && locale} className={text ? 'study-summary [overflow-wrap:anywhere]' : 'study-summary'}>{text?.intro ?? c.intro}</p>
            <form className="study-search" role="search" onSubmit={event => { event.preventDefault(); onSearchGo(); }}>
              <Search size={20} aria-hidden />
              <input id="heroSearchInput" type="search" placeholder="Search SSC GD, RRB NTPC, UP Police..."
                autoComplete="off" aria-label={c.search} value={query} onChange={event => onQueryChange(event.target.value)} />
              <button id="heroSearchGoBtn" className={text ? 'max-w-[45%] !whitespace-normal [overflow-wrap:anywhere]' : undefined} lang={text && locale} type="submit">{text?.searchButton ?? 'Find Mocks'}</button>
            </form>
            <div className="study-shortcuts" aria-label={c.shortcuts}>
              {['RRB NTPC','SSC CGL','SSC GD','UP Police'].map(name => (
                <button type="button" className="hero-chip" key={name} data-chip-search={name}
                  onClick={() => onChipSearch(name)}>{name}</button>
              ))}
            </div>
            {(activity.resume || activity.recent) && (
              <div className="study-activity">
                {[activity.resume, activity.recent].map(item => item && (
                  <a key={item.href} href={item.href}>
                    <strong>{item.score ? c.recent + ' · ' + item.score : c.resume}</strong>
                    <span>{item.name}</span><ArrowUpRight size={16} aria-hidden />
                  </a>
                ))}
              </div>
            )}
            <nav className="study-tasks" aria-label={c.stats}>
              {[
                { href: ROUTES.rrbNtpcGraduatePyq, label: c.papers, icon: BookOpen },
                { href: ROUTES.revision, label: c.revise, icon: History },
                { href: ROUTES.dailyQuiz, label: c.quiz, icon: NotebookPen },
                { href: ROUTES.typingTool, label: c.typing, icon: Keyboard },
              ].map(({ href, label, icon: Icon }) => (
                <a key={href} href={href}><Icon size={18} aria-hidden />{label}<ArrowUpRight size={15} aria-hidden /></a>
              ))}
            </nav>
            <p className="study-counts">
              {EXAM_HUBS.length} {c.hubs}
              {practiceData && totalShifts > 0 && ' · ' + totalShifts + ' ' + c.shifts}
              {practiceData && totalUniqueDrills > 0 && ' · ' + totalUniqueDrills + ' ' + c.drills}
              {practiceData && totalMocks > 0 && ' · ' + totalMocks + ' ' + c.mocks}
            </p>
          </div>
          <div className="study-preview">
            <div className="relative">
              <div className="relative overflow-hidden">
                {/* Top Micro Label */}
                <div className="px-5 py-3 bg-slate-900/70 border-b border-slate-700/60 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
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
                  <div className="flex items-center gap-1.5">
                    <div className="flex items-center gap-1.5 font-mono text-slate-200 bg-slate-800/90 px-2.5 py-1 rounded-lg border border-slate-700/80">
                      <svg
                        aria-hidden="true"
                        className="w-3.5 h-3.5 text-amber-400"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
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
                    <button
                      id="heroTimerToggleBtn"
                      type="button"
                      aria-pressed={timerPaused}
                      aria-label={timerPaused ? 'Resume preview timer' : 'Pause preview timer'}
                      onClick={toggleTimerPaused}
                      className="inline-flex items-center gap-1 font-sans text-[11px] font-semibold text-slate-200 hover:text-white bg-slate-800/90 hover:bg-slate-700/90 px-2 py-1 max-sm:min-h-[44px] rounded-lg border border-slate-700/80 transition-colors"
                    >
                      {timerPaused ? (
                        <>
                          <Play aria-hidden="true" className="w-3 h-3 text-emerald-400" />
                          <span>Resume</span>
                        </>
                      ) : (
                        <>
                          <Pause aria-hidden="true" className="w-3 h-3 text-amber-400" />
                          <span>Pause</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {/* Subject Switcher Tabs (3 Questions) */}
                <Tabs
                  values={PREVIEW_QUESTION_INDICES}
                  activeValue={current}
                  onChange={setCurrent}
                  idPrefix="hero-preview"
                >
                  <TabList
                    className="px-5 pt-4 flex items-center gap-2"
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
                        <Tab
                          key={item.subject}
                          value={index}
                          index={index}
                          data-q-index={index}
                          className={tabClasses}
                        >
                          Q{index + 1} &bull; {item.subject}
                        </Tab>
                      );
                    })}
                  </TabList>

                  {/* Question & Options Container */}
                  <TabPanel className="p-5 space-y-4">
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
                  <LiveRegion
                    id="heroExplanationBox"
                    active={chosen !== null}
                    activeClassName={
                      chosen === question.correctIndex
                        ? 'rounded-xl p-3 text-xs leading-relaxed border bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
                        : 'rounded-xl p-3 text-xs leading-relaxed border bg-amber-500/10 border-amber-500/30 text-amber-200'
                    }
                  >
                    <strong className="font-semibold">
                      {chosen === question.correctIndex ? 'Correct!' : 'Shortcut:'}
                    </strong>{' '}
                    {question.shortcut}
                  </LiveRegion>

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
                  </TabPanel>
                </Tabs>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
