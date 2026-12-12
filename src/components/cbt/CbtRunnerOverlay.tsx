'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RichText } from '@/components/RichText';
import { BrandLockup } from '@/components/BrandLockup';
import { CbtSubmitModal } from '@/components/cbt/CbtSubmitModal';
import { API_ROUTES, resultPath } from '@/config/routes';
import {
  formatCountdown,
  formatMarkNumber,
  formatQuestionStopwatch,
  paletteCounts,
  paletteState,
  remainingSeconds,
  type PaletteStatus,
} from '@/lib/cbt';
import { t } from '@/lib/i18n';
import {
  saveResultToStorage,
  saveUnsyncedAttempt,
  type CbtStage,
} from '@/store/useCbtStore';
import type {
  AttemptResponses,
  GradeResponse,
  Lang,
  OptionIndex,
  PaperPayload,
  PartDChoice,
  PublicQuestion,
  SubmitAttemptResponse,
} from '@/types/domain';

type CbtRunnerOverlayProps = {
  paper: PaperPayload;
  activeQuestions: readonly PublicQuestion[];
  stage: CbtStage;
  lang: Lang;
  partD: PartDChoice | null;
  currentIndex: number;
  responses: AttemptResponses;
  visited: Record<string, boolean>;
  startedAt: number | null;
  clientAttemptUid: string;
  submitting: boolean;
  candidateName: string | null;
  isAuthenticated: boolean;
  onToggleLang: () => void;
  onGoToQuestion: (index: number, questionId: string | undefined) => void;
  onSelectOption: (questionId: string, option: OptionIndex) => void;
  onClearResponse: (questionId: string) => void;
  onMarkAndAdvance: (
    questionId: string,
    nextIndex: number,
    nextQuestionId: string | undefined,
  ) => void;
  onSaveAndAdvance: (
    questionId: string,
    nextIndex: number,
    nextQuestionId: string | undefined,
  ) => void;
  onAddQuestionSeconds: (questionId: string, deltaSec: number) => void;
  onExit: () => void;
  onSetSubmitting: (submitting: boolean) => void;
  onResetAttempt: () => void;
};

type ApiSubmitEnvelope =
  | { ok: true; data: GradeResponse | SubmitAttemptResponse }
  | { ok: false; error: { code: string; message: string } };

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;
const TIMER_MILESTONES: Readonly<Record<number, string>> = {
  600: '10 minutes remaining',
  300: '5 minutes remaining',
  60: '1 minute remaining',
};

function initialsFromName(name: string | null): string {
  if (!name) return 'OM';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0] ?? '';
  if (!first) return 'OM';
  if (parts.length === 1) return first.slice(0, 2).toUpperCase();
  const last = parts[parts.length - 1] ?? '';
  return `${first[0] ?? ''}${last[0] ?? ''}`.toUpperCase() || 'OM';
}

function paletteButtonClass(status: PaletteStatus, isCurrent: boolean): string {
  let cls = 'border border-slate-300 bg-white text-slate-600';
  if (status === 'answered_marked') {
    cls = 'bg-violet-600 text-white ring-2 ring-emerald-400';
  } else if (status === 'marked') {
    cls = 'bg-violet-600 text-white';
  } else if (status === 'answered') {
    cls = 'bg-emerald-500 text-white';
  } else if (status === 'not_answered') {
    cls = 'bg-rose-500 text-white';
  }
  return `h-9 rounded-lg text-xs font-bold ${cls}${
    isCurrent ? ' outline outline-2 outline-offset-1 outline-amber-500' : ''
  }`;
}

export function CbtRunnerOverlay({
  paper,
  activeQuestions,
  stage,
  lang,
  partD,
  currentIndex,
  responses,
  visited,
  startedAt,
  clientAttemptUid,
  submitting,
  candidateName,
  isAuthenticated,
  onToggleLang,
  onGoToQuestion,
  onSelectOption,
  onClearResponse,
  onMarkAndAdvance,
  onSaveAndAdvance,
  onAddQuestionSeconds,
  onExit,
  onSetSubmitting,
  onResetAttempt,
}: CbtRunnerOverlayProps) {
  const router = useRouter();
  const isOpen = stage === 'runner';
  const totalQuestions = activeQuestions.length;
  const safeIndex =
    totalQuestions === 0 ? 0 : Math.min(Math.max(0, currentIndex), totalQuestions - 1);
  const currentQuestion = activeQuestions[safeIndex] ?? null;
  const runnerScrollRef = useRef<HTMLDivElement>(null);
  const questionScrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (runnerScrollRef.current) runnerScrollRef.current.scrollTop = 0;
    if (questionScrollRef.current) questionScrollRef.current.scrollTop = 0;
  }, [currentQuestion?.id]);

  const [submitModalOpen, setSubmitModalOpen] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(() =>
    remainingSeconds(startedAt, paper.test.durationSec, Date.now()),
  );
  const [timerAnnouncement, setTimerAnnouncement] = useState('');

  const submitLockRef = useRef(false);
  const autoSubmittedRef = useRef(false);
  const prevSecondsRef = useRef<number>(secondsLeft);
  const announcedMilestonesRef = useRef<Set<number>>(new Set());
  const toastTimerRef = useRef<number | null>(null);
  const currentQuestionIdRef = useRef<string | undefined>(currentQuestion?.id);
  const submittingRef = useRef(submitting);

  currentQuestionIdRef.current = currentQuestion?.id;
  submittingRef.current = submitting;

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 2800);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen]);

  useEffect(() => {
    autoSubmittedRef.current = false;
    announcedMilestonesRef.current.clear();
    setTimerAnnouncement('');
    const initial = remainingSeconds(startedAt, paper.test.durationSec, Date.now());
    setSecondsLeft(initial);
    prevSecondsRef.current = initial;
  }, [startedAt, paper.test.durationSec]);

  const handleConfirmSubmit = useCallback(async () => {
    if (submittingRef.current || submitLockRef.current) return;
    submitLockRef.current = true;
    onSetSubmitting(true);
    setSubmitError(null);

    try {
      const filteredResponses: AttemptResponses = {};
      for (const question of activeQuestions) {
        const entry = responses[question.id];
        if (entry) {
          filteredResponses[question.id] = {
            sel: entry.sel,
            t: Math.max(0, Math.round(entry.t)),
            m: Boolean(entry.m),
          };
        }
      }

      const rawElapsed =
        startedAt !== null ? Math.round((Date.now() - startedAt) / 1000) : 0;
      const timeTakenSec = Math.max(0, Math.min(paper.test.durationSec, rawElapsed));

      const payload = {
        testSlug: paper.test.slug,
        lang,
        partD,
        responses: filteredResponses,
        timeTakenSec,
        clientAttemptUid,
      };

      let submittedViaAuth = isAuthenticated;
      let response = await fetch(
        submittedViaAuth ? API_ROUTES.attemptsSubmit : API_ROUTES.attemptsGrade,
        {
          method: 'POST',
          headers: { 'content-type': 'application/json', accept: 'application/json' },
          body: JSON.stringify(payload),
        },
      );

      if (submittedViaAuth && response.status === 401) {
        submittedViaAuth = false;
        response = await fetch(API_ROUTES.attemptsGrade, {
          method: 'POST',
          headers: { 'content-type': 'application/json', accept: 'application/json' },
          body: JSON.stringify(payload),
        });
      }

      const body = (await response.json().catch(() => null)) as ApiSubmitEnvelope | null;
      if (!response.ok || !body?.ok) {
        throw new Error(body && !body.ok ? body.error.message : 'Unable to submit test. Please try again.');
      }

      saveResultToStorage(paper.test.slug, body.data);
      if (!submittedViaAuth) {
        saveUnsyncedAttempt({
          ...payload,
          submittedAt: new Date().toISOString(),
        });
      }

      onResetAttempt();
      router.push(resultPath(paper.test.slug));
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Network error while submitting your test.';
      setSubmitError(message);
      setSubmitModalOpen(true);
      onSetSubmitting(false);
      submitLockRef.current = false;
    }
  }, [
    activeQuestions,
    clientAttemptUid,
    isAuthenticated,
    lang,
    onResetAttempt,
    onSetSubmitting,
    paper.test.durationSec,
    paper.test.slug,
    partD,
    responses,
    router,
    startedAt,
  ]);

  const confirmSubmitRef = useRef(handleConfirmSubmit);
  confirmSubmitRef.current = handleConfirmSubmit;

  useEffect(() => {
    if (!isOpen || startedAt === null) return;

    function tick() {
      const next = remainingSeconds(startedAt, paper.test.durationSec, Date.now());
      const prev = prevSecondsRef.current;
      setSecondsLeft(next);

      for (const milestone of [600, 300, 60] as const) {
        if (
          !announcedMilestonesRef.current.has(milestone) &&
          next <= milestone &&
          next > 0 &&
          (prev > milestone || next === milestone)
        ) {
          announcedMilestonesRef.current.add(milestone);
          const text = TIMER_MILESTONES[milestone];
          if (text) setTimerAnnouncement(text);
        }
      }

      prevSecondsRef.current = next;

      if (!submittingRef.current && next > 0 && currentQuestionIdRef.current) {
        onAddQuestionSeconds(currentQuestionIdRef.current, 1);
      }

      if (next <= 0 && !autoSubmittedRef.current) {
        autoSubmittedRef.current = true;
        void confirmSubmitRef.current();
      }
    }

    const immediate = remainingSeconds(startedAt, paper.test.durationSec, Date.now());
    setSecondsLeft(immediate);
    prevSecondsRef.current = immediate;
    if (immediate <= 0 && !autoSubmittedRef.current) {
      autoSubmittedRef.current = true;
      void confirmSubmitRef.current();
      return;
    }

    const intervalId = window.setInterval(tick, 1000);
    return () => window.clearInterval(intervalId);
  }, [isOpen, startedAt, paper.test.durationSec, onAddQuestionSeconds]);

  const sectionTabs = useMemo(() => {
    return paper.sections
      .map((section) => {
        const firstIndex = activeQuestions.findIndex((q) => q.sectionCode === section.code);
        const count = activeQuestions.filter((q) => q.sectionCode === section.code).length;
        return { section, firstIndex, count };
      })
      .filter((tab) => tab.count > 0 && tab.firstIndex !== -1);
  }, [paper.sections, activeQuestions]);

  const currentSection = useMemo(
    () =>
      paper.sections.find((section) => section.code === currentQuestion?.sectionCode) ?? null,
    [paper.sections, currentQuestion?.sectionCode],
  );

  const counts = useMemo(
    () => paletteCounts(activeQuestions, responses, visited),
    [activeQuestions, responses, visited],
  );

  const currentResponse = currentQuestion ? responses[currentQuestion.id] : undefined;
  const qTimeSeconds = currentResponse?.t ?? 0;

  const marksRight = formatMarkNumber(paper.test.marksCorrect);
  const marksWrong = formatMarkNumber(paper.test.marksWrong);
  const isCriticalTime = isOpen && secondsLeft <= 120;
  const testTitle =
    lang === 'hi' && paper.test.titleHi ? paper.test.titleHi : paper.test.titleEn;
  const examName =
    lang === 'hi' && paper.test.examNameHi ? paper.test.examNameHi : paper.test.examNameEn;

  const sectionLabel = currentSection
    ? lang === 'hi' && currentSection.nameHi
      ? currentSection.nameHi
      : currentSection.nameEn
    : currentQuestion?.sectionCode ?? 'Section';

  const questionHtml = currentQuestion
    ? lang === 'hi' && currentQuestion.textHi
      ? currentQuestion.textHi
      : currentQuestion.textEn ?? currentQuestion.textHi ?? ''
    : '';

  const passageHtml = currentQuestion
    ? lang === 'hi' && currentQuestion.passageHi
      ? currentQuestion.passageHi
      : currentQuestion.passageEn
    : null;

  const optionsHtml = currentQuestion
    ? lang === 'hi' && currentQuestion.optionsHi && currentQuestion.optionsHi.length === 4
      ? currentQuestion.optionsHi
    : currentQuestion.optionsEn ?? currentQuestion.optionsHi ?? []
    : [];

  const isPyqTest =
    paper.test.kind === 'pyq_shift' ||
    paper.test.kind === 'pyq_subject' ||
    paper.test.kind === 'pyq_chapter';

  function handlePrev() {
    if (safeIndex <= 0) return;
    const prevIndex = safeIndex - 1;
    onGoToQuestion(prevIndex, activeQuestions[prevIndex]?.id);
  }

  function handleMarkAndNext() {
    if (!currentQuestion) return;
    const nextIndex = safeIndex < totalQuestions - 1 ? safeIndex + 1 : safeIndex;
    onMarkAndAdvance(currentQuestion.id, nextIndex, activeQuestions[nextIndex]?.id);
  }

  function handleSaveAndNext() {
    if (!currentQuestion) return;
    if (safeIndex < totalQuestions - 1) {
      const nextIndex = safeIndex + 1;
      onSaveAndAdvance(currentQuestion.id, nextIndex, activeQuestions[nextIndex]?.id);
    } else {
      onSaveAndAdvance(currentQuestion.id, safeIndex, currentQuestion.id);
      setSubmitError(null);
      setSubmitModalOpen(true);
    }
  }

  function handleOptionKeyDown(event: React.KeyboardEvent<HTMLButtonElement>, optIndex: number) {
    if (!currentQuestion || optionsHtml.length === 0) return;
    let nextOption: number | null = null;
    if (event.key === 'ArrowDown' || event.key === 'ArrowRight') {
      nextOption = (optIndex + 1) % optionsHtml.length;
    } else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') {
      nextOption = (optIndex - 1 + optionsHtml.length) % optionsHtml.length;
    }
    if (nextOption === null) return;
    event.preventDefault();
    onSelectOption(currentQuestion.id, nextOption as OptionIndex);
    const parent = event.currentTarget.parentElement;
    const buttons = parent?.querySelectorAll<HTMLButtonElement>('button[role="radio"]');
    buttons?.[nextOption]?.focus();
  }

  return (
    <>
      <div
        id="cbt-overlay"
        className={`fixed inset-0 z-50 ${isOpen ? 'flex' : 'hidden'} flex-col bg-slate-100`}
      >
        <span className="sr-only" role="status" aria-live="polite">
          {timerAnnouncement}
        </span>

        <div className="grid shrink-0 grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-1.5 site-on-navy px-3 py-2 shadow-md lg:grid-cols-[auto_minmax(0,1fr)_auto] lg:px-4">
          <div className="max-[359px]:col-span-2"><BrandLockup size="compact" /></div>
          <div className="min-w-0 break-words font-display text-xs font-bold leading-snug max-[359px]:col-span-2 sm:text-sm">
            {paper.test.kind === 'pyq_chapter' ? `${examName} — ${testTitle}` : testTitle}
          </div>

          <div id="cbt-header-controls" className="col-span-2 flex flex-wrap items-center gap-1.5 max-[359px]:grid max-[359px]:grid-cols-[minmax(0,1fr)_auto_auto_auto] max-[359px]:gap-1 sm:gap-2 lg:col-span-1">
            <button
              id="cbt-lang-btn"
              type="button"
              disabled={paper.test.language !== null}
              onClick={() => {
                if (paper.test.language) return;
                onToggleLang();
                showToast(
                  lang === 'en'
                    ? 'Switched CBT language to हिंदी'
                    : 'Switched CBT language to English',
                );
              }}
              className="min-h-[44px] min-w-0 rounded-lg border border-amber-400/40 bg-amber-500/15 px-2 text-xs font-bold text-amber-300 hover:bg-amber-500/25 disabled:cursor-not-allowed disabled:opacity-70 max-[359px]:px-1"
            >
              {paper.test.language === 'hi'
                ? t(lang, 'cbtHindiOnly')
                : paper.test.language === 'en'
                  ? t(lang, 'cbtEnglishOnly')
                  : lang === 'en'
                    ? 'EN / हिंदी'
                    : 'हिंदी / EN'}
            </button>
            <div
              className={
                isCriticalTime
                  ? 'rounded-lg bg-rose-500/20 px-3 py-1.5 text-xs font-extrabold text-rose-300 tabular'
                  : 'rounded-lg bg-amber-500/20 px-3 py-1.5 text-xs font-extrabold text-amber-300 tabular'
              }
            >
              <span className="whitespace-nowrap">⏱ <span id="cbt-countdown">{formatCountdown(secondsLeft)}</span></span>
            </div>
            <button
              id="cbt-open-submit"
              type="button"
              onClick={() => {
                setSubmitError(null);
                setSubmitModalOpen(true);
              }}
              className="min-h-[44px] whitespace-nowrap rounded-lg bg-emerald-600 px-3 text-xs font-bold text-white hover:bg-emerald-500 max-[359px]:px-2"
            >
              Submit Test
            </button>
            <button
              id="cbt-exit-btn"
              type="button"
              onClick={onExit}
              className="min-h-[44px] rounded-lg border border-white/20 px-2 text-xs font-bold hover:bg-white/10"
            >
              ✕ Exit
            </button>
          </div>
        </div>

        {/* ACTIVE RUNNER VIEW */}
        <div
          id="cbt-runner-view"
          ref={runnerScrollRef}
          className="flex min-h-0 flex-1 flex-col overflow-y-auto lg:flex-row lg:overflow-hidden"
        >
          {/* Left: Subject Tabs + Question Area */}
          <div className="flex min-w-0 shrink-0 flex-col bg-white lg:flex-1 lg:overflow-hidden lg:border-r lg:border-slate-200">
            {/* Subject Tabs */}
            <div className="flex items-center gap-1.5 overflow-x-auto border-b border-slate-200 bg-slate-50 px-4 py-2.5">
              {sectionTabs.map(({ section, firstIndex, count }) => {
                const active = currentQuestion?.sectionCode === section.code;
                const tabLabel =
                  lang === 'hi' && section.nameHi ? section.nameHi : section.nameEn;
                return (
                  <button
                    key={section.code}
                    type="button"
                    data-cbt-subj={section.nameEn}
                    onClick={() => onGoToQuestion(firstIndex, activeQuestions[firstIndex]?.id)}
                    className={
                      active
                        ? 'cbt-subj-tab rounded-lg bg-[var(--site-navy)] px-3 py-1.5 text-xs font-bold text-white whitespace-nowrap'
                        : 'cbt-subj-tab rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-600 whitespace-nowrap'
                    }
                  >
                    {`${tabLabel} (${count})`}
                  </button>
                );
              })}
            </div>

            {/* Question Metadata Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  id="cbt-q-num"
                  className="rounded-md bg-blue-50 px-2 py-0.5 font-bold text-blue-700 tabular"
                >
                  {totalQuestions > 0 ? `Q${safeIndex + 1} / ${totalQuestions}` : 'Q0 / 0'}
                </span>
                <span
                  id="cbt-q-chap"
                  className="rounded-md bg-amber-50 px-2 py-0.5 font-semibold text-amber-800"
                >
                  {`${lang === 'hi' ? 'अनुभाग' : 'Section'}: ${sectionLabel}`}
                </span>
                <span
                  id="cbt-q-diff"
                  className="rounded-md bg-emerald-50 px-2 py-0.5 font-bold text-emerald-700"
                >
                  {isPyqTest ? 'PYQ' : 'CBT Live'}
                </span>
              </div>
              <div className="flex items-center gap-3 text-[11px] font-semibold text-slate-500 tabular">
                <span>
                  Q-Timer:{' '}
                  <strong id="cbt-q-stopwatch" className="text-slate-900">
                    {formatQuestionStopwatch(qTimeSeconds)}
                  </strong>
                </span>
                <span className="text-emerald-600">{`+${marksRight}`}</span>
                <span className="text-rose-600">{`-${marksWrong}`}</span>
              </div>
            </div>

            {/* Question Body */}
            <div ref={questionScrollRef} className="flex-1 overflow-y-auto break-words px-4 py-4 thin-scroll sm:px-5">
              <span
                id="cbt-q-subtopic"
                className={paper.test.kind === 'pyq_chapter'
                  ? 'mb-2 inline-block rounded-md bg-blue-50 px-2 py-1 text-xs font-semibold text-blue-800'
                  : 'hidden'}
              >
                {paper.test.kind === 'pyq_chapter' ? `${lang === 'hi' ? 'विषय' : 'Topic'}: ${testTitle}` : null}
              </span>

              {passageHtml ? (
                <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs sm:text-sm leading-relaxed text-slate-700">
                  <RichText html={passageHtml} />
                </div>
              ) : null}

              <div
                id="cbt-q-text"
                className="text-base font-semibold leading-relaxed text-slate-900"
              >
                <RichText html={questionHtml} questionProse />
              </div>

              {currentQuestion?.imageUrl ? (
                <div className="mt-4">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={currentQuestion.imageUrl}
                    alt={`Question ${safeIndex + 1} visual diagram`}
                    className="max-h-64 max-w-full rounded-xl border border-slate-200 bg-white object-contain"
                  />
                </div>
              ) : null}

              <div
                id="cbt-options"
                role="radiogroup"
                aria-label={`Options for Question ${safeIndex + 1}`}
                className="mt-5 space-y-2.5 max-w-2xl"
              >
                {optionsHtml.map((optHtml, idx) => {
                  const optionIndex = idx as OptionIndex;
                  const selected = currentResponse?.sel === optionIndex;
                  return (
                    <button
                      key={optionIndex}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() =>
                        currentQuestion && onSelectOption(currentQuestion.id, optionIndex)
                      }
                      onKeyDown={(event) => handleOptionKeyDown(event, idx)}
                      className={`flex min-h-[44px] w-full items-center gap-3 rounded-xl border px-4 py-3 text-left text-xs sm:text-sm font-medium transition ${
                        selected
                          ? 'border-[var(--site-navy)] bg-blue-50/80 text-[var(--site-navy)] font-semibold'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <span
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-bold ${
                          selected
                            ? 'border-[var(--site-navy)] bg-[var(--site-navy)] text-white'
                            : 'border-slate-300 text-slate-500'
                        }`}
                      >
                        {OPTION_LETTERS[optionIndex]}
                      </span>
                      <RichText html={optHtml} questionProse className="min-w-0 flex-1" />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Bottom Action Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">
              <div className="flex flex-wrap gap-2">
                <button
                  id="cbt-mark-next"
                  type="button"
                  onClick={handleMarkAndNext}
                  className="min-h-[44px] rounded-xl border border-violet-300 bg-violet-50 px-3.5 py-2 text-xs font-bold text-violet-800 hover:bg-violet-100"
                >
                  Mark for Review &amp; Next
                </button>
                <button
                  id="cbt-clear"
                  type="button"
                  onClick={() => currentQuestion && onClearResponse(currentQuestion.id)}
                  className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  Clear Response
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  id="cbt-prev"
                  type="button"
                  disabled={safeIndex <= 0}
                  onClick={handlePrev}
                  className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                >
                  ← Previous
                </button>
                <button
                  id="cbt-save-next"
                  type="button"
                  onClick={handleSaveAndNext}
                  className="min-h-[44px] site-button px-5 py-2 text-xs font-bold transition"
                >
                  {safeIndex < totalQuestions - 1 ? 'Save & Next →' : 'Save & Submit'}
                </button>
              </div>
            </div>
          </div>

          {/* Right: Candidate & 5-State Question Palette */}
          <aside className="w-full shrink-0 lg:w-80 flex flex-col justify-between bg-slate-50 p-4 lg:overflow-y-auto border-t lg:border-t-0 border-slate-200 thin-scroll">
            <div>
              {/* Candidate Strip */}
              <div className="flex items-center gap-3 site-card p-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--site-navy)] font-display text-sm font-extrabold text-amber-400">
                  {initialsFromName(candidateName)}
                </div>
                <div className="min-w-0">
                  <div className="truncate text-xs font-bold text-slate-900">
                    {candidateName ?? 'Guest Aspirant (Zero-OTP)'}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {candidateName
                      ? 'Cloud Sync Active • Bilingual'
                      : 'Auto-Save Active • Bilingual'}
                  </div>
                </div>
              </div>

              {/* 5-State Legend */}
              <div className="mt-3 grid grid-cols-2 gap-1.5 text-[11px] font-semibold text-slate-700 tabular">
                <div className="flex items-center gap-1.5 rounded-lg bg-white p-1.5 border border-slate-200">
                  <span
                    id="leg-ans"
                    className="flex h-5 w-5 items-center justify-center rounded bg-emerald-500 text-white font-bold"
                  >
                    {counts.answered}
                  </span>
                  Answered
                </div>
                <div className="flex items-center gap-1.5 rounded-lg bg-white p-1.5 border border-slate-200">
                  <span
                    id="leg-notans"
                    className="flex h-5 w-5 items-center justify-center rounded bg-rose-500 text-white font-bold"
                  >
                    {counts.notAnswered}
                  </span>
                  Not Answered
                </div>
                <div className="flex items-center gap-1.5 rounded-lg bg-white p-1.5 border border-slate-200">
                  <span
                    id="leg-notvis"
                    className="flex h-5 w-5 items-center justify-center rounded border border-slate-300 bg-slate-100 text-slate-700 font-bold"
                  >
                    {counts.notVisited}
                  </span>
                  Not Visited
                </div>
                <div className="flex items-center gap-1.5 rounded-lg bg-white p-1.5 border border-slate-200">
                  <span
                    id="leg-mark"
                    className="flex h-5 w-5 items-center justify-center rounded bg-violet-600 text-white font-bold"
                  >
                    {counts.marked}
                  </span>
                  Marked
                </div>
                <div className="col-span-2 flex items-center gap-1.5 rounded-lg bg-white p-1.5 border border-slate-200">
                  <span
                    id="leg-ansmark"
                    className="flex h-5 w-5 items-center justify-center rounded bg-violet-600 text-white font-bold ring-2 ring-emerald-400"
                  >
                    {counts.answeredMarked}
                  </span>
                  Answered &amp; Marked for Review
                </div>
              </div>

              {/* Palette */}
              <div className="mt-4 text-xs font-bold text-slate-800">
                {`Question Palette (1–${totalQuestions})`}
              </div>
              <div id="cbt-palette" className="mt-2 grid grid-cols-5 gap-2 tabular">
                {activeQuestions.map((question, idx) => {
                  const status = paletteState(
                    responses[question.id],
                    visited[question.id] === true,
                  );
                  return (
                    <button
                      key={question.id}
                      type="button"
                      onClick={() => onGoToQuestion(idx, question.id)}
                      aria-label={`Question ${idx + 1}, ${status.replace('_', ' ')}`}
                      aria-current={idx === safeIndex ? 'step' : undefined}
                      className={paletteButtonClass(status, idx === safeIndex)}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              id="cbt-submit-side"
              type="button"
              onClick={() => {
                setSubmitError(null);
                setSubmitModalOpen(true);
              }}
              className="mt-5 w-full rounded-xl bg-emerald-600 py-2.5 text-xs font-bold text-white hover:bg-emerald-500 transition"
            >
              Submit &amp; View Chapter Analysis
            </button>
          </aside>
        </div>
      </div>

      <CbtSubmitModal
        open={submitModalOpen}
        examName={examName}
        answeredCount={counts.totalAnswered}
        totalQuestions={counts.total}
        submitting={submitting}
        submitError={submitError}
        onCancel={() => {
          if (!submitting) {
            setSubmitModalOpen(false);
            setSubmitError(null);
          }
        }}
        onConfirm={() => void handleConfirmSubmit()}
      />

      <div
        id="toast"
        role="status"
        aria-live="polite"
        className={`pointer-events-none fixed bottom-20 md:bottom-5 right-5 z-[70] rounded-2xl border border-slate-700 bg-slate-900/95 px-4 py-3 text-xs font-semibold text-white shadow-2xl transition-all duration-300 ${
          toastMessage ? 'translate-y-0 opacity-100' : 'translate-y-4 opacity-0'
        }`}
      >
        {toastMessage ?? ''}
      </div>
    </>
  );
}
