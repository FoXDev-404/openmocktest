'use client';

import { useState, useTransition } from 'react';
import { FormFeedback, type FeedbackTone } from '@/components/FormFeedback';
import { faqReviewCopy, reportInboxCopy } from '@/lib/i18n';
import { issueTypes, reportStates, type ReportAction } from '@/lib/question-report';
import type { Lang } from '@/types/domain';
import { readReports, updateReport } from './report-actions';

type Inbox = NonNullable<Awaited<ReturnType<typeof readReports>>>;
const control = 'min-h-11 max-w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold hover:bg-blue-50 disabled:opacity-50';
const initial = { state: 'all', issue: 'all', page: 0 };

export function ReportInbox({ lang, open, blocked }: {
  lang: Lang; open: (id: string) => void; blocked: boolean;
}) {
  const c = reportInboxCopy[lang], r = faqReviewCopy[lang];
  const [data, setData] = useState<Inbox>();
  const [filter, setFilter] = useState(initial);
  const [busy, start] = useTransition();
  const [feedback, setFeedback] = useState<{ tone: FeedbackTone; message: string } | null>(null);
  async function refresh(query: typeof initial) {
    const next = await readReports(query);
    setData(next ?? undefined);
    if (!next) setFeedback({ tone: 'error', message: r.forbidden });
    else setFilter(query);
  }
  function load(query: typeof initial) {
    start(async () => {
      setFeedback(null);
      try { await refresh(query); } catch { setFeedback({ tone: 'error', message: r.failed }); }
    });
  }
  function act(item: Inbox['items'][number], action: ReportAction['action'], note: string) {
    if ((action === 'resolved' || action === 'dismissed') && !note.trim()) {
      setFeedback({ tone: 'error', message: c.required });
      return;
    }
    start(async () => {
      setFeedback(null);
      try {
        const status = await updateReport({ id: item.id, revision: item.revision, action, note });
        if (status !== 'saved') {
          setFeedback({
            tone: 'error',
            message: status === 'forbidden' || status === 'invalid' ? r[status] : c[status],
          });
          return;
        }
        setFeedback({ tone: 'success', message: c.saved });
        await refresh({ ...filter, page: 0 });
        if (action === 'correction' && item.questionId) open(item.questionId);
      } catch { setFeedback({ tone: 'error', message: r.failed }); }
    });
  }
  return <section id="question-reports" className="site-card min-w-0 scroll-mt-24 space-y-4 p-4 sm:p-6" aria-busy={busy}>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="text-xl font-extrabold">{c.title}</h2>
      <button className={control} disabled={busy} onClick={() => load(filter)}>{data ? r.refresh : c.load}</button>
    </div>
    <FormFeedback tone={feedback?.tone} message={feedback?.message} />
    {data && <fieldset className="min-w-0 space-y-3" disabled={busy}>
      <div className="flex flex-wrap gap-3 text-sm font-bold">
        <label className="min-w-0">{c.state} <select className={control} value={filter.state}
          onChange={e => load({ ...filter, page: 0, state: e.target.value })}>
          <option value="all">{c.all}</option>
          {reportStates.map(state => <option key={state} value={state}>{c[state]}</option>)}
        </select></label>
        <label className="min-w-0">{c.issue} <select className={control} value={filter.issue}
          onChange={e => load({ ...filter, page: 0, issue: e.target.value })}>
          <option value="all">{c.all}</option>
          {issueTypes.map(issue => <option key={issue}>{issue}</option>)}
        </select></label>
      </div>
      {!data.items.length && <p>{c.empty}</p>}
      {data.items.map(item => {
        const { report, state, questionId } = item;
        const closed = state === 'dismissed' || state === 'resolved';
        return <form key={item.id + item.revision} className="min-w-0 space-y-3 rounded-2xl border p-4 text-sm [overflow-wrap:anywhere]"
          onSubmit={event => {
            event.preventDefault();
            const action = (event.nativeEvent as SubmitEvent).submitter?.getAttribute('value');
            if (action === 'reviewing' || action === 'correction' || action === 'resolved' || action === 'dismissed' || action === 'reopen') {
              act(item, action, String(new FormData(event.currentTarget).get('note') ?? ''));
            }
          }}>
          <div className="flex flex-wrap items-center gap-2">
            <strong className="mr-auto">{report.issueType}</strong>
            <span className="rounded-lg bg-blue-50 px-2 py-1 font-bold text-blue-800">{c[state]}</span>
            <time dateTime={item.createdAt}>{new Date(item.createdAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}</time>
          </div>
          <p className="text-slate-600">{[report.exam, report.paper, report.questionNo && '#' + report.questionNo,
            report.lang.toUpperCase(), report.source].filter(Boolean).join(' · ')}</p>
          {report.details && <blockquote className="rounded-xl bg-slate-50 p-3">{report.details}</blockquote>}
          {!questionId && <p className="text-amber-800">{c.manual}</p>}
          {item.note && <p>{c.note} · {item.note}</p>}
          {data.canManage && !closed && <label className="block font-bold">{c.note}
            <textarea name="note" maxLength={500} rows={2} className="mt-1 block w-full rounded-xl border p-2 font-normal" />
          </label>}
          <div className="flex flex-wrap gap-2">
            {questionId && <button type="button" disabled={blocked} className={control} onClick={() => open(questionId)}>{c.open}</button>}
            {data.canManage && (closed ? <button className={control} value="reopen">{c.reopen}</button> : <>
              {state === 'new' && <button className={control} value="reviewing">{c.start}</button>}
              {questionId && !item.draftId && data.canDraft &&
                <button disabled={blocked} className="site-button min-h-11 rounded-xl px-4 font-bold" value="correction">{c.create}</button>}
              <button className={control} value="resolved">{c.resolve}</button>
              <button className={control} value="dismissed">{c.dismiss}</button>
            </>)}
          </div>
        </form>;
      })}
      <div className="flex gap-2">
        <button className={control} disabled={!filter.page} onClick={() => load({ ...filter, page: filter.page - 1 })}>{c.previous}</button>
        <button className={control} disabled={!data.more} onClick={() => load({ ...filter, page: filter.page + 1 })}>{c.next}</button>
      </div>
    </fieldset>}
  </section>;
}
