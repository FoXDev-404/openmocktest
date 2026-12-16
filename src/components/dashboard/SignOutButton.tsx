'use client';
import { useState } from 'react';
import { LogOut } from 'lucide-react';
import { ROUTES } from '@/config/routes';
import { dashboardCopy } from '@/lib/i18n';
import { browserClient } from '@/lib/supabase/client';
import type { Lang } from '@/types/domain';

type Props = { lang: Lang; compact?: boolean };

export function SignOutButton({ lang, compact = false }: Props) {
  const c = dashboardCopy[lang];
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  async function signOut() {
    setBusy(true);
    setFailed(false);
    try {
      const { error } = await browserClient().auth.signOut();
      if (error) {
        setFailed(true);
        setBusy(false);
        return;
      }
      window.location.assign(ROUTES.home);
    } catch {
      setFailed(true);
      setBusy(false);
    }
  }
  if (compact) {
    return (
      <div className="flex shrink-0 flex-col items-end gap-1">
        <button
          type="button"
          onClick={() => void signOut()}
          disabled={busy}
          aria-label={c.logOut}
          title={c.logOut}
          className="inline-grid h-11 w-11 place-items-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-60"
        >
          <LogOut className="h-5 w-5" aria-hidden />
        </button>
        {failed && (
          <p role="alert" className="max-w-[15rem] text-right text-xs font-semibold text-rose-700">
            {c.error}
          </p>
        )}
      </div>
    );
  }
  return (
    <div className="pt-1">
      <button
        type="button"
        onClick={() => void signOut()}
        disabled={busy}
        className="flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3 text-sm font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-60"
      >
        <LogOut className="h-4 w-4 shrink-0" aria-hidden />
        {busy ? c.signingOut : c.logOut}
      </button>
      {failed && (
        <p role="alert" className="mt-1 text-xs font-semibold text-rose-700">
          {c.error}
        </p>
      )}
    </div>
  );
}
