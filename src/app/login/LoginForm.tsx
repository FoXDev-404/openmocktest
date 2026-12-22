'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { ResultFooter } from '@/components/ResultFooter';
import { ResultHeader } from '@/components/ResultHeader';
import { ROUTES } from '@/config/routes';
import { t } from '@/lib/i18n';
import { guestHrefFor } from '@/lib/login';
import { browserClient } from '@/lib/supabase/client';
import type { Lang } from '@/types/domain';

const benefits = [
  { key: 'loginBenefitHistory', dot: 1 },
  { key: 'loginBenefitSync', dot: 3 },
  { key: 'loginBenefitCompare', dot: 0 },
  { key: 'loginBenefitBookmarks', dot: 2 },
] as const;

/** Decorative marker from the mockup: four dots with one filled. */
function HintDots({ active }: { active: number }) {
  return (
    <span aria-hidden="true" className="flex shrink-0 items-center gap-2">
      {[0, 1, 2, 3].map((index) => (
        <span
          key={index}
          className={`h-2.5 w-2.5 rounded-full border sm:h-3.5 sm:w-3.5 ${
            index === active ? 'border-[#fbbf24] bg-[#fbbf24]' : 'border-white/30'
          }`}
        />
      ))}
    </span>
  );
}

function GoogleMark() {
  return (
    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-100">
      <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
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
    </span>
  );
}

export function LoginForm({ next, callbackFailed, accessFirst, ocean }: {
  next: string; callbackFailed: boolean; accessFirst?: boolean; ocean?: boolean;
}) {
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
    <div lang={lang} className="flex min-h-screen flex-col bg-white text-slate-900">
      <ResultHeader lang={lang} onLanguageChange={setLang} signInHref="#sign-in" hideSignInCta />
      <main
        id="main-content"
        className={'flex flex-1 flex-col lg:grid ' + (accessFirst
          ? 'lg:grid-cols-[minmax(0,46fr)_minmax(0,54fr)]' : 'lg:grid-cols-[minmax(0,54fr)_minmax(0,46fr)]')}
      >
        <section
          id="sign-in"
          aria-labelledby="login-title"
          className={'flex items-center justify-center px-6 py-10 sm:px-8 lg:px-10 lg:py-16 ' +
            (accessFirst ? 'lg:order-1' : 'lg:order-2') + (ocean ? ' bg-blue-50' : '')}
        >
          <div className="w-full max-w-[25rem]">
            <h1
              id="login-title"
              className="font-display text-4xl font-extrabold tracking-tight text-[var(--site-navy)] lg:text-[2.5rem]"
            >
              {t(lang, 'loginTitle')}
            </h1>
            <p className="mt-3 text-base text-slate-500 sm:text-lg lg:text-xl">
              {t(lang, 'loginHelp')}
            </p>
            <button
              id="login-cta-google"
              type="button"
              onClick={signIn}
              disabled={busy}
              aria-busy={busy}
              className="mt-8 flex h-12 w-full items-center justify-center gap-3 rounded-2xl border-2 border-[var(--site-navy)] bg-white px-4 text-[15px] font-bold text-[var(--site-navy)] shadow-sm transition-colors hover:bg-slate-50 disabled:opacity-60 lg:h-14"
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
              className="mt-3 flex h-12 w-full items-center justify-center rounded-2xl border border-white/10 bg-[var(--site-navy)] px-4 text-[15px] font-bold text-white transition-opacity hover:opacity-90 lg:h-14"
            >
              {t(lang, 'loginGuest')}
            </Link>
            <p id="login-guest-note" className="mt-3 text-center text-sm text-slate-500 sm:text-base">
              {t(lang, 'loginGuestNote')}
            </p>
            <p
              id="login-trust"
              className="mt-8 border-t border-slate-200 pt-6 text-center text-sm text-slate-500 sm:text-base"
            >
              {t(lang, 'loginTrust')}
            </p>
          </div>
        </section>

        <aside
          id="login-panel"
          aria-labelledby="login-panel-title"
          className={'flex items-center px-6 py-10 text-white sm:px-8 lg:px-10 lg:py-16 xl:px-16 ' +
            (accessFirst ? 'lg:order-2' : 'lg:order-1') + (ocean ? ' bg-blue-900' : ' bg-[var(--site-navy)]')}
        >
          <div className="mx-auto w-full max-w-[38rem]">
            <p
              id="login-panel-title"
              className="font-display text-[28px] font-extrabold leading-[1.1] tracking-tight sm:text-4xl lg:text-[3.5rem]"
            >
              {t(lang, 'loginPanelTitle')}
            </p>
            <p className="mt-3 text-base text-slate-300 sm:text-lg lg:text-xl">
              {t(lang, 'loginPanelLead')}
            </p>
            <ul className="mt-6 lg:mt-10">
              {benefits.map(({ key, dot }) => (
                <li
                  key={key}
                  className="flex items-center justify-between gap-4 border-b border-white/10 py-3.5 lg:py-3"
                >
                  <span className="text-base font-bold text-white sm:text-lg">{t(lang, key)}</span>
                  <HintDots active={dot} />
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </main>
      <ResultFooter lang={lang} />
    </div>
  );
}
