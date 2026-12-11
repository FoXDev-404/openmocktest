'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { ResultFooter } from '@/components/ResultFooter';
import { ResultHeader } from '@/components/ResultHeader';
import {
  ResultCoreView,
  type ResultSource,
} from '@/components/result/ResultCoreView';
import { EXAM_HUBS } from '@/config/exams';
import {
  API_ROUTES,
  ROUTES,
  examHubPath,
  mockTestPath,
  resultPath,
  setSlugFromTestSlug,
} from '@/config/routes';
import { browserClient } from '@/lib/supabase/client';
import {
  loadResultFromStorage,
  loadUnsyncedAttempt,
  saveResultToStorage,
  saveUnsyncedAttempt,
  type StoredResultPayload,
  type UnsyncedAttempt,
} from '@/store/useCbtStore';
import type {
  GradeResponse,
  Lang,
  PaperPayload,
  PartDChoice,
  SubmitAttemptResponse,
  TestSummary,
} from '@/types/domain';

type ResultPageClientProps = {
  testSlug: string;
  attemptId: string | null;
};

type ApiEnvelope<T> =
  | { ok: true; data: T }
  | { ok: false; error: { code: string; message: string } };

class AttemptFetchError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function fetchPaperSummary(testSlug: string): Promise<PaperPayload> {
  const response = await fetch(API_ROUTES.mockPaper(testSlug), {
    headers: { accept: 'application/json' },
  });
  const body = (await response.json()) as ApiEnvelope<PaperPayload>;
  if (!response.ok || !body.ok) {
    throw new Error(body.ok ? 'Unable to load test details.' : body.error.message);
  }
  return body.data;
}

async function fetchSavedAttempt(attemptId: string): Promise<SubmitAttemptResponse> {
  const response = await fetch(API_ROUTES.attemptById(attemptId), {
    headers: { accept: 'application/json' },
  });
  const body = (await response.json()) as ApiEnvelope<SubmitAttemptResponse>;
  if (!response.ok || !body.ok) {
    throw new AttemptFetchError(
      response.status,
      body.ok ? 'Unable to load saved attempt.' : body.error.message,
    );
  }
  return body.data;
}

function titleCaseSlug(value: string): string {
  return value
    .split('-')
    .filter(Boolean)
    .map((part) => `${part[0]?.toUpperCase() ?? ''}${part.slice(1)}`)
    .join(' ');
}

function deriveFallbackTestSummary(
  testSlug: string,
  result?: GradeResponse | null,
): TestSummary {
  const matchedHub =
    [...EXAM_HUBS]
      .sort((a, b) => b.id.length - a.id.length)
      .find((hub) => testSlug.startsWith(`${hub.id}-`)) ?? null;

  const examSlug = matchedHub?.id ?? 'ssc-gd';
  const examNameEn = matchedHub?.name ?? titleCaseSlug(examSlug);
  const setSlug = matchedHub
    ? setSlugFromTestSlug(matchedHub.id, testSlug)
    : testSlug;
  const totalQuestions = result
    ? result.correct + result.wrong + result.unattempted || result.solutions.length || 80
    : 80;
  const totalMarks = result?.totalMarks ?? totalQuestions;
  const marksCorrect =
    totalQuestions > 0 ? Number((totalMarks / totalQuestions).toFixed(2)) : 1;

  return {
    slug: testSlug,
    setSlug,
    examSlug,
    examNameEn,
    examNameHi: examNameEn,
    titleEn: titleCaseSlug(setSlug),
    titleHi: titleCaseSlug(setSlug),
    kind: setSlug.includes('pyq') ? 'pyq_shift' : 'full',
    durationSec: 3600,
    totalQuestions,
    totalMarks,
    marksCorrect,
    marksWrong: Number((marksCorrect * 0.25).toFixed(2)),
    cutoff: result?.cutoff ?? null,
    youtubeUrl: null,
    sourceLabel: null,
    startsAt: null,
  };
}

export function ResultPageClient({ testSlug, attemptId }: ResultPageClientProps) {
  const [hydrated, setHydrated] = useState(false);
  const [localResult, setLocalResult] = useState<StoredResultPayload | null>(null);
  const [unsynced, setUnsynced] = useState<UnsyncedAttempt | null>(null);
  const [lang, setLang] = useState<Lang>('en');
  const [langInitialized, setLangInitialized] = useState(false);
  const [userName, setUserName] = useState<string | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [authLoaded, setAuthLoaded] = useState(false);
  const [partDBusy, setPartDBusy] = useState(false);
  const [partDOverride, setPartDOverride] = useState<PartDChoice | null>(null);

  useEffect(() => {
    setHydrated(true);
    setLocalResult(loadResultFromStorage(testSlug));
    setUnsynced(loadUnsyncedAttempt());
  }, [testSlug]);

  useEffect(() => {
    let active = true;
    async function loadUser() {
      if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
        if (active) setAuthLoaded(true);
        return;
      }
      try {
        const {
          data: { user },
        } = await browserClient().auth.getUser();
        if (!active) return;
        if (user) {
          setIsAuthenticated(true);
          const display =
            typeof user.user_metadata?.full_name === 'string' && user.user_metadata.full_name.trim()
              ? user.user_metadata.full_name.trim()
              : user.email ?? null;
          setUserName(display);
        }
      } catch {
        // Guest fallback remains active if Supabase auth check fails.
      } finally {
        if (active) setAuthLoaded(true);
      }
    }
    void loadUser();
    return () => {
      active = false;
    };
  }, []);

  const paperQuery = useQuery({
    queryKey: ['mock-paper', testSlug],
    queryFn: () => fetchPaperSummary(testSlug),
    retry: false,
  });

  const attemptQuery = useQuery({
    queryKey: ['saved-attempt', attemptId],
    queryFn: () => fetchSavedAttempt(attemptId ?? ''),
    enabled: Boolean(attemptId),
    retry: false,
  });

  const activeResult: GradeResponse | null = attemptId
    ? attemptQuery.data ?? null
    : localResult;

  useEffect(() => {
    if (activeResult && !langInitialized) {
      setLang(activeResult.lang);
      setLangInitialized(true);
    }
  }, [activeResult, langInitialized]);

  const fallbackTest = useMemo(
    () => deriveFallbackTestSummary(testSlug, activeResult),
    [testSlug, activeResult],
  );
  const resolvedTest = paperQuery.data?.test ?? fallbackTest;

  const hasPartDVariants = useMemo(() => {
    if (paperQuery.data) {
      return paperQuery.data.questions.some((q) => q.partDVariant !== null);
    }
    return Boolean(activeResult && activeResult.partD !== null);
  }, [paperQuery.data, activeResult]);

  async function handlePartDChange(choice: PartDChoice) {
    if (!activeResult || partDBusy) return;
    if ((partDOverride ?? activeResult.partD) === choice) return;

    if (unsynced && unsynced.testSlug === testSlug && !attemptId) {
      setPartDBusy(true);
      try {
        const payload = {
          testSlug: unsynced.testSlug,
          lang,
          partD: choice,
          responses: unsynced.responses,
          timeTakenSec: unsynced.timeTakenSec,
          clientAttemptUid: unsynced.clientAttemptUid,
        };
        const response = await fetch(API_ROUTES.attemptsGrade, {
          method: 'POST',
          headers: { 'content-type': 'application/json', accept: 'application/json' },
          body: JSON.stringify(payload),
        });
        const body = (await response.json()) as ApiEnvelope<GradeResponse>;
        if (response.ok && body.ok) {
          saveResultToStorage(testSlug, body.data);
          setLocalResult(loadResultFromStorage(testSlug));
          const updatedUnsynced: UnsyncedAttempt = {
            ...unsynced,
            partD: choice,
          };
          saveUnsyncedAttempt(updatedUnsynced);
          setUnsynced(updatedUnsynced);
          setPartDOverride(choice);
          return;
        }
      } catch {
        // Fall back to local UI selection when offline.
      } finally {
        setPartDBusy(false);
      }
    }

    setPartDOverride(choice);
  }

  const signInHref = attemptId
    ? `${ROUTES.login}?next=${encodeURIComponent(`${resultPath(testSlug)}?attempt=${attemptId}`)}`
    : `${ROUTES.login}?next=${encodeURIComponent(resultPath(testSlug))}`;

  if (!hydrated || (attemptId && attemptQuery.isPending)) {
    return (
      <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-slate-900">
        <ResultHeader
          lang={lang}
          onLanguageChange={setLang}
          signInHref={signInHref}
          userName={userName}
        />
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-12 flex items-center justify-center">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
            <div className="mx-auto h-9 w-9 animate-spin rounded-full border-4 border-[#1D4ED8] border-t-transparent" />
            <h1 className="mt-4 text-lg font-extrabold text-[#0F2544]">
              {lang === 'hi' ? 'परिणाम लोड हो रहा है…' : 'Loading Scorecard…'}
            </h1>
            <p className="mt-1 text-xs text-slate-500">
              {lang === 'hi'
                ? 'आपके उत्तर और अंक विश्लेषण तैयार किए जा रहे हैं।'
                : 'Preparing your chapter-wise marks and accuracy summary.'}
            </p>
          </div>
        </main>
        <ResultFooter lang={lang} />
      </div>
    );
  }

  if (attemptId && (attemptQuery.isError || !attemptQuery.data)) {
    const errStatus =
      attemptQuery.error instanceof AttemptFetchError ? attemptQuery.error.status : 500;
    const isUnauth = errStatus === 401;
    const message =
      attemptQuery.error instanceof Error
        ? attemptQuery.error.message
        : 'Unable to load the saved attempt.';

    return (
      <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-slate-900">
        <ResultHeader
          lang={lang}
          onLanguageChange={setLang}
          signInHref={signInHref}
          userName={userName}
        />
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-12 flex items-center justify-center">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 text-center shadow-sm">
            <h1 className="text-xl font-extrabold text-[#0F2544]">
              {isUnauth
                ? lang === 'hi'
                  ? 'यह सहेजा गया परिणाम देखने के लिए साइन इन करें'
                  : 'Sign in to view this saved attempt'
                : lang === 'hi'
                  ? 'सहेजा गया प्रयास उपलब्ध नहीं है'
                  : 'Saved Attempt Unavailable'}
            </h1>
            <p className="mt-2 text-sm text-slate-600">{message}</p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              {isUnauth ? (
                <Link
                  href={signInHref}
                  prefetch={false}
                  className="rounded-xl bg-[#1D4ED8] hover:bg-blue-700 px-4 py-2 text-xs font-bold text-white"
                >
                  {lang === 'hi' ? 'Google से साइन इन करें' : 'Sign In'}
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={() => void attemptQuery.refetch()}
                  className="rounded-xl bg-[#0F2544] hover:bg-[#16335B] px-4 py-2 text-xs font-bold text-white"
                >
                  {lang === 'hi' ? 'पुनः प्रयास करें' : 'Retry'}
                </button>
              )}
              <Link
                href={mockTestPath(resolvedTest.examSlug, resolvedTest.setSlug)}
                prefetch={false}
                className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                {lang === 'hi' ? 'मॉक टेस्ट पर जाएँ' : 'Go to Mock Test'}
              </Link>
            </div>
          </div>
        </main>
        <ResultFooter lang={lang} />
      </div>
    );
  }

  if (!activeResult) {
    return (
      <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-slate-900">
        <ResultHeader
          lang={lang}
          onLanguageChange={setLang}
          signInHref={signInHref}
          userName={userName}
        />
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-12 flex items-center justify-center">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 text-center shadow-sm">
            <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200">
              {lang === 'hi' ? 'कोई स्थानीय स्कोरकार्ड नहीं मिला' : 'No Result Saved Yet'}
            </span>
            <h1 className="mt-3 text-xl sm:text-2xl font-extrabold text-[#0F2544]">
              {`${resolvedTest.examNameEn} — ${resolvedTest.titleEn}`}
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              {lang === 'hi'
                ? 'इस टेस्ट के लिए अभी कोई सबमिट किया गया स्कोरकार्ड नहीं मिला। तुरंत 100% निःशुल्क और बिना OTP के CBT शुरू करें।'
                : 'No completed scorecard was found on this device for this test. Start the free, zero-OTP CBT mock to generate your chapter-wise scorecard.'}
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link
                href={mockTestPath(resolvedTest.examSlug, resolvedTest.setSlug)}
                prefetch={false}
                className="rounded-xl bg-[#0F2544] hover:bg-[#16335B] px-5 py-2.5 text-xs sm:text-sm font-bold text-white shadow-sm"
              >
                {lang === 'hi' ? 'अभी मुफ्त टेस्ट दें →' : 'Attempt Free CBT Now →'}
              </Link>
              <Link
                href={examHubPath(resolvedTest.examSlug)}
                prefetch={false}
                className="rounded-xl border border-slate-300 px-4 py-2.5 text-xs sm:text-sm font-bold text-slate-700 hover:bg-slate-50"
              >
                {lang === 'hi' ? 'एग्ज़ाम हब देखें' : 'Browse Exam Hub'}
              </Link>
            </div>
          </div>
        </main>
        <ResultFooter lang={lang} />
      </div>
    );
  }

  const effectiveResult: GradeResponse =
    partDOverride !== null && partDOverride !== activeResult.partD
      ? { ...activeResult, partD: partDOverride }
      : activeResult;

  const submittedAt =
    attemptId && attemptQuery.data
      ? attemptQuery.data.submittedAt
      : localResult?.savedAt ?? null;
  const resultSource: ResultSource =
    attemptId && attemptQuery.data
      ? 'cloud'
      : localResult
        ? 'local'
        : 'fixture';

  return (
    <ResultCoreView
      test={resolvedTest}
      result={effectiveResult}
      resultSource={resultSource}
      submittedAt={submittedAt}
      lang={lang}
      hasPartDVariants={hasPartDVariants}
      partDBusy={partDBusy}
      userName={userName}
      isAuthenticated={isAuthenticated}
      authLoaded={authLoaded}
      unsynced={unsynced}
      onLanguageChange={setLang}
      onPartDChange={(choice) => void handlePartDChange(choice)}
      onUnsyncedSynced={() => setUnsynced(null)}
    />
  );
}
