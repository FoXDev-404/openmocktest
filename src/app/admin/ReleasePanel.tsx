'use client';

import { useCallback, useEffect, useState, useTransition } from 'react';
import { faqReviewCopy } from '@/lib/i18n';
import type { ReleaseStatus } from '@/server/releases';
import type { Lang } from '@/types/domain';
import { getReleases, manageRelease } from './actions';

export function ReleasePanel({ lang }: { lang: Lang }) {
  const c = faqReviewCopy[lang];
  const [status, setStatus] = useState<ReleaseStatus>(null);
  const [failed, setFailed] = useState(false);
  const [pending, start] = useTransition();
  const latest = status?.rows[0];
  const active = latest && ['queued', 'building', 'deploying'].includes(latest.state);

  const refresh = useCallback(async () => {
    try {
      setStatus(await getReleases());
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);
  useEffect(() => { void refresh(); }, [refresh]);
  useEffect(() => {
    if (!active) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) void refresh();
    }, 10000);
    return () => window.clearInterval(timer);
  }, [active, refresh]);

  function request(kind: 'retry' | 'rollback') {
    if (!latest || (kind === 'rollback' && !window.confirm(c.confirmRollback))) return;
    start(async () => {
      try {
        const accepted = await manageRelease({ kind, expected: latest.id });
        await refresh();
        if (!accepted) setFailed(true);
      } catch {
        setFailed(true);
      }
    });
  }
  if (!latest && !failed) return null;
  const button = 'min-h-11 rounded-xl border border-slate-300 px-3 text-sm font-semibold disabled:opacity-50';
  return (
    <section className="space-y-2 rounded-xl bg-slate-50 p-4" aria-label={c.releases}>
      <h3 className="font-bold">{c.releases}</h3>
      <div aria-live="polite" className="space-y-1 text-sm">
        {status?.rows.slice(0, 3).map(row => (
          <p key={row.id}>
            #{row.id} · {c.kinds[row.kind]} · {row.version ? c.version + ' ' + row.version : c.original}
            {' · '}<strong>{row.failure ? c.failures[row.failure] : c.stages[row.state]}</strong>
          </p>
        ))}
      </div>
      {failed && <p role="alert" className="text-sm text-rose-700">{c.issue}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="button" className={button} disabled={pending} onClick={refresh}>{c.refresh}</button>
        {status?.manage && latest?.state === 'failed' && (
          <button type="button" className={button} disabled={pending} onClick={() => request('retry')}>{c.retry}</button>
        )}
        {status?.manage && latest && !active && (
          <button type="button" className={button} disabled={pending} onClick={() => request('rollback')}>{c.rollback}</button>
        )}
      </div>
    </section>
  );
}
