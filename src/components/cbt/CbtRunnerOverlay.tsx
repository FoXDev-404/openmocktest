'use client';

import { useRouter } from 'next/navigation';
import { memo, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { useStore, type StoreApi } from 'zustand';
import { RichText } from '@/components/RichText';
import { QuestionSource } from '@/components/QuestionSource';
import { BrandLockup } from '@/components/BrandLockup';
import { CbtSubmitModal } from '@/components/cbt/CbtSubmitModal';
import { questionReportHref } from '@/lib/question-report';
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
import { cbtCopy, t } from '@/lib/i18n';
import { formatTopicTitleEn } from '@/lib/question-prose';
import {
  clearAttemptStorage,
  saveResultToStorage,
  saveUnsyncedAttempt,
  type CbtStage,
  type CbtStoreState,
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
  store: StoreApi<CbtStoreState>;
  hydrated?: boolean;
  paper: PaperPayload;
  activeQuestions: readonly PublicQuestion[];
  stage: CbtStage;
  lang: Lang;
  partD: PartDChoice | null;
  startedAt: number | null;
  clientAttemptUid: string;
  candidateName: string | null;
  isAuthenticated: boolean;
  onToggleLang: () => void;
};

type ApiSubmitEnvelope =
  | { ok: true; data: GradeResponse | SubmitAttemptResponse }
  | { ok: false; error: { code: string; message: string } };

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;
const EMPTY_RESPONSES: AttemptResponses = {};
const EMPTY_VISITED: Record<string, boolean> = {};

type CbtCountdownTimerProps = {
  isOpen: boolean;
  startedAt: number | null;
  durationSec: number;
  lang: Lang;
  remainingCopy: string;
  currentQuestionId: string | undefined;
  submitting: boolean;
  onAddQuestionSeconds: (questionId: string, deltaSec: number) => void;
  onTimeout: () => void;
};

const CbtCountdownTimer = memo(function CbtCountdownTimer({
  isOpen,
  startedAt,
  durationSec,
  lang,
  remainingCopy,
  currentQuestionId,
  submitting,
  onAddQuestionSeconds,
  onTimeout,
}: CbtCountdownTimerProps) {
  const [secondsLeft, setSecondsLeft] = useState(() =>
    remainingSeconds(startedAt, durationSec, Date.now()),
  );
  const [timerAnnouncement, setTimerAnnouncement] = useState('');

  const prevSecondsRef = useRef<number>(secondsLeft);
  const announcedMilestonesRef = useRef<Set<number>>(new Set());
  const autoSubmittedRef = useRef(false);
  const currentQuestionIdRef = useRef<string | undefined>(currentQuestionId);
  const submittingRef = useRef(submitting);
  const onTimeoutRef = useRef(onTimeout);

  currentQuestionIdRef.current = currentQuestionId;
  submittingRef.current = submitting;
  onTimeoutRef.current = onTimeout;

  useEffect(() => {
    autoSubmittedRef.current = false;
    announcedMilestonesRef.current.clear();
    setTimerAnnouncement('');
    const initial = remainingSeconds(startedAt, durationSec, Date.now());
    setSecondsLeft(initial);
    prevSecondsRef.current = initial;
  }, [startedAt, durationSec]);

  useEffect(() => {
    if (!isOpen || startedAt === null) return;

    function tick() {
      const next = remainingSeconds(startedAt, durationSec, Date.now());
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
          const minutes = milestone / 60;
          setTimerAnnouncement(
            minutes === 1 && lang === 'en' ? '1 minute remaining' : `${minutes} ${remainingCopy}`,
          );
        }
      }

      prevSecondsRef.current = next;

      if (
        !submittingRef.current &&
        document.visibilityState === 'visible' &&
        next > 0 &&
        next < prev &&
        currentQuestionIdRef.current
      ) {
        onAddQuestionSeconds(currentQuestionIdRef.current, prev - next);
      }

      if (next <= 0 && !autoSubmittedRef.current) {
        autoSubmittedRef.current = true;
        onTimeoutRef.current();
      }
    }

    const immediate = remainingSeconds(startedAt, durationSec, Date.now());
    setSecondsLeft(immediate);
    prevSecondsRef.current = immediate;
    if (immediate <= 0 && !autoSubmittedRef.current) {
      autoSubmittedRef.current = true;
      onTimeoutRef.current();
      return;
    }

    const intervalId = window.setInterval(tick, 1000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [isOpen, startedAt, durationSec, onAddQuestionSeconds, remainingCopy, lang]);

  const isCriticalTime = isOpen && secondsLeft <= 120;

  return (
    <div
      className={
        isCriticalTime
          ? 'rounded-lg bg-rose-500/20 px-3 py-1.5 text-xs font-extrabold text-rose-300 tabular'
          : 'rounded-lg bg-amber-500/20 px-3 py-1.5 text-xs font-extrabold text-amber-300 tabular'
      }
    >
      <span className="sr-only" role="status" aria-live="polite">
        {timerAnnouncement}
      </span>
      <span className="whitespace-nowrap">
        ⏱ <span id="cbt-countdown">{formatCountdown(secondsLeft)}</span>
      </span>
    </div>
  );
});

type CbtQuestionStopwatchProps = {
  questionId: string | undefined;
  hydrated: boolean;
  label: string;
  getQuestionSeconds: (questionId: string) => number;
  subscribeQuestionSeconds: (listener: () => void) => () => void;
};

const CbtQuestionStopwatch = memo(function CbtQuestionStopwatch({
  questionId,
  hydrated,
  label,
  getQuestionSeconds,
  subscribeQuestionSeconds,
}: CbtQuestionStopwatchProps) {
  const seconds = useSyncExternalStore(
    subscribeQuestionSeconds,
    () => (hydrated && questionId ? getQuestionSeconds(questionId) : 0),
    () => 0,
  );

  return (
    <span>
      {label}:{' '}
      <strong id="cbt-q-stopwatch" className="text-slate-900">
        {formatQuestionStopwatch(seconds)}
      </strong>
    </span>
  );
});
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
  return `min-h-[44px] rounded-lg text-xs font-bold ${cls}${
    isCurrent ? ' outline outline-2 outline-offset-1 outline-amber-500' : ''
  }`;
}

export function CbtRunnerOverlay({
  store,
  hydrated = true,
  paper,
  activeQuestions,
  stage,
  lang,
  partD,
  startedAt,
  clientAttemptUid,
  candidateName,
  isAuthenticated,
  onToggleLang,
}: CbtRunnerOverlayProps) {
  const rawCurrentIndex = useStore(store, (state) => state.currentIndex);
  const rawVisited = useStore(store, (state) => state.visited);
  const submitting = useStore(store, (state) => state.submitting);
  const saveStatus = useStore(store, (state) => state.saveStatus);
  const actionRevision = useStore(store, (state) => state.actionRevision);
  const storeClientAttemptUid = useStore(store, (state) => state.clientAttemptUid);

  const onGoToQuestion = useStore(store, (state) => state.goToQuestion);
  const onSelectOption = useStore(store, (state) => state.selectOption);
  const onClearResponse = useStore(store, (state) => state.clearResponse);
  const onMarkAndAdvance = useStore(store, (state) => state.markAndAdvance);
  const onSaveAndAdvance = useStore(store, (state) => state.saveAndAdvance);
  const onAddQuestionSeconds = useStore(store, (state) => state.addQuestionSeconds);
  const getQuestionSeconds = useStore(store, (state) => state.getQuestionSeconds);
  const subscribeQuestionSeconds = useStore(store, (state) => state.subscribeQuestionSeconds);
  const flushPendingQuestionSeconds = useStore(store, (state) => state.flushPendingQuestionSeconds);
  const onExit = useStore(store, (state) => state.exitOverlay);
  const onSetSubmitting = useStore(store, (state) => state.setSubmitting);
  const onResetAttempt = useStore(store, (state) => state.resetAttempt);

  const responses = useMemo(() => {
    if (!hydrated) return EMPTY_RESPONSES;
    void actionRevision;
    void storeClientAttemptUid;
    return store.getState().responses;
  }, [hydrated, store, actionRevision, storeClientAttemptUid]);
  const visited = hydrated ? rawVisited : EMPTY_VISITED;
  const currentIndex = hydrated && activeQuestions[rawCurrentIndex] ? rawCurrentIndex : 0;

  const router = useRouter();
  const isOpen = stage === 'runner';
  const copy = cbtCopy[lang];
  const totalQuestions = activeQuestions.length;
  const safeIndex =
    totalQuestions === 0 ? 0 : Math.min(Math.max(0, currentIndex), totalQuestions - 1);
  const currentQuestion = activeQuestions[safeIndex] ?? null;
  const runnerScrollRef = useRef<HTMLDivElement>(null);
  const questionScrollRef = useRef<HTMLDivElement>(null);
  const questionHeadingRef = useRef<HTMLDivElement>(null);
  const paletteToggleRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (runnerScrollRef.current) runnerScrollRef.current.scrollTop = 0;
    if (questionScrollRef.current) questionScrollRef.current.scrollTop = 0;
    questionHeadingRef.current?.focus({ preventScroll: true });
  }, [currentQuestion?.id, isOpen]);

  const [confirmation, setConfirmation] = useState<'submit' | 'exit' | null>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const submitLockRef = useRef(false);
  const hasSubmittedRef = useRef(false);
  const [timedOutSubmitting, setTimedOutSubmitting] = useState(false);
  const toastTimerRef = useRef<number | null>(null);
  const submittingRef = useRef(submitting);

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
    if (!isOpen || !paletteOpen || confirmation !== null) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault();
        setPaletteOpen(false);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, paletteOpen, confirmation]);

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
    hasSubmittedRef.current = false;
    setTimedOutSubmitting(false);
  }, [startedAt, paper.test.durationSec]);

  useEffect(() => {
    return () => {
      if (hasSubmittedRef.current) {
        onResetAttempt();
      }
    };
  }, [onResetAttempt]);

  const handleConfirmSubmit = useCallback(async () => {
    if (submittingRef.current || submitLockRef.current) return;
    submitLockRef.current = true;
    onSetSubmitting(true);
    setSubmitError(null);

    try {
      const latestResponses = flushPendingQuestionSeconds();
      const filteredResponses: AttemptResponses = {};
      for (const question of activeQuestions) {
        const entry = latestResponses[question.id];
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

      hasSubmittedRef.current = true;
      clearAttemptStorage(paper.test.slug);
      router.push(resultPath(paper.test.slug));
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Network error while submitting your test.';
      setTimedOutSubmitting(false);
      setSubmitError(message);
      setConfirmation('submit');
      onSetSubmitting(false);
      submitLockRef.current = false;
    }
  }, [
    activeQuestions,
    clientAttemptUid,
    flushPendingQuestionSeconds,
    isAuthenticated,
    lang,
    onSetSubmitting,
    paper.test.durationSec,
    paper.test.slug,
    partD,
    router,
    startedAt,
  ]);

  const confirmSubmitRef = useRef(handleConfirmSubmit);
  confirmSubmitRef.current = handleConfirmSubmit;

  const handleTimeout = useCallback(() => {
    setTimedOutSubmitting(true);
    void confirmSubmitRef.current();
  }, []);

  const sectionTabs = useMemo(() => {
    return paper.sections
      .map((section) => {
        const firstIndex = activeQuestions.findIndex((q) => q.sectionCode === section.code);
        const count = activeQuestions.filter((q) => q.sectionCode === section.code).length;
        const name = lang === 'hi' && section.nameHi ? section.nameHi : section.nameEn;
        return { section, firstIndex, count, label: `${name} (${count})` };
      })
      .filter((tab) => tab.count > 0 && tab.firstIndex !== -1);
  }, [paper.sections, activeQuestions, lang]);

  const counts = useMemo(
    () => paletteCounts(activeQuestions, responses, visited),
    [activeQuestions, responses, visited],
  );

  const currentResponse = currentQuestion ? responses[currentQuestion.id] : undefined;

  const marksRight = formatMarkNumber(paper.test.marksCorrect);
  const marksWrong = formatMarkNumber(paper.test.marksWrong);
  const testTitle =
    lang === 'hi' && paper.test.titleHi ? paper.test.titleHi : paper.test.titleEn;
  const examName =
    lang === 'hi' && paper.test.examNameHi ? paper.test.examNameHi : paper.test.examNameEn;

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
  const rawChapterLabel =
    paper.test.kind === 'full' ? null : currentQuestion?.topic?.[lang === 'hi' ? 'nameHi' : 'nameEn'];
  const chapterLabel =
    rawChapterLabel && lang === 'en' ? formatTopicTitleEn(rawChapterLabel) : rawChapterLabel;
  const reportHref = questionReportHref(paper.test, currentQuestion, safeIndex + 1, lang);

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

  function openConfirmation(mode: 'submit' | 'exit', trigger: HTMLButtonElement) {
    trigger.focus({ preventScroll: true });
    setSubmitError(null);
    setConfirmation(mode);
  }

  function handleSaveAndNext(event: React.MouseEvent<HTMLButtonElement>) {
    if (!currentQuestion) return;
    if (safeIndex < totalQuestions - 1) {
      const nextIndex = safeIndex + 1;
      onSaveAndAdvance(currentQuestion.id, nextIndex, activeQuestions[nextIndex]?.id);
    } else {
      onSaveAndAdvance(currentQuestion.id, safeIndex, currentQuestion.id);
      openConfirmation('submit', event.currentTarget);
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
        lang={lang}
        role="dialog"
        aria-modal="true"
        aria-labelledby="cbt-live-title"
        className={`cbt-screen fixed inset-0 z-50 ${isOpen ? 'flex' : 'hidden'} flex-col bg-slate-100`}
      >
        <div className="cbt-toolbar grid shrink-0 grid-cols-[auto_minmax(0,1fr)] items-center gap-x-2 gap-y-1.5 site-on-navy px-3 py-1.5 shadow-md lg:grid-cols-[auto_minmax(0,1fr)_auto] lg:gap-x-3 lg:px-4 lg:py-2">
          <div className="max-[359px]:col-span-2"><BrandLockup size="compact" /></div>
          <div
            id="cbt-live-title"
            title={paper.test.kind === 'pyq_shift' ? testTitle : `${examName} — ${testTitle}`}
            className="min-w-0 truncate font-display text-xs font-bold leading-snug max-[359px]:col-span-2 sm:text-sm lg:whitespace-normal lg:break-words"
          >
            {paper.test.kind === 'pyq_shift' ? testTitle : `${examName} — ${testTitle}`}
          </div>

          <div id="cbt-header-controls" className="col-span-2 flex flex-wrap items-center justify-between gap-1.5 max-[359px]:grid max-[359px]:grid-cols-[minmax(0,1fr)_auto_auto_auto] max-[359px]:gap-1 sm:gap-2 lg:col-span-1 lg:justify-end">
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
            <CbtCountdownTimer
              isOpen={isOpen}
              startedAt={startedAt}
              durationSec={paper.test.durationSec}
              lang={lang}
              remainingCopy={copy.remaining}
              currentQuestionId={currentQuestion?.id}
              submitting={submitting}
              onAddQuestionSeconds={onAddQuestionSeconds}
              onTimeout={handleTimeout}
            />
            <button
              id="cbt-open-submit"
              type="button"
              onClick={(event) => openConfirmation('submit', event.currentTarget)}
              className="min-h-[44px] whitespace-nowrap rounded-lg bg-emerald-600 px-3 text-xs font-bold text-white hover:bg-emerald-500 max-[359px]:px-2"
            >
              {copy.submit}
            </button>
            <button
              id="cbt-exit-btn"
              type="button"
              onClick={(event) => openConfirmation('exit', event.currentTarget)}
              className="min-h-[44px] rounded-lg border border-white/20 px-2 text-xs font-bold hover:bg-white/10"
            >
              <span aria-hidden="true">✕ </span>{copy.exit}
            </button>
          </div>
        </div>

        {/* ACTIVE RUNNER VIEW */}
        <div
          id="cbt-runner-view"
          ref={runnerScrollRef}
          className="relative flex min-h-0 flex-1 flex-col overflow-hidden overscroll-contain lg:flex-row"
        >
          {/* Left: Subject Tabs + Question Area */}
          <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-white lg:border-r lg:border-slate-200">
            {/* Subject Tabs */}
            <div className="shrink-0 border-b border-slate-200 bg-slate-50 px-3 py-1.5 sm:hidden">
              <select
                aria-label={copy.section}
                className="min-h-[44px] w-full rounded-lg border border-slate-200 bg-white px-3 text-sm font-semibold text-[var(--site-navy)]"
                value={currentQuestion?.sectionCode ?? ''}
                onChange={(event) => {
                  const tab = sectionTabs.find(({ section }) => section.code === event.target.value);
                  if (tab) onGoToQuestion(tab.firstIndex, activeQuestions[tab.firstIndex]?.id);
                }}
              >
                {sectionTabs.map(({ section, label }) => (
                  <option key={section.code} value={section.code}>{label}</option>
                ))}
              </select>
            </div>
            <div className="hidden shrink-0 flex-wrap items-center gap-1.5 border-b border-slate-200 bg-slate-50 px-4 py-2 sm:flex">
              {sectionTabs.map(({ section, firstIndex, label }) => {
                const active = currentQuestion?.sectionCode === section.code;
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
                    {label}
                  </button>
                );
              })}
            </div>

            {/* Question Metadata Bar */}
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-2 gap-y-1.5 border-b border-slate-100 px-3 py-1.5 text-xs sm:px-5 sm:py-2.5">
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                <span
                  id="cbt-q-num"
                  className="rounded-md bg-blue-50 px-2 py-0.5 font-bold text-blue-700 tabular"
                >
                  {totalQuestions > 0 ? `Q${safeIndex + 1} / ${totalQuestions}` : 'Q0 / 0'}
                </span>
                <span
                  id="cbt-q-chap"
                  hidden={!chapterLabel}
                  className="rounded-md bg-amber-50 px-2 py-0.5 font-semibold text-amber-800"
                >
                  {chapterLabel ? `${copy.chapter}: ${chapterLabel}` : null}
                </span>
                <span
                  id="cbt-q-diff"
                  className="rounded-md bg-emerald-50 px-2 py-0.5 font-bold text-emerald-700"
                >
                  {isPyqTest ? copy.pyq : copy.live}
                </span>
              </div>
              <div className="flex items-center gap-3 text-[11px] font-semibold text-slate-600 tabular">
                <CbtQuestionStopwatch
                  questionId={currentQuestion?.id}
                  hydrated={hydrated}
                  label={copy.questionTimer}
                  getQuestionSeconds={getQuestionSeconds}
                  subscribeQuestionSeconds={subscribeQuestionSeconds}
                />
                <span className="text-emerald-600">{`+${marksRight}`}</span>
                <span className="text-rose-600">{`-${marksWrong}`}</span>
                <a
                  id="cbt-report-btn"
                  href={reportHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-slate-600 underline-offset-2 hover:text-blue-700 hover:underline whitespace-nowrap"
                >
                  {lang === 'hi' ? 'त्रुटि रिपोर्ट' : 'Report Q'}
                </a>
              </div>
              <button
                type="button"
                className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-2.5 font-bold text-blue-800 lg:hidden"
                aria-controls="cbt-mobile-palette-content"
                aria-expanded={paletteOpen}
                onClick={() => {
                  setPaletteOpen(true);
                  requestAnimationFrame(() => {
                    paletteToggleRef.current?.focus({ preventScroll: true });
                  });
                }}
              >
                {copy.palette}
              </button>
            </div>

            {/* Question Body */}
            <div ref={questionScrollRef} className="min-h-0 flex-1 overflow-y-auto break-words px-3.5 py-3 thin-scroll sm:px-5 sm:py-4">
              <div
                id="cbt-q-subtopic"
                hidden={!passageHtml}
                className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs leading-relaxed text-slate-700 sm:text-sm"
              >
                {passageHtml && <RichText html={passageHtml} />}
              </div>

              <div
                id="cbt-q-text"
                ref={questionHeadingRef}
                tabIndex={-1}
                className="text-[15px] font-semibold leading-snug text-slate-900 outline-none rounded-sm sm:text-base sm:leading-relaxed"
              >
                <QuestionSource lang={lang} provenance={currentQuestion?.provenance} />
                <RichText html={questionHtml} questionProse />
              </div>

              {currentQuestion?.imageUrl ? (
                <div className="mt-4">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={currentQuestion.imageUrl}
                    alt={lang === 'hi' ? `प्रश्न ${safeIndex + 1} का चित्र` : `Question ${safeIndex + 1} visual diagram`}
                    className="max-h-64 max-w-full rounded-xl border border-slate-200 bg-white object-contain"
                  />
                </div>
              ) : null}

              <div
                id="cbt-options"
                role="radiogroup"
                aria-label={`${copy.options} · ${copy.question} ${safeIndex + 1}`}
                className="mt-3.5 space-y-2 max-w-2xl sm:mt-5 sm:space-y-2.5"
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
                      tabIndex={optionIndex === (currentResponse?.sel ?? 0) ? 0 : -1}
                      onClick={() =>
                        currentQuestion && onSelectOption(currentQuestion.id, optionIndex)
                      }
                      onKeyDown={(event) => handleOptionKeyDown(event, idx)}
                      className={`flex min-h-[44px] w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left text-xs sm:px-4 sm:py-3 sm:text-sm font-medium transition ${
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
            <div className="flex shrink-0 flex-col gap-2 border-t border-slate-200 bg-slate-50 px-3 py-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:px-5 sm:py-3">
              <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
                <button
                  id="cbt-mark-next"
                  type="button"
                  onClick={handleMarkAndNext}
                  className="min-h-[44px] min-w-0 rounded-xl border border-violet-300 bg-violet-50 px-2.5 py-1.5 text-xs font-bold leading-tight text-violet-800 hover:bg-violet-100 sm:px-3.5 sm:py-2"
                >
                  {copy.reviewNext}
                </button>
                <button
                  id="cbt-clear"
                  type="button"
                  onClick={() => currentQuestion && onClearResponse(currentQuestion.id)}
                  className="min-h-[44px] min-w-0 rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold leading-tight text-slate-700 hover:bg-slate-100 sm:px-3.5 sm:py-2"
                >
                  {copy.clear}
                </button>
              </div>
              <div className="flex items-center gap-2 sm:flex-wrap">
                <button
                  id="cbt-prev"
                  type="button"
                  disabled={safeIndex <= 0}
                  onClick={handlePrev}
                  className="min-h-[44px] shrink-0 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                >
                  ← {copy.previous}
                </button>
                <button
                  id="cbt-save-next"
                  type="button"
                  onClick={handleSaveAndNext}
                  className="min-h-[44px] flex-1 site-button px-4 py-2 text-xs font-bold transition sm:flex-none sm:px-5"
                >
                  {safeIndex < totalQuestions - 1 ? `${copy.saveNext} →` : copy.saveSubmit}
                </button>
              </div>
            </div>
          </div>

          {/* Right: Candidate & 5-State Question Palette */}
          <aside
            className={`${
              paletteOpen ? 'absolute inset-0 z-30 flex' : 'hidden'
            } w-full flex-col justify-between overflow-y-auto bg-slate-50 p-4 thin-scroll lg:static lg:inset-auto lg:z-auto lg:flex lg:w-80 lg:shrink-0`}
          >
            <button
              id="cbt-palette-toggle"
              ref={paletteToggleRef}
              type="button"
              className="site-button-secondary mb-2 flex w-full items-center justify-between px-3 text-sm font-bold lg:hidden"
              aria-controls="cbt-mobile-palette-content"
              aria-expanded={paletteOpen}
              onClick={() => setPaletteOpen((open) => !open)}
            >
              <span>{copy.palette} · {counts.totalAnswered}/{totalQuestions}</span>
              <span aria-hidden="true">✕</span>
            </button>
            <div id="cbt-mobile-palette-content" className={paletteOpen ? 'flex flex-1 flex-col justify-between' : 'hidden lg:flex lg:flex-col lg:justify-between lg:flex-1'}>
            <div>
              {/* Candidate Strip */}
              <div className="flex items-center gap-3 site-card p-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--site-navy)] font-display text-sm font-extrabold text-amber-400">
                  {initialsFromName(candidateName)}
                </div>
                <div className="min-w-0">
                  <div className="truncate text-xs font-bold text-slate-900">
                    {candidateName ?? copy.guest}
                  </div>
                  {saveStatus === 'error' ? (
                    <div role="alert" className="text-[11px] font-bold text-rose-700">
                      {lang === 'hi'
                        ? 'सेव विफल — ब्राउज़र स्टोरेज जांचें'
                        : 'Save failed — check browser storage'}
                    </div>
                  ) : (
                    <div className="text-[11px] text-slate-500">
                      {candidateName ? `${copy.account} • ${copy.autoSave}` : copy.autoSave}
                    </div>
                  )}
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
                  {copy.answered}
                </div>
                <div className="flex items-center gap-1.5 rounded-lg bg-white p-1.5 border border-slate-200">
                  <span
                    id="leg-notans"
                    className="flex h-5 w-5 items-center justify-center rounded bg-rose-500 text-white font-bold"
                  >
                    {counts.notAnswered}
                  </span>
                  {copy.not_answered}
                </div>
                <div className="flex items-center gap-1.5 rounded-lg bg-white p-1.5 border border-slate-200">
                  <span
                    id="leg-notvis"
                    className="flex h-5 w-5 items-center justify-center rounded border border-slate-300 bg-slate-100 text-slate-700 font-bold"
                  >
                    {counts.notVisited}
                  </span>
                  {copy.not_visited}
                </div>
                <div className="flex items-center gap-1.5 rounded-lg bg-white p-1.5 border border-slate-200">
                  <span
                    id="leg-mark"
                    className="flex h-5 w-5 items-center justify-center rounded bg-violet-600 text-white font-bold"
                  >
                    {counts.marked}
                  </span>
                  {copy.marked}
                </div>
                <div className="col-span-2 flex items-center gap-1.5 rounded-lg bg-white p-1.5 border border-slate-200">
                  <span
                    id="leg-ansmark"
                    className="flex h-5 w-5 items-center justify-center rounded bg-violet-600 text-white font-bold ring-2 ring-emerald-400"
                  >
                    {counts.answeredMarked}
                  </span>
                  {copy.answered_marked}
                </div>
              </div>

              {/* Palette */}
              <div className="mt-4 text-xs font-bold text-slate-800">
                {`${copy.palette} (1–${totalQuestions})`}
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
                      onClick={() => {
                        onGoToQuestion(idx, question.id);
                        setPaletteOpen(false);
                      }}
                      aria-label={`${copy.question} ${idx + 1}, ${copy[status].toLowerCase()}`}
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
              onClick={(event) => openConfirmation('submit', event.currentTarget)}
              className="mt-5 w-full rounded-xl bg-emerald-600 py-2.5 text-xs font-bold text-white hover:bg-emerald-500 transition"
            >
              {copy.submitAnalysis}
            </button>
            </div>
          </aside>
        </div>
      </div>

        {submitting && confirmation === null ? (
          <div
            role="status"
            aria-live="assertive"
            className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
          >
            <div className="site-card max-w-sm w-full p-6 text-center shadow-2xl">
              <div className="mx-auto h-9 w-9 animate-spin rounded-full border-4 border-[var(--site-brand)] border-t-transparent motion-reduce:animate-none" />
              <p className="mt-3 font-display text-sm font-bold text-[var(--site-navy)]">
                {timedOutSubmitting
                  ? lang === 'hi'
                    ? 'समय समाप्त — आपके उत्तर जमा किए जा रहे हैं…'
                    : "Time's up! Auto-submitting your test…"
                  : lang === 'hi'
                    ? 'परीक्षा जमा की जा रही है…'
                    : 'Submitting & grading your paper…'}
              </p>
            </div>
          </div>
        ) : null}

      <CbtSubmitModal
        open={isOpen && confirmation !== null}
        mode={confirmation ?? 'submit'}
        lang={lang}
        paperLanguage={paper.test.language}
        examName={examName}
        answeredCount={counts.totalAnswered}
        totalQuestions={counts.total}
        submitting={submitting}
        submitError={submitError}
        onCancel={() => {
          if (!submitting) {
            setConfirmation(null);
            setSubmitError(null);
          }
        }}
        onConfirm={() => {
          if (confirmation === 'exit') {
            setConfirmation(null);
            onExit();
            requestAnimationFrame(() => document.querySelector<HTMLElement>('[data-launch-cbt]')?.focus());
          } else {
            void handleConfirmSubmit();
          }
        }}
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
