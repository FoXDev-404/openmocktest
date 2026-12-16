'use client';

import Link from 'next/link';
import { Bookmark, CloudUpload, History, TrendingUp } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { BrandLockup } from '@/components/BrandLockup';
import { ResultFooter } from '@/components/ResultFooter';
import { ResultHeader } from '@/components/ResultHeader';
import { ROUTES } from '@/config/routes';
import { guestHrefFor } from '@/lib/login';
import { t } from '@/lib/i18n';
import { browserClient } from '@/lib/supabase/client';
import type { Lang } from '@/types/domain';

const benefits = [
  { key: 'loginBenefitHistory', Icon: History },
  { key: 'loginBenefitSync', Icon: CloudUpload },
  { key: 'loginBenefitCompare', Icon: TrendingUp },
  { key: 'loginBenefitBookmarks', Icon: Bookmark },
] as const;

function GoogleMark() {
  return (
    <svg className="h-[18px] w-[18px] shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47a5.53 5.53 0 0 1-2.4 3.63v3h3.86c2.26-2.09 3.56-5.17 3.56-8.87z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09A11.99 11.99 0 0 0 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29a7.2 7.2 0 0 1 0-4.58V6.62H1.29a12.02 12.02 0 0 0 0 10.76l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.7 0 3.99 2.47 1.29 6.62l3.98 3.09C6.22 6.86 8.87 4.75 12 4.75z"
      />
    </svg>
  );
}

export function LoginForm({ next, callbackFailed }: { next: string; callbackFailed: boolean }) {
  const [lang, setLang] = useState<Lang>('en');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(callbackFailed);
  const errorRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (failed) errorRef.current?.focus();
  }, [failed]);

  async function signIn() {
    setBusy(true);
    setFailed(false);
    try {
      const callback = new URL(ROUTES.authCallback, window.location.origin);
      callback.searchParams.set('next', next);
      const { error } = await browserClient().auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: callback.href },
      });
      if (error) throw error;
    } catch {
      setFailed(true);
      setBusy(false);
    }
  }

  return (
    <div lang={lang} className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <ResultHeader lang={lang} onLanguageChange={setLang} signInHref="#sign-in" hideSignInCta />
      <main
        id="main-content"
        className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6 sm:py-12"
      >
        <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl lg:grid lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
          <aside
            id="login-panel"
            aria-labelledby="login-panel-title"
            className="relative overflow-hidden bg-[var(--site-navy)] p-6 text-white sm:p-8 lg:p-10"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 opacity-40"
              style={{
                backgroundImage:
                  'radial-gradient(circle at 18% 0%, #1d4ed8 0, transparent 45%), radial-gradient(circle at 92% 100%, #0284c7 0, transparent 42%)',
              }}
            />
            <div className="relative">
              <BrandLockup size="compact" />
              <p
                className={`mt-6 text-[11px] font-bold text-blue-300 ${
                  lang === 'en' ? 'uppercase tracking-[0.18em]' : ''
                }`}
              >
                {t(lang, 'loginPanelKicker')}
              </p>
              <p
                id="login-panel-title"
                className="mt-2 font-display text-2xl font-extrabold leading-tight sm:text-3xl"
              >
                {t(lang, 'loginPanelTitle')}
              </p>
              <p className="mt-3 text-sm text-slate-300">{t(lang, 'loginPanelLead')}</p>
              <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
                {benefits.map(({ key, Icon }) => (
                  <li key={key} className="flex items-start gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/10 text-blue-200">
                      <Icon size={18} aria-hidden="true" />
                    </span>
                    <span className="pt-1.5 text-sm font-semibold text-slate-100">
                      {t(lang, key)}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="mt-6 border-t border-white/10 pt-4 text-xs font-semibold text-slate-300">
                {t(lang, 'loginTrust')}
              </p>
            </div>
          </aside>

          <section
            id="sign-in"
            aria-labelledby="login-title"
            className="p-6 sm:p-8 lg:flex lg:flex-col lg:justify-center lg:p-10"
          >
            <h1
              id="login-title"
              className="font-display text-2xl font-extrabold text-[var(--site-navy)]"
            >
              {t(lang, 'navSignIn')}
            </h1>
            <p className="mt-2 text-sm text-slate-600">{t(lang, 'loginHelp')}</p>
            <button
              id="login-cta-google"
              type="button"
              onClick={signIn}
              disabled={busy}
              aria-busy={busy}
              className="site-button mt-6 flex w-full items-center justify-center gap-2.5 px-4 py-3 text-sm font-bold disabled:opacity-60"
            >
              <GoogleMark />
              {t(lang, busy ? 'loginBusy' : 'loginGoogle')}
            </button>
            {failed && (
              <p
                id="login-error"
                ref={errorRef}
                role="alert"
                tabIndex={-1}
                className="mt-3 text-sm text-rose-700 focus:outline-none"
              >
                {t(lang, 'loginError')}
              </p>
            )}
            <Link
              id="login-guest"
              href={guestHrefFor(next)}
              className="site-button-secondary mt-5 flex min-h-[44px] w-full items-center justify-center px-4 py-3 text-sm font-bold"
            >
              {t(lang, 'loginGuest')}
            </Link>
            <p id="login-guest-note" className="mt-3 text-center text-xs text-slate-500">
              {t(lang, 'loginGuestNote')}
            </p>
          </section>
        </div>
      </main>
      <ResultFooter lang={lang} />
    </div>
  );
}
