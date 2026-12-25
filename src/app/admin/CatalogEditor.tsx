'use client';

import { useState, useTransition } from 'react';
import { Plus, Search } from 'lucide-react';
import { useConfirmDialog } from '@/components/ConfirmDialog';
import { FormFeedback } from '@/components/FormFeedback';
import { adminCatalogCopy, faqReviewCopy } from '@/lib/i18n';
import { catalogEntry, codes, groups, kinds, subjects, type CatalogEntry, type CatalogStatus } from '@/lib/catalog-admin';
import type { CatalogWorkspace } from '@/server/catalog-admin';
import type { Lang } from '@/types/domain';
import { updateCatalog } from './actions';

type Item = CatalogWorkspace['items'][number];
type Kind = CatalogEntry['kind'];
const input = 'mt-1 block w-full rounded-xl border border-slate-300 bg-white p-3 text-sm font-normal text-slate-900 disabled:bg-slate-50';
const button = 'min-h-11 rounded-xl px-4 py-2 text-sm font-bold disabled:opacity-50';
const primary = button + ' bg-[var(--site-brand)] text-white hover:bg-blue-700';
const secondary = button + ' border border-slate-200 hover:bg-slate-50';
const pending = (item: Item) => item.event && !['publish', 'direct'].includes(item.event.action);

export function CatalogEditor({ workspace, lang }: { workspace: CatalogWorkspace; lang: Lang }) {
  const c = adminCatalogCopy[lang];
  const review = faqReviewCopy[lang];
  const [kind, setKind] = useState<Kind>('exam');
  const [query, setQuery] = useState('');
  const [onlyPending, setPending] = useState(false);
  const [selected, select] = useState('');
  const [dirty, setDirty] = useState(false);
  const [status, setStatus] = useState<CatalogStatus>();
  const [busy, start] = useTransition();
  const { confirm, dialog: confirmDialog } = useConfirmDialog(lang);
  const name = (row: CatalogEntry) => lang === 'hi' ? row.nameHi : row.nameEn;
  const exams = workspace.items.flatMap(item => item.live?.kind === 'exam' ? [item.live] : []);
  const examName = (id: string) => exams.find(row => row.id === id);
  const related = (row: CatalogEntry) => {
    if (row.kind === 'exam') return row.slug + (row.isActive ? '' : ' · ' + c.inactive);
    if (row.kind === 'chapter') return c.subjects[row.subjectKey] + ' · ' + row.slug;
    const parent = examName(row.examId);
    return (parent ? name(parent) : '') + ' · ' + row.code;
  };
  const filtered = workspace.items.filter(item => {
    const row = item.entry;
    return row?.kind === kind && (!onlyPending || pending(item)) &&
      [row.nameEn, row.nameHi, related(row)].join(' ').toLowerCase().includes(query.trim().toLowerCase());
  });
  const active = workspace.items.find(item => item.entry?.id === selected);
  const row = active?.entry;
  const creating = !!selected && !row && workspace.editable;
  const actions = active?.allowed ?? (creating ? ['save'] as const : []);
  const writable = workspace.editable && !busy;
  const locked = !!active?.live;
  const missingExam = kind === 'section' && !exams.length;
  async function choose(id: string, tab = kind) {
    if (busy) return;
    if (dirty && !(await confirm({ message: c.discard, tone: 'danger' }))) return;
    if (kind !== tab) setQuery('');
    setKind(tab);
    select(id);
    setDirty(false);
    setStatus(undefined);
  }
  function state(item: Item) {
    const action = item.event?.action;
    if (action === 'direct') return c.direct;
    return action && action !== 'publish' ? review.states[action] : c.live;
  }
  function fields(entry?: CatalogEntry, readonly = false) {
    const disabled = readonly || !writable;
    return <fieldset disabled={disabled} className="grid min-w-0 gap-3 text-sm font-semibold sm:grid-cols-2">
      <label>{c.nameEn}<input className={input} required maxLength={180} name="nameEn" defaultValue={entry?.nameEn} /></label>
      <label>{c.nameHi}<input className={input} required maxLength={180} name="nameHi" defaultValue={entry?.nameHi} /></label>
      {kind !== 'section' && <label>{c.slug}<input name="slug" className={input} required readOnly={locked}
        maxLength={140} pattern="[a-z0-9]+(-[a-z0-9]+)*" defaultValue={entry && 'slug' in entry ? entry.slug : ''} /></label>}
      <label>{c.sortOrder}<input className={input} type="number" min={0} max={1000000} required name="sortOrder" defaultValue={entry?.sortOrder ?? 0} /></label>
      {kind === 'exam' && <>
        <label>{c.groupName}<select className={input} name="groupName" defaultValue={entry?.kind === 'exam' ? entry.groupName : undefined}>
          {groups.map(group => <option value={group} key={group}>{c.groups[group]}</option>)}
        </select></label>
        <label>{c.defaultDurationSec}<input type="number" min={1} max={86400} className={input} required name="defaultDurationSec"
          defaultValue={entry?.kind === 'exam' ? entry.defaultDurationSec : ''} /></label>
        {(['defaultMarksCorrect', 'defaultMarksWrong'] as const).map(key => <label key={key}>{c[key]}
          <input type="number" min={key === 'defaultMarksWrong' ? 0 : 0.01} max={99.99} step="0.01" required className={input}
            name={key} defaultValue={entry?.kind === 'exam' ? entry[key] : ''} /></label>)}
        <label className="flex items-center gap-2"><input type="checkbox" name="isActive" defaultChecked={entry?.kind === 'exam' && entry.isActive} />{c.isActive}</label>
      </>}
      {kind !== 'exam' && <label>{c.subjectKey}<select name="subjectKey" className={input} disabled={locked}
        defaultValue={entry && 'subjectKey' in entry ? entry.subjectKey : undefined}>
        {subjects.map(key => <option key={key} value={key}>{c.subjects[key]}</option>)}
      </select></label>}
      {kind === 'section' && <>
        <label>{c.examId}<select name="examId" className={input} disabled={locked} required defaultValue={entry?.kind === 'section' ? entry.examId : undefined}>
          {exams.map(exam => <option key={exam.id} value={exam.id}>{name(exam)}</option>)}
        </select></label>
        <label>{c.code}<select name="code" className={input} disabled={locked} defaultValue={entry?.kind === 'section' ? entry.code : undefined}>
          {codes.map(code => <option key={code}>{code}</option>)}
        </select></label>
        <label>{c.questionCount}<input name="questionCount" required type="number" min={1} max={1000}
          className={input} defaultValue={entry?.kind === 'section' ? entry.questionCount : ''} /></label>
        {(['topicsEn', 'topicsHi'] as const).map(key => <label key={key} className="sm:col-span-2">{c[key]}
          <textarea name={key} required rows={3} maxLength={5000} className={input} defaultValue={entry?.kind === 'section' ? entry[key] : ''} />
        </label>)}
      </>}
    </fieldset>;
  }
  return <section id="catalog" className="site-card scroll-mt-24 p-5 sm:p-6">
    <h2 className="text-xl font-extrabold">{c.title}</h2>
    <p className="mt-1 text-sm text-slate-600">{c.notice}</p>
    {workspace.build && <p className="mt-2 text-xs font-bold text-blue-700">{c.build} · {review.stages[workspace.build]}</p>}
    <div className="my-4 flex flex-wrap gap-2">
      {kinds.map(tab => <button type="button" key={tab} aria-pressed={tab === kind}
        className={kind === tab ? primary : secondary} onClick={() => void choose('', tab)}>{c[tab]}</button>)}
    </div>
    {kind === 'chapter' && <p className="mb-3 text-sm text-slate-600">{c.shared}</p>}
    <div className="grid gap-5 xl:grid-cols-[15rem_minmax(0,1fr)]">
      <div className="min-w-0">
        <label className="relative block"><Search aria-hidden size={16} className="absolute left-3 top-3.5 text-slate-500" />
          <input className={input + ' pl-9'} type="search" aria-label={c.search} placeholder={c.search}
            value={query} onChange={e => setQuery(e.target.value)} /></label>
        <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={onlyPending}
          onChange={e => setPending(e.target.checked)} />{c.pending}</label>
        {workspace.editable && <button type="button" className={secondary + ' flex w-full items-center justify-center gap-1'}
          disabled={busy || missingExam} onClick={() => void choose(crypto.randomUUID())}><Plus size={16} />{c.add[kind]}</button>}
        <div className="mt-2 max-h-56 space-y-1 overflow-auto xl:max-h-96">
          {!filtered.length && <p className="p-3 text-sm text-slate-500">{missingExam ? c.needsExam : c.empty}</p>}
          {filtered.map(item => item.entry && <button type="button" key={item.entry.id} aria-pressed={item.entry.id === selected}
            onClick={() => void choose(item.entry?.id ?? '')} className="block w-full rounded-xl p-3 text-left text-sm hover:bg-slate-50 aria-pressed:bg-blue-50 [overflow-wrap:anywhere]">
            <strong>{name(item.entry)}</strong><span className="block text-xs text-slate-600">{related(item.entry)}</span>
            <span className="text-xs font-semibold text-blue-700">{state(item)}</span>
          </button>)}
        </div>
      </div>
      <div className="min-w-0">
        {!row && !creating ? <p className="rounded-xl bg-slate-50 p-5 text-sm text-slate-600">{c.choose}</p> :
          <form key={selected + (active?.event?.id ?? '')} className="space-y-4"
            onChange={e => { if (e.target.getAttribute('name') !== 'reason') setDirty(true); }}
            onSubmit={async e => {
              e.preventDefault();
              const action = (e.nativeEvent as SubmitEvent).submitter?.getAttribute('value');
              if (!action || busy || (action !== 'save' && dirty)) return;
              const form = new FormData(e.currentTarget);
              if (action === 'direct' && !(await confirm({ message: review.confirm, tone: 'danger' }))) return;
              const base = { action, id: selected, baseline: active?.baseline ?? '', expected: active?.event?.id ?? null };
              let command: unknown = action === 'return' ? { ...base, reason: form.get('reason') } : base;
              if (action === 'save') {
                form.delete('reason');
                const parsed = catalogEntry.safeParse({
                  ...active?.live, ...Object.fromEntries(form), kind, id: selected, sortOrder: Number(form.get('sortOrder')),
                  ...(kind === 'exam' && { isActive: form.has('isActive'), defaultDurationSec: Number(form.get('defaultDurationSec')) }),
                  ...(kind === 'section' && { questionCount: Number(form.get('questionCount')) }),
                });
                if (!parsed.success) return setStatus('invalid');
                command = { ...base, content: parsed.data };
              }
              setStatus(undefined);
              start(async () => {
                const result = await updateCatalog(command).catch(() => 'failed' as const);
                setStatus(result);
                if (result === 'saved' || result === 'cache') setDirty(false);
              });
            }}>
            <h3 className="font-bold">{active ? state(active) : c.add[kind]}</h3>
            {active?.event?.reason && <p className="rounded-xl bg-amber-50 p-3 text-sm">{active.event.reason}</p>}
            {active?.live && pending(active) && <details className="rounded-xl bg-slate-50 p-3">
              <summary className="cursor-pointer text-sm font-bold">{c.current}</summary>{fields(active.live, true)}
            </details>}
            {fields(row)}
            {active?.allowed.includes('return') && <label className="block text-sm font-semibold">{review.reason}
              <textarea className={input} name="reason" maxLength={500} /></label>}
            <div className="flex flex-wrap gap-2">
              {actions.map(action => <button key={action} type="submit" value={action}
                className={action === 'direct' || action === 'return' ? secondary : primary}
                disabled={busy || (action !== 'save' && dirty)}>{review.actions[action]}</button>)}
            </div>
            {dirty && <p className="text-xs text-slate-600">{review.saveFirst}</p>}
          </form>}
        <FormFeedback
          tone={status === 'saved' ? 'success' : status ? 'error' : undefined}
          message={status ? (status === 'failed' || status === 'forbidden' ? review[status] : c[status]) : ''}
          className="mt-3"
        />
      </div>
    </div>
    {confirmDialog}
  </section>;
}
