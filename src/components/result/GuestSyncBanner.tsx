'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { API_ROUTES, ROUTES, resultPath } from '@/config/routes';
import { clearUnsyncedAttempt, type UnsyncedAttempt } from '@/store/useCbtStore';
import type { Lang, SyncAttemptResponse } from '@/types/domain';

type GuestSyncBannerProps = {
  testSlug: string;
  lang: Lang;
  isAuthenticated: boolean;
  authLoaded: boolean;
  unsynced: UnsyncedAttempt | null;
  onSynced: (attemptId: string) => void;
  onToast: (message: string) => void;
};

type SyncApiEnvelope =
  | { ok: true; data: SyncAttemptResponse }
  | { ok: false; error: { code: string; message: string } };

/**
 * Prompts guests to save their unsynced local attempt via Google OAuth,
 * and auto-syncs `omt:unsynced` to `/api/attempts/sync/` after returning signed in.
 */
export function GuestSyncBanner({
  testSlug,
  lang,
  isAuthenticated,
  authLoaded,
  unsynced,
  onSynced,
  onToast,
}: GuestSyncBannerProps) {
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const autoAttemptedRef = useRef<string | null>(null);

  const performSync = useCallback(
    async (attempt: UnsyncedAttempt) => {
      setSyncing(true);
      setSyncError(null);
      try {
        const response = await fetch(API_ROUTES.attemptsSync, {
          method: 'POST',
          headers: { 'content-type': 'application/json', accept: 'application/json' },
          body: JSON.stringify(attempt),
        });
        const body = (await response.json()) as SyncApiEnvelope;
        if (!response.ok || !body.ok) {
          throw new Error(body.ok ? 'Could not sync attempt.' : body.error.message);
        }

        clearUnsyncedAttempt(attempt);
        onToast(
          lang === 'hi'
            ? 'आपका प्रयास आपके खाते में सहेजा गया!'
            : 'Saved this attempt to your account!',
        );
        onSynced(body.data.attemptId);
      } catch (error) {
        const message =
          error instanceof Error ? error.message : 'Unable to sync your saved attempt.';
        setSyncError(message);
      } finally {
        setSyncing(false);
      }
    },
    [lang, onSynced, onToast],
  );

  useEffect(() => {
    if (!authLoaded || !isAuthenticated || !unsynced) return;
    if (autoAttemptedRef.current === unsynced.clientAttemptUid) return;
    autoAttemptedRef.current = unsynced.clientAttemptUid;
    void performSync(unsynced);
  }, [authLoaded, isAuthenticated, unsynced, performSync]);

  if (!authLoaded || !unsynced) {
    return null;
  }

  const loginHref = `${ROUTES.login}?next=${encodeURIComponent(resultPath(testSlug))}`;

  if (!isAuthenticated) {
    return (
      <div className="no-print rounded-2xl border border-blue-200 bg-blue-50/80 px-4 py-3.5 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs sm:text-sm font-extrabold text-[var(--site-navy)]">
            {lang === 'hi'
              ? 'इस परिणाम को अपने खाते में सहेजने के लिए Google से साइन इन करें'
              : 'Sign in with Google to save this result'}
          </p>
          <p className="mt-0.5 text-xs text-slate-600">
            {lang === 'hi'
              ? 'ऑल-टाइम कमज़ोर अध्याय, पिछली तुलना और बुकमार्क अनलॉक करने के लिए अपने गेस्ट प्रयास को सिंक करें।'
              : 'Sync your local attempt to keep test history, weak chapters, and re-attempt comparisons.'}
          </p>
        </div>
        <Link
          href={loginHref}
          prefetch={false}
          className="shrink-0 inline-flex items-center justify-center rounded-xl bg-[var(--site-brand)] hover:bg-blue-700 px-4 py-2 text-xs font-bold text-white shadow-sm transition-colors"
        >
          {lang === 'hi' ? 'Google से साइन इन करें →' : 'Sign in with Google to save'}
        </Link>
      </div>
    );
  }

  return (
    <div
      role={syncError ? 'alert' : 'status'}
      className={`no-print rounded-2xl border px-4 py-3.5 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
        syncError
          ? 'border-rose-200 bg-rose-50 text-rose-900'
          : 'border-emerald-200 bg-emerald-50 text-emerald-900'
      }`}
    >
      <div className="min-w-0">
        <p className="text-xs sm:text-sm font-extrabold">
          {syncError
            ? lang === 'hi'
              ? 'प्रयास सिंक नहीं हो सका'
              : 'Could not sync your local attempt'
            : lang === 'hi'
              ? 'आपका गेस्ट प्रयास खाते में सिंक हो रहा है…'
              : 'Syncing your guest attempt to your account…'}
        </p>
        {syncError ? (
          <p className="mt-0.5 text-xs text-rose-700">
            {syncError} {lang === 'hi' ? 'इस पेज को बंद करने से पहले पुनः प्रयास करें।' : 'Retry before closing this page.'}
          </p>
        ) : null}
      </div>
      {syncError ? (
        <button
          type="button"
          disabled={syncing}
          onClick={() => void performSync(unsynced)}
          className="shrink-0 inline-flex items-center justify-center rounded-xl bg-rose-600 hover:bg-rose-700 px-4 py-2 text-xs font-bold text-white transition-colors disabled:opacity-60"
        >
          {syncing ? 'Retrying…' : lang === 'hi' ? 'पुनः प्रयास करें' : 'Retry'}
        </button>
      ) : null}
    </div>
  );
}
