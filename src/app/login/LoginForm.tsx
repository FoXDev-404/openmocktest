'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ResultFooter } from '@/components/ResultFooter';
import { ResultHeader } from '@/components/ResultHeader';
import { ROUTES } from '@/config/routes';
import { t } from '@/lib/i18n';
import { browserClient } from '@/lib/supabase/client';
import type { Lang } from '@/types/domain';

export function LoginForm({ next, callbackFailed }: { next: string; callbackFailed: boolean }) {
  const [lang, setLang] = useState<Lang>('en');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(callbackFailed);

  async function signIn() {
    setBusy(true);
    setFailed(false);
    try {
      const callback = new URL(ROUTES.authCallback, window.location.origin);
      callback.searchParams.set('next', next);
      const { error } = await browserClient().auth.signInWithOAuth({
        provider: 'google', options: { redirectTo: callback.href },
      });
      if (error) throw error;
    } catch {
      setFailed(true);
      setBusy(false);
    }
  }

  return (
    <div lang={lang} className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <ResultHeader lang={lang} onLanguageChange={setLang} signInHref="#sign-in" />
      <main className="mx-auto w-full max-w-lg flex-1 px-4 py-12 sm:px-6 sm:py-16">
        <section id="sign-in" aria-labelledby="login-title" className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
          <div className="h-1.5 bg-gradient-to-r from-[#0F2544] via-[#1D4ED8] to-[#F59E0B]" />
          <div className="p-5 sm:p-6 lg:p-7 border-b border-slate-200 bg-gradient-to-br from-white via-blue-50/30 to-slate-50">
            <h1 id="login-title" className="text-2xl font-extrabold text-[#0F2544]">{t(lang, 'navSignIn')}</h1>
            <p className="mt-2 text-sm text-slate-600">{t(lang, 'loginHelp')}</p>
          </div>
          <div className="p-5 sm:p-6 lg:p-7 space-y-3">
            <button type="button" onClick={signIn} disabled={busy} className="w-full px-4 py-3 rounded-xl bg-[#1D4ED8] hover:bg-blue-600 text-white font-bold disabled:opacity-60">
              {t(lang, busy ? 'loginBusy' : 'loginGoogle')}
            </button>
            {failed && <p role="alert" className="text-sm text-rose-700">{t(lang, 'loginError')}</p>}
            <Link href={ROUTES.home} className="block py-2 text-center text-sm font-semibold text-[#1D4ED8] hover:underline">{t(lang, 'loginGuest')}</Link>
          </div>
        </section>
      </main>
      <ResultFooter lang={lang} />
    </div>
  );
}
