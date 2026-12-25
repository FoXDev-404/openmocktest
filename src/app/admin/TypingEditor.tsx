'use client';

import { useState, useTransition } from 'react';
import { useConfirmDialog } from '@/components/ConfirmDialog';
import { FormFeedback, type FeedbackTone } from '@/components/FormFeedback';
import { FormField } from '@/components/FormField';
import { adminCatalogCopy, faqReviewCopy, formErrorCopy, pageCopy, typingEditorCopy } from '@/lib/i18n';
import { typingCharacters } from '@/lib/practice';
import { passageFields, type PassageCommand, type PassageFields } from '@/lib/typing-editor';
import type { Lang } from '@/types/domain';
import { readPassage, writePassage } from './typing-actions';

type Workspace = NonNullable<Awaited<ReturnType<typeof readPassage>>>;
const button = 'min-h-11 rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold hover:bg-blue-50 disabled:opacity-40';
const blank: PassageFields = { text: '', difficulty: 1 };

export function TypingEditor({ lang }: { lang: Lang }) {
  const c = typingEditorCopy[lang], a = adminCatalogCopy[lang], r = faqReviewCopy[lang], p = pageCopy[lang], errCopy = formErrorCopy[lang];
  const [workspace, setWorkspace] = useState<Workspace>();
  const [value, setValue] = useState(blank);
  const [reason, setReason] = useState('');
  const [submittedInvalid, setSubmittedInvalid] = useState(false);
  const [reasonInvalid, setReasonInvalid] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: FeedbackTone; message: string } | null>(null);
  const [busy, start] = useTransition();
  const { confirm, dialog: confirmDialog } = useConfirmDialog(lang);
  const latest = workspace?.history[0];
  const initial = latest?.passage ?? workspace?.live ?? blank;
  const dirty = initial.text !== value.text || initial.difficulty !== value.difficulty;
  const editable = workspace?.allowed.includes('save');
  const parsed = passageFields.safeParse(value);
  const text = parsed.data?.text ?? value.text.trim();
  const textError = editable && (dirty || submittedInvalid) && !parsed.success ? c.invalid : undefined;
  const reasonError = reasonInvalid && !reason.trim() ? errCopy.reason : undefined;
  const firstErrorField = textError ? 'text' : reasonError ? 'reason' : null;

  function accept(next: Workspace | null) {
    setWorkspace(next ?? undefined);
    setReason('');
    setSubmittedInvalid(false);
    setReasonInvalid(false);
    const item = next?.history[0]?.passage ?? next?.live ?? blank;
    setValue({ text: item.text, difficulty: item.difficulty === 2 || item.difficulty === 3 ? item.difficulty : 1 });
    if (!next) setFeedback({ tone: 'error', message: r.forbidden });
  }
  async function open(language: Lang) {
    if ((dirty || reason) && !(await confirm({ message: a.discard, tone: 'danger' }))) return;
    start(async () => {
      setFeedback(null);
      try { accept(await readPassage(language)); }
      catch { setFeedback({ tone: 'error', message: r.failed }); }
    });
  }
  function submit(action: PassageCommand['action']) {
    if (!workspace) return;
    if (action === 'save' && !parsed.success) {
      setSubmittedInvalid(true);
      setFeedback({ tone: 'error', message: c.invalid });
      return;
    }
    if (action === 'return' && !reason.trim()) {
      setReasonInvalid(true);
      setFeedback({ tone: 'error', message: errCopy.reason });
      return;
    }
    start(async () => {
      setFeedback(null);
      try {
        const extra = action === 'save' ? { passage: value } : action === 'return' ? { reason } : {};
        const status = await writePassage({ action, expected: latest?.id ?? null, lang: workspace.lang, ...extra });
        if (status === 'conflict' || status === 'forbidden' || status === 'invalid') {
          if (status === 'invalid') {
            if (action === 'return') setReasonInvalid(true);
            else setSubmittedInvalid(true);
          }
          setFeedback({
            tone: 'error',
            message: status === 'conflict' ? p.conflict : status === 'invalid' ? c.invalid : r.forbidden,
          });
          return;
        }
        setSubmittedInvalid(false);
        setReasonInvalid(false);
        setFeedback({ tone: 'success', message: status === 'saved' ? a.saved : c[status] });
        accept(await readPassage(workspace.lang));
      } catch { setFeedback({ tone: 'error', message: r.failed }); }
    });
  }
  return <section id="typing-editor" aria-busy={busy} className="site-card min-w-0 space-y-4 p-4 sm:p-6">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-xl font-extrabold">{c.title}</h2>
      <button className={button} disabled={busy} onClick={() => void open(workspace?.lang ?? 'en')}>
        {workspace ? r.refresh : c.open}
      </button>
    </div>
    <p className="text-sm text-slate-600">{c.hint}</p>
    {workspace && <fieldset disabled={busy} className="min-w-0 space-y-4">
      <div className="flex flex-wrap items-center gap-3 text-sm font-bold">
        <FormField label={c.lang} className="flex items-center gap-2" labelClassName="inline">
          {(controlProps) => (
            <select {...controlProps} className={button} value={workspace.lang}
              onChange={event => void open(event.target.value === 'hi' ? 'hi' : 'en')}>
              <option value="en">{c.en}</option><option value="hi">{c.hi}</option>
            </select>
          )}
        </FormField>
        <FormField label={c.difficulty} className="flex items-center gap-2" labelClassName="inline">
          {(controlProps) => (
            <select {...controlProps} className={button} disabled={!editable} value={value.difficulty}
              onChange={event => { setFeedback(null); setValue({ ...value, difficulty: event.target.value === '3' ? 3 : event.target.value === '2' ? 2 : 1 }); }}>
              {c.levels.map((level, i) => <option key={level} value={i + 1}>{level}</option>)}
            </select>
          )}
        </FormField>
        <strong className="rounded-lg bg-slate-100 px-3 py-2">{latest ? r.version + ' ' + latest.sequence + ' · ' +
          (latest.action === 'publish' ? a.live : r.states[latest.action]) : workspace.live ? a.live : r.waiting}</strong>
      </div>
      {latest?.reason && <p className="break-words">{r.reason} · {latest.reason}</p>}
      <div className="grid min-w-0 gap-4 lg:grid-cols-2">
        {editable && (
          <FormField
            label={c.text}
            required
            error={textError}
            alert={firstErrorField === 'text'}
            className="min-w-0"
            labelClassName="text-sm font-bold"
          >
            {(controlProps) => (
              <textarea
                {...controlProps}
                lang={workspace.lang}
                className="site-field mt-2 block w-full p-4 text-base font-normal leading-7"
                rows={7}
                maxLength={2000}
                required
                value={value.text}
                onChange={event => { setFeedback(null); setSubmittedInvalid(false); setValue({ ...value, text: event.target.value }); }}
              />
            )}
          </FormField>
        )}
        <div className="min-w-0 text-sm">
          <h3 className="mb-2 font-bold">{r.preview}</h3>
          <p lang={workspace.lang} className="whitespace-pre-wrap break-words rounded-2xl border border-slate-200 bg-slate-50 p-4 font-mono text-[15px] leading-[1.8]">{text || c.empty}</p>
          <p className="mt-2 text-slate-600">{text ? text.split(/\s+/u).length : 0} {c.words} · {typingCharacters(text).length} {c.characters} · {value.text.length}/2000</p>
        </div>
        {!editable && <div className="min-w-0 text-sm">
          <h3 className="mb-2 font-bold">{c.live}</h3>
          <p lang={workspace.lang} className="whitespace-pre-wrap break-words rounded-2xl border p-4 leading-7">{workspace.live?.text ?? c.empty}</p>
        </div>}
      </div>
      {workspace.allowed.includes('return') && (
        <FormField
          label={r.reason}
          required
          error={reasonError}
          alert={firstErrorField === 'reason'}
          labelClassName="text-sm font-bold"
        >
          {(controlProps) => (
            <textarea
              {...controlProps}
              className="mt-1 block w-full rounded-xl border p-3"
              maxLength={500}
              value={reason}
              onChange={e => { setReason(e.target.value); setReasonInvalid(false); }}
            />
          )}
        </FormField>
      )}
      <div className="flex flex-wrap gap-2">
        {workspace.allowed.map(action => <button key={action} className={button} onClick={() => submit(action)}
          disabled={action === 'return' ? !reason.trim() : !parsed.success ||
            (action === 'save' ? !dirty && latest?.action !== 'return' : dirty)}>{r.actions[action]}</button>)}
      </div>
      {workspace.history.length > 0 && <details>
        <summary className="cursor-pointer text-sm font-bold">{r.history}</summary>
        {workspace.history.map(row => <div key={row.id} className="flex flex-wrap items-center justify-between gap-2 border-b py-2 text-sm">
          <span>{row.sequence} · {row.action === 'publish' ? a.live : r.states[row.action]} · {new Date(row.at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}</span>
          {editable && <button className={button} onClick={async () => {
            if (dirty && !(await confirm({ message: a.discard, tone: 'danger' }))) return;
            setValue(row.passage); setFeedback(null);
          }}>{p.restore}</button>}
        </div>)}
      </details>}
    </fieldset>}
    <FormFeedback tone={feedback?.tone} message={feedback?.message} className="font-bold" />
    {confirmDialog}
  </section>;
}
