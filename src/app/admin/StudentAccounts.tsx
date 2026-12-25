'use client';

import { useState, useTransition } from 'react';
import { FormFeedback } from '@/components/FormFeedback';
import { studentCopy } from '@/lib/i18n';
import type { AccountResult } from '@/server/student-accounts';
import type { Lang } from '@/types/domain';
import { manageStudent } from './actions';

const button = 'min-h-11 rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold hover:bg-blue-50 disabled:opacity-50';
const primary = 'min-h-11 rounded-xl bg-blue-700 px-4 py-2 text-sm font-bold text-white hover:bg-blue-800 disabled:opacity-50';
const field = 'block w-full min-w-0 rounded-xl border border-slate-300 bg-white px-3 py-2 text-base text-slate-900';

export function StudentAccounts({ lang }: { lang: Lang }) {
  const c = studentCopy[lang];
  const [pending, start] = useTransition();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState({ query: '', page: 0 });
  const [result, setResult] = useState<AccountResult>();
  const [message, setMessage] = useState<'error' | 'stale' | 'unchanged' | 'saved'>();
  const date = (at: Date) => at.toLocaleString(lang === 'hi' ? 'hi-IN' : 'en-IN', {
    timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short',
  }) + ' IST';
  function run(input: { mode: 'list' | 'view' | 'save' } & Record<string, unknown>) {
    setMessage(undefined);
    start(async () => {
      const response = await manageStudent(input).catch(() => ({ mode: 'error' as const }));
      if (response.mode === 'error') setResult(undefined);
      if (response.mode === 'list' || response.mode === 'view') {
        setResult(response);
        if (input.mode === 'save') setMessage('saved');
      } else setMessage(response.mode);
    });
  }
  function list(search: string, page: number) {
    setQuery(search);
    setFilter({ query: search, page });
    run({ mode: 'list', query: search, page });
  }
  const detail = result?.mode === 'view' ? result : undefined;
  const student = detail?.student;
  return <section id="students" aria-busy={pending} className="site-card min-w-0 scroll-mt-24 space-y-4 break-words p-4 sm:p-6">
    <h2 className="text-xl font-extrabold">{c.title}</h2>
    <fieldset disabled={pending} className="min-w-0 space-y-4">
      {!detail && <form className="flex flex-wrap items-end gap-2" onSubmit={e => {
        e.preventDefault(); list(query.trim(), 0);
      }}>
        <label className="min-w-0 flex-auto text-sm font-semibold">{c.lookup}
          <input type="search" maxLength={254} className={field} value={query} onChange={e => setQuery(e.target.value)} />
        </label>
        <button className={primary}>{query.trim() ? c.search : c.browse}</button>
      </form>}
      {result?.mode === 'list' && <>
        {!result.rows.length && <p>{c.empty}</p>}
        <ul className="divide-y">{result.rows.map(row => <li key={row.id}>
          <button className="flex min-h-11 w-full flex-wrap items-center justify-between gap-2 py-3 text-left hover:bg-blue-50"
            onClick={() => run({ mode: 'view', id: row.id })}>
            <strong className="min-w-0 text-blue-700">{row.name || c.unnamed}</strong>
            <span className="text-sm">{c.joined} · {date(row.joined)}</span>
          </button>
        </li>)}</ul>
        {(filter.page > 0 || result.more) && <div className="flex flex-wrap items-center gap-3">
          <button className={button} disabled={!filter.page} onClick={() => list(filter.query, filter.page - 1)}>{c.previous}</button>
          {c.page} {filter.page + 1}
          <button className={button} disabled={!result.more} onClick={() => list(filter.query, filter.page + 1)}>{c.next}</button>
        </div>}
      </>}
      {detail && student && <>
        <button className={button} onClick={() => list(filter.query, filter.page)}>{c.back}</button>
        <div className="space-y-1 text-sm">
          <h3 className="text-lg font-bold">{student.email || student.name || c.unnamed}</h3>
          <p>{c.joined} · {date(student.joined)}</p>
          {student.target && <p>{c.target} · {student.target}</p>}
        </div>
        {detail.editable ? <form key={JSON.stringify([student.id, student.name, student.lang])}
          className="space-y-3" onSubmit={e => {
            e.preventDefault();
            const values = new FormData(e.currentTarget);
            run({ mode: 'save', id: student.id, previousName: student.name, previousLang: student.lang,
              name: values.get('name') || null, lang: values.get('lang') });
          }}>
          <div className="grid gap-3 text-sm font-semibold sm:grid-cols-2">
            <label>{c.name}<input className={field} name="name" maxLength={80} defaultValue={student.name ?? ''}
              required={!!student.name} pattern=".*\S.*" /></label>
            <label>{c.lang}<select className={field} name="lang" defaultValue={student.lang}>
              <option value="en">{c.en}</option><option value="hi">{c.hi}</option>
            </select></label>
          </div>
          <p className="text-xs">{c.notice}</p>
          <button className={primary} disabled={message === 'stale'}>{c.save}</button>
        </form> : <div><p>{c.name} · {student.name || c.unnamed}</p><p>{c.lang} · {c[student.lang]}</p></div>}
      </>}
      <FormFeedback
        tone={
          pending
            ? 'info'
            : message === 'saved'
              ? 'success'
              : message === 'error' || message === 'stale'
                ? 'error'
                : 'info'
        }
        message={pending ? c.pending : message ? c[message] : ''}
      />
      {message === 'stale' && student && <button className={button} onClick={() => run({ mode: 'view', id: student.id })}>{c.reload}</button>}
      {detail && <div className="grid gap-5 border-t pt-4 sm:grid-cols-2">
        <div><h3 className="font-bold">{c.recent}</h3>
          {!detail.attempts.length && <p>{c.none}</p>}
          <ul className="divide-y text-sm">{detail.attempts.map((row, i) => <li className="py-2" key={i}>
            <strong>{row[lang]}</strong><p>{date(row.at)} · {c.score} {Number(row.score)}</p>
          </li>)}</ul>
        </div>
        <div><h3 className="font-bold">{c.log}</h3>
          {!detail.changes.length && <p>{c.none}</p>}
          <ul className="divide-y text-sm">{detail.changes.map((row, i) => <li className="py-2" key={i}>
            <strong>{[row.name && c.name, row.lang && c.lang].filter(Boolean).join(' · ')}</strong>
            <p>{row.by || c.unknown}</p><p>{date(row.at)}</p>
          </li>)}</ul>
        </div>
      </div>}
    </fieldset>
  </section>;
}
