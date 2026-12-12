'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useStore } from 'zustand';
import { CbtBlueprintLanding } from '@/components/cbt/CbtBlueprintLanding';
import { CbtRunnerOverlay } from '@/components/cbt/CbtRunnerOverlay';
import { ResultFooter } from '@/components/ResultFooter';
import { ResultHeader } from '@/components/ResultHeader';
import { API_ROUTES, ROUTES, examHubPath } from '@/config/routes';
import { computePaperHash, filterQuestionsForPartD, paperHasPartDVariants } from '@/lib/cbt';
import { browserClient } from '@/lib/supabase/client';
import { getCbtStore, loadResultFromStorage, type StoredResultPayload } from '@/store/useCbtStore';
import type { PaperPayload, PartDChoice } from '@/types/domain';

type CbtPageClientProps = {
  examSlug: string;
  testSlug: string;
};

type ApiPaperEnvelope =
  | { ok: true; data: PaperPayload }
  | { ok: false; error: { code: string; message: string } };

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
  if (response.ok && body?.ok) return body.data;
  throw new PaperLoadError(
    body && !body.ok ? body.error.message : 'The paper could not load. Please try again.',
    response.status >= 500 || response.status === 429 || response.ok,
  );
}

export function CbtPageClient({ examSlug, testSlug }: CbtPageClientProps) {
  const store = useMemo(() => getCbtStore(testSlug), [testSlug]);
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

  const paperQuery = useQuery({
    queryKey: ['mock-paper', testSlug],
    queryFn: ({ signal }) => fetchPaper(testSlug, signal),
    retry: (failures, error) => failures < 2 && (!(error instanceof PaperLoadError) || error.retryable),
    staleTime: 5 * 60 * 1000,
  });
  const paperLanguage = paperQuery.data?.test.language;
  useEffect(() => {
    if (paperLanguage && lang !== paperLanguage) {
      setLang(paperLanguage);
    }
  }, [paperLanguage, lang, setLang]);

  const signInHref = `${ROUTES.login}?next=${encodeURIComponent(examHubPath(examSlug))}`;
  const pageChrome = (body: ReactNode) => (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <ResultHeader lang={lang} onLanguageChange={setLang} signInHref={signInHref} />
      <main className="flex flex-1 items-center justify-center px-4 py-16">{body}</main>
      <ResultFooter lang={lang} />
    </div>
  );

  if (paperQuery.isPending) {
    return pageChrome(
      <div className="w-full max-w-md site-card p-6 text-center shadow-sm">
        <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-[var(--site-brand)] border-t-transparent" />
        <h1 className="mt-4 font-display text-lg font-bold text-[var(--site-navy)]">Loading CBT Paper…</h1>
        <p className="mt-1 text-xs text-slate-600">
          Preparing bilingual questions and exam timer.
        </p>
      </div>,
    );
  }

  if (!paperQuery.data) {
    return pageChrome(
      <div className="w-full max-w-md site-card p-6 text-center shadow-sm">
        <h1 className="font-display text-xl font-extrabold text-[var(--site-navy)]">
          Mock Test Unavailable
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          {paperQuery.error instanceof PaperLoadError
            ? paperQuery.error.message
            : 'This paper could not be loaded.'}
        </p>
        <div className="mt-5 flex justify-center gap-3">
          <button
            type="button"
            onClick={() => void paperQuery.refetch()}
            className="rounded-xl bg-[var(--site-brand)] px-4 py-2 text-xs font-bold text-white hover:bg-blue-600"
          >
            Retry
          </button>
          <Link
            href={examHubPath(examSlug)}
            prefetch={false}
            className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100"
          >
            Back to Exam Hub
          </Link>
        </div>
      </div>,
    );
  }

  const paper = paperQuery.data;
  const paperHash = computePaperHash(paper);
  const hasVariants = paperHasPartDVariants(paper.questions);
  const effectivePartD: PartDChoice | null = hasVariants ? (partD ?? 'hindi') : null;
  const activeQuestions = filterQuestionsForPartD(paper.questions, effectivePartD);
  const hasInProgressAttempt = hydrated && startedAt !== null && storedPaperHash === paperHash;
  const paperMismatch =
    hydrated && startedAt !== null && storedPaperHash !== null && storedPaperHash !== paperHash;

  function handleLaunchCbt(startIndex = 0) {
    const targetQuestion = activeQuestions[startIndex] ?? activeQuestions[0];
    if (hasVariants && !partD) setPartD(effectivePartD);
    startTest(paperHash, targetQuestion?.id, startIndex);
  }

  function handleRestartFresh() {
    const firstQuestion = activeQuestions[0];
    if (hasVariants && !partD) setPartD(effectivePartD);
    restartTest(paperHash, firstQuestion?.id, 0);
  }

  const effectiveLang = paper.test.language ?? (hydrated ? lang : 'en');
  const activeStage = hydrated && !paperMismatch ? stage : 'blueprint';

  return (
    <>
      <CbtBlueprintLanding
        paper={paper}
        activeQuestions={activeQuestions}
        lang={effectiveLang}
        partD={effectivePartD}
        hasPartDVariants={hasVariants}
        hasInProgressAttempt={hasInProgressAttempt}
        paperMismatch={paperMismatch}
        previousResult={hydrated ? previousResult : null}
        onToggleLang={() => {
          if (!paper.test.language) setLang(lang === 'en' ? 'hi' : 'en');
        }}
        onChangePartD={(choice) => setPartD(choice)}
        onLaunchCbt={handleLaunchCbt}
        onRestartFresh={handleRestartFresh}
      />

      <CbtRunnerOverlay
        paper={paper}
        activeQuestions={activeQuestions}
        stage={activeStage}
        lang={effectiveLang}
        partD={effectivePartD}
        currentIndex={hydrated ? currentIndex : 0}
        responses={hydrated ? responses : {}}
        visited={hydrated ? visited : {}}
        startedAt={hydrated ? startedAt : null}
        clientAttemptUid={clientAttemptUid}
        submitting={submitting}
        candidateName={candidateName}
        isAuthenticated={isAuthenticated}
        onToggleLang={() => {
          if (!paper.test.language) setLang(lang === 'en' ? 'hi' : 'en');
        }}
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
