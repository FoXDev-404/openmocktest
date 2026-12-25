'use client';

import { useState, useTransition } from 'react';
import { useConfirmDialog } from '@/components/ConfirmDialog';
import { FormFeedback, type FeedbackTone } from '@/components/FormFeedback';
import { RichText } from '@/components/RichText';
import {
  CalendarStatusCue,
  calendarDaySurfaceClass,
  type CalendarDayStatus,
} from '@/components/status/StatusIndicators';
import { DAILY_QUIZ_SUBJECTS } from '@/lib/daily-quiz-schedule';
import { adminCatalogCopy, faqReviewCopy, quizCalendarCopy } from '@/lib/i18n';
import { batchSize, type QuizAction } from '@/lib/quiz-calendar';
import type { Lang } from '@/types/domain';
import { readQuizCalendar, writeQuizCalendar } from './quiz-actions';

type Calendar = NonNullable<Awaited<ReturnType<typeof readQuizCalendar>>>;
const btn = 'min-h-10 rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold hover:bg-blue-50 disabled:opacity-40';

export function QuizCalendar({ lang }: { lang: Lang }) {
  const c = quizCalendarCopy[lang], r = faqReviewCopy[lang];
  const [data, setData] = useState<Calendar>();
  const [keys, setKeys] = useState<string[]>([]);
  const [checked, setChecked] = useState(false);
  const [reason, setReason] = useState('');
  const [feedback, setFeedback] = useState<{ tone: FeedbackTone; message: string } | null>(null);
  const [busy, start] = useTransition();
  const { confirm, dialog: confirmDialog } = useConfirmDialog(lang);
  const editable = data?.allowed.includes('save');
  const dirty = !!data && editable && keys.some((key, i) => key !== (data.picks[i]?.key ?? ''));
  const selected = keys.flatMap(key => data?.choices.filter(row => row.key === key) ?? []);
  function accept(next: Calendar | null) {
    if (!next) { setData(undefined); setFeedback({ tone: 'error', message: r.forbidden }); return; }
    setData(next); setChecked(false); setReason('');
    setKeys(DAILY_QUIZ_SUBJECTS.map((subject, i) => {
      const key = next.picks[i]?.key;
      return next.choices.find(row => row.subject === subject && row.key === key)?.key ??
        next.choices.find(row => row.subject === subject)?.key ?? '';
    }));
  }
  async function load(date?: string, offset = 0) {
    if ((reason || (dirty && data?.expected)) && !(await confirm({ message: adminCatalogCopy[lang].discard, tone: 'danger' }))) return;
    start(async () => {
      setFeedback(null);
      try { accept(await readQuizCalendar({ date, offset })); }
      catch { setFeedback({ tone: 'error', message: r.failed }); }
    });
  }
  function submit(action: QuizAction) {
    if (!data) return;
    start(async () => {
      setFeedback(null);
      try {
        const extra = action === 'save' ? { picks: selected.map(({ key, digest }) => ({ key, digest })) } :
          action === 'return' ? { reason } : {};
        const status = await writeQuizCalendar({ date: data.date, action, expected: data.expected, ...extra });
        if (status !== 'saved') {
          setFeedback({ tone: 'error', message: status === 'conflict' ? c.conflict : r[status] });
          return;
        }
        setFeedback({ tone: 'success', message: c.saved });
        accept(await readQuizCalendar({ date: data.date }));
      } catch { setFeedback({ tone: 'error', message: r.failed }); }
    });
  }
  const label = ({ day, action }: Calendar['days'][number]) => action === 'publish' ? c.scheduled :
    day <= (data?.today ?? '') ? c.past : action ? r.states[action] : c.empty;
  const dayStatus = ({ day, action }: Calendar['days'][number]): CalendarDayStatus =>
    action === 'publish' ? 'scheduled' :
    day <= (data?.today ?? '') ? 'past' :
    action ? 'pending' : 'empty';
  const active = data?.days.find(row => row.day === data.date);
  return <section id="quiz-calendar" className="site-card min-w-0 space-y-4 p-4 sm:p-6" aria-busy={busy}>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-xl font-extrabold">{c.title}</h2>
      <button disabled={busy} className={btn} onClick={() => void load(data?.date)}>{data ? c.refresh : c.open}</button>
    </div>
    <p className="text-sm text-slate-600">{c.hint}</p>
    {data && active && <fieldset disabled={busy} className="min-w-0 space-y-4">
      <div className="flex flex-wrap items-center gap-3 text-sm font-bold">
        <label>{c.date} <input type="date" className={btn} value={data.date} min="2000-01-01" max="2099-12-31"
          onChange={e => { if (e.target.value && e.target.validity.valid) void load(e.target.value); }} /></label>
        <span className="rounded-lg bg-blue-50 px-3 py-2 text-blue-800">{label(active)}</span>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-xs">
        {c.weekdays.map(day => <strong key={day} className="py-2">{day}</strong>)}
        {data.days.map((row, i) => {
          const status = dayStatus(row);
          const dayLabel = row.day === data.today ? c.today : label(row);
          return <button key={row.day} type="button" aria-label={row.day + ' ' + label(row)}
            style={i ? undefined : { gridColumnStart: new Date(row.day).getUTCDay() + 1 }}
            aria-pressed={row.day === data.date} aria-current={row.day === data.today ? 'date' : undefined}
            onClick={() => void load(row.day)}
            className={calendarDaySurfaceClass(status, row.day === data.date)}>
            <span>{Number(row.day.slice(-2))}</span>
            <CalendarStatusCue status={status} label={dayLabel} />
          </button>;
        })}
      </div>
      {data.reason && <p className="break-words text-sm">{r.reason} · {data.reason}</p>}
      {data.stale && <p role="alert" className="text-amber-900">{c.conflict}</p>}
      {editable && <div className="flex flex-wrap gap-2">
        <button className={btn} disabled={!data.offset} onClick={() => void load(data.date, data.offset - batchSize)}>{c.previous}</button>
        <button className={btn} disabled={!data.more} onClick={() => void load(data.date, data.offset + batchSize)}>{c.next}</button>
      </div>}
      {(active.action !== 'publish' && (editable || selected.length > 0)) && <p className="text-sm text-slate-600">{c.preview}</p>}
      {(editable || selected.length > 0) && DAILY_QUIZ_SUBJECTS.map((subject, i) => {
        const row = selected.find(item => item.subject === subject);
        return <article key={subject} className="min-w-0 space-y-3 rounded-xl border p-3">
          <h3 className="font-bold">{i + 1}. {c[subject]}</h3>
          {editable && <select className={btn + ' w-full'} aria-label={c[subject]} value={keys[i]}
            onChange={e => { setFeedback(null); setKeys(keys.map((key, index) => index === i ? e.target.value : key)); }}>
            <option disabled value="">{c.select}</option>
            {data.choices.filter(item => item.subject === subject).map(item =>
              <option key={item.key} value={item.key}>{item.key}</option>)}
          </select>}
          {!row ? <p>{c.none}</p> : <div className="grid gap-4 text-sm lg:grid-cols-2">
            {(['en','hi'] as const).map(locale => <div key={locale} lang={locale} className="min-w-0 space-y-2 [overflow-wrap:anywhere]">
              <RichText html={row[locale].text} questionProse />
              <ol className="list-[upper-alpha] pl-6">{row[locale].options.map((option, j) =>
                <li key={j} className={j === row.answer ? 'font-bold text-emerald-700' : ''}>{option}</li>)}</ol>
              <strong>{quizCalendarCopy[locale].answer} · {'ABCD'[row.answer]}</strong>
              <RichText html={row[locale].explanation} />
            </div>)}
          </div>}
        </article>;
      })}
      {data.allowed.includes('approve') && <>
        <label className="block text-sm font-bold"><input type="checkbox" checked={checked} onChange={e => setChecked(e.target.checked)} /> {c.reviewed}</label>
        <label className="block text-sm font-bold">{r.reason}
          <textarea className="mt-1 block w-full rounded-xl border p-3" maxLength={500} value={reason} onChange={e => setReason(e.target.value)} />
        </label>
      </>}
      <div className="flex flex-wrap gap-2">{data.allowed.map(action =>
        <button className={btn} key={action} onClick={() => submit(action)}
          disabled={action === 'return' ? !reason.trim() : selected.length !== 3 ||
            (action === 'save' ? !dirty && !data.stale && active.action !== 'return' :
              dirty || data.stale || (action === 'approve' && !checked))}>{r.actions[action]}</button>)}</div>
    </fieldset>}
    <FormFeedback tone={feedback?.tone} message={feedback?.message} className="font-bold" />
    {confirmDialog}
  </section>;
}
