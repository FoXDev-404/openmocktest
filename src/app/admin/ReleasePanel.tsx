'use client';

import { useCallback, useEffect, useState, useTransition } from 'react';
import { useConfirmDialog } from '@/components/ConfirmDialog';
import { FormFeedback } from '@/components/FormFeedback';
import { faqReviewCopy } from '@/lib/i18n';
import type { ReleaseStatus } from '@/server/releases';
import type { Lang } from '@/types/domain';
import { getReleases, manageRelease } from './actions';

export function ReleasePanel({ lang }: { lang: Lang }) {
  const c = faqReviewCopy[lang];
  const [status, setStatus] = useState<ReleaseStatus>(null);
  const [failed, setFailed] = useState(false);
  const [pending, start] = useTransition();
  const { confirm, dialog: confirmDialog } = useConfirmDialog(lang);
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

  async function request(kind: 'retry' | 'rollback') {
    if (!latest) return;
    if (
      kind === 'rollback' &&
      !(await confirm({
        title: c.rollback,
        message: c.confirmRollback,
        confirmLabel: c.rollback,
        tone: 'danger',
      }))
    ) {
      return;
    }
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
      {failed && <FormFeedback tone="error" message={c.issue} />}
      <div className="flex flex-wrap gap-2">
        <button type="button" className={button} disabled={pending} onClick={refresh}>{c.refresh}</button>
        {status?.manage && latest?.state === 'failed' && (
          <button type="button" className={button} disabled={pending} onClick={() => void request('retry')}>{c.retry}</button>
        )}
        {status?.manage && latest && !active && (
          <button type="button" className={button} disabled={pending} onClick={() => void request('rollback')}>{c.rollback}</button>
        )}
      </div>
      {confirmDialog}
    </section>
  );
}
