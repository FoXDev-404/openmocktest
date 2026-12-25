'use client';

import { useEffect, useState } from 'react';
import { Download, RefreshCw } from 'lucide-react';
import { DataTable } from '@/components/AccessibleTable';
import { analyticsCopy } from '@/lib/i18n';
import { dailyCsv, ranges, type RangeDays } from '@/lib/admin-analytics';
import type { Analytics } from '@/server/admin-analytics';
import type { Lang } from '@/types/domain';
import { loadAnalytics } from './actions';

const metrics = ['attempts', 'students', 'registrations'] as const;
const control = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold hover:bg-blue-50 disabled:opacity-50';
const number = (n: number) => n.toLocaleString('en-IN');

export function UsageAnalytics({ lang }: { lang: Lang }) {
  const c = analyticsCopy[lang];
  const [days, setDays] = useState<RangeDays>(7);
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<Analytics | null>();
  const [metric, setMetric] = useState<typeof metrics[number]>('attempts');
  const [highlight, setHighlight] = useState<number>();
  const date = new Intl.DateTimeFormat(lang === 'hi' ? 'hi-IN' : 'en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' });
  const formatDay = (day: string) => date.format(new Date(day));
  const data = result?.days === days ? result : undefined;
  const peak = Math.max(0, ...data?.daily.map(row => row[metric]) ?? []);
  const selected = data?.daily[highlight ?? days - 1];
  useEffect(() => {
    let current = true;
    loadAnalytics(days).then(value => { if (current) setResult(value); })
      .catch(() => { if (current) setResult(null); });
    return () => { current = false; };
  }, [days, revision]);
  const loading = result === undefined;
  return <section id="analytics" aria-busy={loading} className="site-card min-w-0 scroll-mt-24 space-y-5 p-4 sm:p-6">
    <div className="flex flex-wrap items-center gap-2">
      <h2 className="mr-auto text-xl font-extrabold">{c.title}</h2>
      <button type="button" className={control} disabled={loading} onClick={() => {
        setResult(undefined); setRevision(n => n + 1);
      }}><RefreshCw size={15} aria-hidden />{c.refresh}</button>
    </div>
    {loading && <p role="status" className="text-sm text-slate-600">{c.loading}</p>}
    {result === null && <p role="alert" className="text-sm text-rose-700">{c.failed}</p>}
    {data && <>
      <dl className="grid gap-3 sm:grid-cols-3">
        {(['accounts', 'lifetime', 'guests'] as const).map(key => <div key={key} className="rounded-2xl border p-4">
          <dt className="text-sm font-semibold text-slate-600">{c[key]}</dt>
          <dd className="mt-1 text-2xl font-extrabold tabular-nums">{number(data[key])}</dd>
          {key === 'guests' && <dd className="text-xs font-medium text-slate-600">{c.hours}</dd>}
        </div>)}
      </dl>
      <p className="text-xs leading-5 text-slate-600">{c.scope} {c.note}</p>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
        <div>
          <h3 className="text-lg font-bold">{c.trend}</h3>
          <p className="text-xs text-slate-600">{formatDay(data.first)} – {formatDay(data.today)} · IST · {c.today}</p>
        </div>
        <div role="group" aria-label={c.range} className="flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1">
          {ranges.map(n => <button type="button" key={n} aria-pressed={n === days}
            className={'min-h-10 rounded-lg px-3 text-sm font-bold ' + (n === days ? 'bg-blue-700 text-white' : 'text-slate-600')}
            onClick={() => { if (n !== days) { setHighlight(undefined); setResult(undefined); setDays(n); } }}>{n} {c.days}</button>)}
        </div>
      </div>
      <div role="group" aria-label={c.metric} className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {metrics.map(key => <button key={key} type="button" aria-pressed={metric === key} onClick={() => setMetric(key)}
          className={'flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left sm:block ' +
            (key === metric ? 'border-blue-600 bg-blue-50 text-blue-800' : 'border-slate-200')}>
          <span className="block text-sm font-semibold">{c[key]}</span>
          <strong className="text-xl tabular-nums">{number(key === 'students' ? data.active : data[key])}</strong>
        </button>)}
      </div>
      {peak && selected ? <div className="space-y-2">
        <p className="text-sm font-bold">{formatDay(selected.day)} · {c[metric]} · {number(selected[metric])}</p>
        <div aria-hidden="true" className="flex h-32 items-end justify-around border-b border-slate-200">
          {data.daily.map((row, i) => <div key={row.day} className="flex h-full flex-1 items-end justify-center"
            onPointerEnter={() => setHighlight(i)} onClick={() => setHighlight(i)}>
            <div className={'w-4/5 max-w-12 rounded-t ' + (row.day === selected.day ? 'bg-blue-800' : 'bg-blue-500')}
              style={{ height: (row[metric] / peak) * 100 + '%', minHeight: row[metric] ? 2 : 0 }} />
          </div>)}
        </div>
        <input type="range" aria-label={c.date} min={0} max={days - 1} value={highlight ?? days - 1}
          aria-valuetext={formatDay(selected.day) + ' · ' + number(selected[metric])} onChange={e => setHighlight(e.target.valueAsNumber)}
          className="block w-full accent-blue-700" />
        <div className="flex justify-between text-xs text-slate-600"><span>{formatDay(data.first)}</span><span>{formatDay(data.today)}</span></div>
      </div> : <p className="rounded-xl bg-slate-50 p-4 text-sm">{c.none}</p>}
      <details>
        <summary className="cursor-pointer text-sm font-bold text-blue-700">{c.daily}</summary>
        <div className="mt-3 max-h-72 overflow-auto">
          <DataTable caption={c.daily} captionVisuallyHidden className="site-table w-full text-right text-sm">
            <thead><tr><th scope="col">{c.date}</th>{metrics.map(key => <th scope="col" key={key}>{c[key]}</th>)}</tr></thead>
            <tbody>{data.daily.map(row => <tr key={row.day}><th scope="row">{row.day}</th>
              {metrics.map(key => <td key={key}>{number(row[key])}</td>)}</tr>)}</tbody>
          </DataTable>
        </div>
      </details>
      <h3 className="border-t pt-4 text-lg font-bold">{c.byExam}</h3>
      {data.exams.length ? <div className="max-h-80 overflow-auto">
        <DataTable caption={c.byExam} captionVisuallyHidden className="site-table w-full text-right text-sm">
          <thead><tr><th scope="col" className="text-left">{c.exam}</th><th scope="col">{c.attempts}</th><th scope="col">{c.students}</th><th scope="col">{c.accuracy}</th></tr></thead>
          <tbody>{data.exams.map(row => <tr key={row.slug}><th scope="row" className="text-left">{row[lang]}</th>
            <td>{number(row.attempts)}</td><td>{number(row.students)}</td><td>{row.accuracy.toFixed(1)}%</td></tr>)}</tbody>
        </DataTable>
      </div> : <p className="text-sm text-slate-600">{c.empty}</p>}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="text-xs text-slate-600">{c.updated} · {new Date(data.asOf).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST</span>
        <a className={control} download={'usage-' + data.first + '-' + data.today + '.csv'}
          href={'data:text/csv;charset=utf-8,' + encodeURIComponent(dailyCsv(data.daily))}><Download size={15} aria-hidden />{c.csv}</a>
      </div>
    </>}
  </section>;
}
