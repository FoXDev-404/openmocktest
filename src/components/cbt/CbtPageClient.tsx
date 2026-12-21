'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { memo, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useStore } from 'zustand';
import { CbtBlueprintLanding } from '@/components/cbt/CbtBlueprintLanding';
import { CbtRunnerOverlay } from '@/components/cbt/CbtRunnerOverlay';
import { ResultFooter } from '@/components/ResultFooter';
import { ResultHeader } from '@/components/ResultHeader';
import { API_ROUTES, ROUTES, examHubPath } from '@/config/routes';
import { computePaperHash, filterQuestionsForPartD, paperHasPartDVariants, remainingSeconds } from '@/lib/cbt';
import { cbtCopy } from '@/lib/i18n';
import { browserClient } from '@/lib/supabase/client';
import { getCbtStore, loadResultFromStorage, type StoredResultPayload } from '@/store/useCbtStore';
import type { Lang, PaperPayload } from '@/types/domain';

type CbtPageClientProps = {
  examSlug: string;
  publicHubSlug?: string;
  testSlug: string;
  alternateTestSlug?: string | null;
  initialLang?: Lang;
};

type ApiPaperEnvelope =
  | { ok: true; data: PaperPayload }
  | { ok: false; error: { code: string; message: string } };

const CbtOverview = memo(CbtBlueprintLanding);

class PaperLoadError extends Error {
  constructor(message: string, readonly retryable: boolean) {
    super(message);
  }
}

async function fetchPaper(testSlug: string, signal: AbortSignal): Promise<PaperPayload> {
  const response = await fetch(API_ROUTES.mockPaper(testSlug), {
    headers: { accept: 'application/json' },
    signal: typeof AbortSignal.any === 'function'
      ? AbortSignal.any([signal, AbortSignal.timeout(20_000)])
      : signal,
  });
  const body = (await response.json().catch(() => null)) as ApiPaperEnvelope | null;
  if (response.ok && body?.ok && body.data?.test && Array.isArray(body.data.questions) && Array.isArray(body.data.sections)) {
    return body.data;
  }
  throw new PaperLoadError(
    (body?.ok === false ? body.error?.message : null) ?? 'The paper could not load. Please try again.',
    response.status >= 500 || response.status === 429 || response.ok,
  );
}

async function requestStart(slug: string, resumeUid?: string, signal?: AbortSignal) {
  const response = await fetch(API_ROUTES.mockPaper(slug), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ resumeUid }),
    signal: signal ?? AbortSignal.timeout(20000),
  });
  const body = await response.json() as
    | { ok: true; data: { clientAttemptUid: string; paper: PaperPayload } }
    | { ok: false; error: { message: string } };
  if (!body.ok) throw new PaperLoadError(body.error.message, response.status >= 500);
  return body.data;
}

export function CbtPageClient({
  examSlug,
  publicHubSlug,
  testSlug,
  alternateTestSlug,
  initialLang = 'en',
}: CbtPageClientProps) {
  const resolvedHubSlug = publicHubSlug ?? examSlug;
  const [activeTestSlug, setActiveTestSlug] = useState(testSlug);
  const store = useMemo(() => getCbtStore(activeTestSlug), [activeTestSlug]);
  const clientAttemptUid = useStore(store, (state) => state.clientAttemptUid);
  const stage = useStore(store, (state) => state.stage);
  const lang = useStore(store, (state) => state.lang);
  const partD = useStore(store, (state) => state.partD);
  const currentIndex = useStore(store, (state) => state.currentIndex);
  const responses = useStore(store, (state) => state.responses);
  const visited = useStore(store, (state) => state.visited);
  const startedAt = useStore(store, (state) => state.startedAt);
  const storedPaperHash = useStore(store, (state) => state.paperHash);
  const submitting = useStore(store, (state) => state.submitting);
  const saveStatus = useStore(store, (state) => state.saveStatus);

  const setLang = useStore(store, (state) => state.setLang);
  const setPartD = useStore(store, (state) => state.setPartD);
  const startTest = useStore(store, (state) => state.startTest);
  const restartTest = useStore(store, (state) => state.restartTest);
  const exitOverlay = useStore(store, (state) => state.exitOverlay);
  const goToQuestion = useStore(store, (state) => state.goToQuestion);
  const selectOption = useStore(store, (state) => state.selectOption);
  const clearResponse = useStore(store, (state) => state.clearResponse);
  const markAndAdvance = useStore(store, (state) => state.markAndAdvance);
  const saveAndAdvance = useStore(store, (state) => state.saveAndAdvance);
  const addQuestionSeconds = useStore(store, (state) => state.addQuestionSeconds);
  const setSubmitting = useStore(store, (state) => state.setSubmitting);
  const resetAttempt = useStore(store, (state) => state.resetAttempt);

  const [hydrated, setHydrated] = useState(false);
  const [previousResult, setPreviousResult] = useState<StoredResultPayload | null>(null);
  const [candidateName, setCandidateName] = useState<string | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const directLaunchDoneRef = useRef(false);
  const langParamAppliedRef = useRef(false);

  useEffect(() => {
    setHydrated(true);
    setPreviousResult(loadResultFromStorage(testSlug));
  }, [testSlug]);

  useEffect(() => {
    let active = true;
    async function loadUser() {
      if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
        return;
      }
      try {
        const {
          data: { user },
        } = await browserClient().auth.getUser();
        if (!active || !user) return;
        setIsAuthenticated(true);
        const fullName =
          typeof user.user_metadata?.full_name === 'string'
            ? user.user_metadata.full_name
            : user.email ?? null;
        if (fullName) setCandidateName(fullName);
      } catch {
        // Guest fallback stays active if auth cannot be initialized.
      }
    }
    void loadUser();
    return () => {
      active = false;
    };
  }, []);

  const queryClient = useQueryClient();
  const launching = useRef(false);
  const [launchFailed, setLaunchFailed] = useState(false);
  const resumeUid = startedAt !== null && storedPaperHash?.startsWith('v:') ? clientAttemptUid : null;
  const paperQuery = useQuery({
    enabled: hydrated,
    queryKey: ['mock-paper', activeTestSlug, resumeUid],
    queryFn: ({ signal }) => resumeUid
      ? requestStart(activeTestSlug, resumeUid, signal).then(start => start.paper)
      : fetchPaper(activeTestSlug, signal),
    retry: (failures, error) => failures < 2 && (!(error instanceof PaperLoadError) || error.retryable),
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: stage !== 'runner',
    refetchOnReconnect: stage !== 'runner',
  });
  const paper = paperQuery.data;
  const paperLanguage = paper?.test.language;
  const paperHash = useMemo(() => paper ? 'v:' + computePaperHash(paper) : null, [paper]);
  const hasVariants = paper ? paperHasPartDVariants(paper.questions) : false;
  const effectivePartD = hasVariants ? (partD ?? 'hindi') : null;
  const activeQuestions = useMemo(
    () => paper ? filterQuestionsForPartD(paper.questions, effectivePartD) : [],
    [paper, effectivePartD],
  );
  const hasInProgressAttempt = hydrated && startedAt !== null && storedPaperHash === paperHash;
  const inProgressExpired =
    Boolean(paper) &&
    hasInProgressAttempt &&
    startedAt !== null &&
    (paper ? remainingSeconds(startedAt, paper.test.durationSec, Date.now()) <= 0 : false);
  const paperMismatch =
    hydrated && startedAt !== null && storedPaperHash !== null && storedPaperHash !== paperHash;
  const toggleLanguage = useCallback(() => {
    if (!paperLanguage) setLang(lang === 'en' ? 'hi' : 'en');
  }, [paperLanguage, setLang, lang]);
  const launchFresh = useCallback(async (index = 0) => {
    if (launching.current) return;
    launching.current = true;
    setLaunchFailed(false);
    try {
      const opened = await requestStart(activeTestSlug);
      const { paper: fresh, clientAttemptUid: uid } = opened;
      const choice = paperHasPartDVariants(fresh.questions) ? (partD ?? 'hindi') : null;
      const list = filterQuestionsForPartD(fresh.questions, choice);
      const position = list[index] ? index : 0;
      queryClient.setQueryData(['mock-paper', activeTestSlug, uid], fresh);
      setPartD(choice);
      restartTest('v:' + computePaperHash(fresh), list[position]?.id, position, uid);
    } catch {
      setLaunchFailed(true);
    } finally {
      launching.current = false;
    }
  }, [activeTestSlug, partD, queryClient, restartTest, setPartD]);

  const handleLaunchCbt = useCallback((requestedIndex?: number) => {
    if (!paperHash) return;
    if (!hasInProgressAttempt) {
      void launchFresh(requestedIndex);
      return;
    }
    const startIndex = requestedIndex ?? currentIndex;
    startTest(paperHash, activeQuestions[startIndex]?.id, startIndex);
  }, [activeQuestions, currentIndex, hasInProgressAttempt, launchFresh, paperHash, startTest]);
  const handleRestartFresh = useCallback(() => { void launchFresh(); }, [launchFresh]);
  useEffect(() => {
    if (paperLanguage && lang !== paperLanguage) {
      setLang(paperLanguage);
    }
  }, [paperLanguage, lang, setLang]);

  // The attempt pages are prerendered, so `?lang=` is applied here instead of
  // on the server. Separate en/hi tests switch payloads via the alternate test
  // slug; bilingual payloads just switch UI language; fixed-language papers
  // keep the language forced by the effect above.
  useEffect(() => {
    if (!hydrated || !paper || langParamAppliedRef.current) return;
    const requestedLang = new URLSearchParams(window.location.search).get('lang');
    if (requestedLang !== 'en' && requestedLang !== 'hi') {
      langParamAppliedRef.current = true;
      return;
    }
    if (alternateTestSlug && paperLanguage && paperLanguage !== requestedLang) {
      langParamAppliedRef.current = true;
      setActiveTestSlug(alternateTestSlug);
      return;
    }
    langParamAppliedRef.current = true;
    if (!paperLanguage && requestedLang !== lang) {
      setLang(requestedLang);
    }
  }, [hydrated, paper, paperLanguage, lang, setLang, alternateTestSlug]);

  const activeDocLang: Lang = paperLanguage ?? (hydrated ? lang : initialLang);
  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.lang = activeDocLang;
    return () => {
      document.documentElement.lang = 'en';
    };
  }, [activeDocLang]);

  useEffect(() => {
    if (!hydrated || !paper || !paperHash || directLaunchDoneRef.current) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('start') !== '1') return;

    const requestedLang = params.get('lang');
    // A language switch to the alternate test slug is pending (queued by the
    // lang effect above in this same commit). Launching now would start the
    // wrong-language store, which the switch then replaces with a blueprint —
    // and the done-ref would block relaunch. Wait for the alternate payload.
    if (
      alternateTestSlug &&
      paperLanguage &&
      (requestedLang === 'en' || requestedLang === 'hi') &&
      requestedLang !== paperLanguage
    ) {
      return;
    }
    directLaunchDoneRef.current = true;

    if (!paperLanguage && (requestedLang === 'en' || requestedLang === 'hi')) {
      setLang(requestedLang);
    }

    params.delete('start');
    const cleanQuery = params.toString();
    const cleanUrl = `${window.location.pathname}${cleanQuery ? `?${cleanQuery}` : ''}${window.location.hash}`;
    window.history.replaceState(window.history.state, '', cleanUrl);

    if (!paperMismatch && !inProgressExpired && stage !== 'runner') {
      handleLaunchCbt();
    }
  }, [
    hydrated,
    paper,
    paperHash,
    paperLanguage,
    alternateTestSlug,
    paperMismatch,
    inProgressExpired,
    stage,
    setLang,
    handleLaunchCbt,
  ]);

  const signInHref = `${ROUTES.login}?next=${encodeURIComponent(examHubPath(resolvedHubSlug, testSlug))}`;
  const copy = cbtCopy[activeDocLang];
  const pageChrome = (body: ReactNode) => (
    <div lang={activeDocLang} className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <ResultHeader lang={activeDocLang} onLanguageChange={setLang} signInHref={signInHref} />
      <main className="flex flex-1 items-center justify-center px-4 py-16">{body}</main>
      <ResultFooter lang={activeDocLang} />
    </div>
  );

  if (paperQuery.isPending) {
    return pageChrome(
      <div role="status" className="w-full max-w-md site-card p-6 text-center shadow-sm">
        <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-[var(--site-brand)] border-t-transparent motion-reduce:animate-none" />
        <h1 className="mt-4 font-display text-lg font-bold text-[var(--site-navy)]">{copy.loading}</h1>
        <p className="mt-1 text-xs text-slate-600">
          {copy.preparing}
        </p>
      </div>,
    );
  }

  if (!paper || launchFailed) {
    return pageChrome(
      <div className="w-full max-w-md site-card p-6 text-center shadow-sm">
        <h1 className="font-display text-xl font-extrabold text-[var(--site-navy)]">
          {copy.unavailable}
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          {lang === 'en' && paperQuery.error instanceof PaperLoadError
            ? paperQuery.error.message
            : copy.loadError}
        </p>
        <div className="mt-5 flex justify-center gap-3">
          <button
            type="button"
            onClick={() => launchFailed ? void launchFresh() : void paperQuery.refetch()}
            className="rounded-xl bg-[var(--site-brand)] px-4 py-2 text-xs font-bold text-white hover:bg-blue-600"
          >
            {copy.retry}
          </button>
          <Link
            href={examHubPath(resolvedHubSlug, testSlug)}
            prefetch={false}
            className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100"
          >
            {copy.backToHub}
          </Link>
        </div>
      </div>,
    );
  }

  const effectiveLang = paper.test.language ?? (hydrated ? lang : initialLang);
  const activeStage = hydrated && !paperMismatch ? stage : 'blueprint';

  return (
    <>
      <div inert={activeStage === 'runner'} lang={effectiveLang}>
        <CbtOverview
          paper={paper}
          activeQuestions={activeQuestions}
          lang={effectiveLang}
          partD={effectivePartD}
          hasPartDVariants={hasVariants}
          hasInProgressAttempt={hasInProgressAttempt}
          inProgressExpired={inProgressExpired}
          paperMismatch={paperMismatch}
          previousResult={hydrated ? previousResult : null}
          onToggleLang={toggleLanguage}
          onChangePartD={setPartD}
          onLaunchCbt={handleLaunchCbt}
          onRestartFresh={handleRestartFresh}
        />
      </div>

      <CbtRunnerOverlay
        paper={paper}
        activeQuestions={activeQuestions}
        stage={activeStage}
        lang={effectiveLang}
        partD={effectivePartD}
        currentIndex={hydrated && activeQuestions[currentIndex] ? currentIndex : 0}
        responses={hydrated ? responses : {}}
        visited={hydrated ? visited : {}}
        startedAt={hydrated ? startedAt : null}
        clientAttemptUid={clientAttemptUid}
        submitting={submitting}
        saveStatus={saveStatus}
        candidateName={candidateName}
        isAuthenticated={isAuthenticated}
        onToggleLang={toggleLanguage}
        onGoToQuestion={goToQuestion}
        onSelectOption={selectOption}
        onClearResponse={clearResponse}
        onMarkAndAdvance={markAndAdvance}
        onSaveAndAdvance={saveAndAdvance}
        onAddQuestionSeconds={addQuestionSeconds}
        onExit={exitOverlay}
        onSetSubmitting={setSubmitting}
        onResetAttempt={resetAttempt}
      />
    </>
  );
}
