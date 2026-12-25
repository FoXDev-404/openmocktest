'use client';

import { useEffect, useState, useTransition } from 'react';
import { ArrowDown, ArrowUp, Plus, X } from 'lucide-react';
import { useConfirmDialog } from '@/components/ConfirmDialog';
import { FormFeedback, type FeedbackTone } from '@/components/FormFeedback';
import { FormField } from '@/components/FormField';
import { moveDownLabel, moveUpLabel, removeItemLabel } from '@/lib/a11y-labels';
import { adminCatalogCopy, builderCopy, faqReviewCopy, formErrorCopy, questionBankCopy } from '@/lib/i18n';
import { matchShift, paperDraft, paperKinds, paperStats, type PaperAction, type PaperDraft, type PickedQuestion } from '@/lib/paper-builder';
import type { CatalogWorkspace } from '@/server/catalog-admin';
import type { Lang } from '@/types/domain';
import { changePaper, getCandidates, getDraft, getPapers, saveDraft } from './paper-actions';
import { PaperPreview } from './PaperPreview';

type Document = NonNullable<Awaited<ReturnType<typeof getDraft>>>;
type Papers = NonNullable<Awaited<ReturnType<typeof getPapers>>>;
type Results = NonNullable<Awaited<ReturnType<typeof getCandidates>>>;
const field = 'mt-1 block w-full min-w-0 rounded-xl border border-slate-300 bg-white p-3 text-sm font-normal disabled:bg-slate-50';
const btn = 'min-h-11 rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold hover:bg-slate-50 disabled:opacity-40';
const primary = 'min-h-11 rounded-xl bg-[var(--site-brand)] px-4 py-2 text-sm font-bold text-white hover:bg-blue-700 disabled:opacity-50';
const move = <T,>(list: T[], index: number, to: number) => {
  const copy = [...list];
  copy.splice(to, 0, ...copy.splice(index, 1));
  return copy;
};
const initialFilter = { query: '', chapter: '', page: 0 };

function caption(item: PickedQuestion, lang: Lang) {
  return ((lang === 'hi' ? item.textHi : item.textEn) || item.textEn || item.textHi || '').replace(/<[^>]*>/g, ' ').slice(0, 160);
}

export function PaperBuilder({ workspace, lang }: { workspace: CatalogWorkspace; lang: Lang }) {
  const c = builderCopy[lang], bank = questionBankCopy[lang], a = adminCatalogCopy[lang], review = faqReviewCopy[lang], errCopy = formErrorCopy[lang];
  const exams = workspace.items.flatMap(item => item.live?.kind === 'exam' ? [item.live] : []);
  const sections = workspace.items.flatMap(item => item.live?.kind === 'section' ? [item.live] : []);
  const chapters = workspace.items.flatMap(item => item.live?.kind === 'chapter' ? [item.live] : []);
  const [doc, setDoc] = useState<Document>();
  const [list, setList] = useState<Papers>();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [active, setActive] = useState('');
  const [filter, setFilter] = useState(initialFilter);
  const [candidates, setCandidates] = useState<Results>();
  const [busy, start] = useTransition();
  const [reason, setReason] = useState('');
  const [dirty, setDirty] = useState(false);
  const [preview, setPreview] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<{ tone: FeedbackTone; message: string } | null>(null);
  const { confirm, dialog: confirmDialog } = useConfirmDialog(lang);
  const firstErrorField = Object.keys(fieldErrors)[0] ?? null;
  const paper = doc?.paper;
  const current = paper?.sections.find(group => group.sectionId === active);
  const selected = new Map(doc?.items.map(item => [item.id, item]));
  const subject = sections.find(row => row.id === active);
  const locked = !workspace.editable || busy || doc?.stale;
  const canSave = dirty || doc?.changed || doc?.state === 'return' || doc?.state === 'direct' ||
    (doc?.state === 'publish' && !doc.published);
  const matching = list?.filter(item => [item.slug, item.titleEn, item.titleHi].join(' ').toLowerCase().includes(search.trim().toLowerCase()));
  const examSections = sections.filter(row => row.examId === paper?.examId);
  const shift = paper && matchShift(paper, examSections, doc?.source);
  const stats = paper && paperStats(paper, examSections, selected, doc?.source);
  const ordered = paper?.sections.flatMap(group => group.ids.flatMap(id => selected.get(id) ?? [])) ?? [];
  const name = (row: { nameEn: string; nameHi: string }) => lang === 'hi' ? row.nameHi : row.nameEn;

  useEffect(() => {
    if (paper) return;
    let alive = true;
    getPapers().then(rows => {
      if (!alive) return;
      if (rows) setList(rows);
      else setFeedback({ tone: 'error', message: bank.failure });
    }).catch(() => { if (alive) setFeedback({ tone: 'error', message: bank.failure }); });
    return () => { alive = false; };
  }, [paper, bank.failure]);

  useEffect(() => {
    if (!active || !workspace.editable || preview) return;
    let alive = true;
    setCandidates(undefined);
    getCandidates({ ...filter, language: paper?.language, sectionId: active }).then(data => {
      if (alive) setCandidates(data ?? { more: false, rows: [] });
    }).catch(() => { if (alive) setFeedback({ tone: 'error', message: bank.failure }); });
    return () => { alive = false; };
  }, [active, filter, paper?.language, workspace.editable, preview, bank.failure]);

  function open(id?: string) {
    setFeedback(null); setFieldErrors({}); setReason(''); setDirty(false); setFilter(initialFilter); setPreview(false);
    if (!id) {
      setDoc({ source: null, allowed: [], stamp: '', state: null, reason: null, withdrawal: false, published: false, changed: false, expected: null, baseline: '', existing: false, sequence: 0, stale: false, items: [],
        paper: { kind: 'paper', id: crypto.randomUUID(), examId: '', paperKind: 'full', slug: '', setSlug: '',
          sourceLabel: '', titleEn: '', titleHi: '', durationSec: 0, marksCorrect: '', marksWrong: '', language: null, sections: [] } });
      return;
    }
    start(async () => {
      const data = await getDraft(id).catch(() => null);
      if (!data) return setFeedback({ tone: 'error', message: bank.failure });
      setDoc(data); setActive(data.paper.sections[0]?.sectionId ?? '');
    });
  }
  function edit(changes: Partial<PaperDraft>, items = doc?.items ?? []) {
    if (!doc || locked) return;
    setDoc({ ...doc, items, paper: { ...doc.paper, ...changes } });
    setFieldErrors(prev => {
      let changed = false;
      const next = { ...prev };
      for (const key of Object.keys(changes)) {
        if (next[key]) {
          delete next[key];
          changed = true;
        }
      }
      return changed ? next : prev;
    });
    setFeedback(null); setDirty(true);
  }
  async function chooseExam(id: string) {
    const exam = exams.find(row => row.id === id);
    if (!exam) return;
    if (ordered.length && !(await confirm({ message: c.switchExam, tone: 'danger' }))) return;
    const groups = sections.filter(row => row.examId === id).map(row => ({ sectionId: row.id, ids: [] as string[] }));
    setActive(groups[0]?.sectionId ?? ''); setFilter(initialFilter);
    edit({ examId: id, durationSec: exam.defaultDurationSec, marksCorrect: exam.defaultMarksCorrect,
      marksWrong: exam.defaultMarksWrong, sections: groups, slug: exam.slug + '-' + (paper?.setSlug ?? '') }, []);
  }
  function changeIds(ids: string[], items = doc?.items) {
    edit({ sections: paper?.sections.map(group => group.sectionId === active ? { ...group, ids } : group) }, items);
  }
  function arrows(index: number, total: number, change: (to: number) => void, itemLabel: string) {
    return <>
      <button className={btn} disabled={locked || !index} aria-label={moveUpLabel(itemLabel, lang)} onClick={() => change(index - 1)}><ArrowUp size={15} /></button>
      <button className={btn} disabled={locked || index + 1 === total} aria-label={moveDownLabel(itemLabel, lang)} onClick={() => change(index + 1)}><ArrowDown size={15} /></button>
    </>;
  }
  function mapPaperIssues(issues: readonly { path: readonly PropertyKey[] }[]): Record<string, string> {
    const mapped: Record<string, string> = {};
    for (const issue of issues) {
      const key = typeof issue.path[0] === 'string' ? issue.path[0] : '';
      if (!key || mapped[key]) continue;
      if (key === 'examId') mapped[key] = errCopy.select;
      else if (key === 'slug' || key === 'setSlug') mapped[key] = errCopy.slug;
      else if (key === 'durationSec') mapped[key] = errCopy.number;
      else if (key === 'marksCorrect') mapped[key] = errCopy.marks;
      else if (key === 'marksWrong') mapped[key] = errCopy.penalty;
      else if (key === 'sourceLabel') mapped[key] = errCopy.sourceRequired;
      else if (key === 'titleEn' || key === 'titleHi') mapped[key] = errCopy.required;
    }
    return mapped;
  }
  function save() {
    if (!doc || locked) return;
    const parsed = paperDraft.safeParse(doc.paper);
    const nextErrors = parsed.success ? {} : mapPaperIssues(parsed.error.issues);
    if (doc.paper.paperKind.startsWith('pyq') && !doc.paper.sourceLabel.trim()) {
      nextErrors.sourceLabel = errCopy.sourceRequired;
    }
    if (!parsed.success || Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      setFeedback({ tone: 'error', message: c.invalid });
      return;
    }
    setFieldErrors({});
    start(async () => {
      try {
        const result = await saveDraft({ paper: doc.paper, expected: doc.expected, baseline: doc.baseline });
        if (result.status !== 'saved') {
          if (result.status === 'duplicate') {
            setFieldErrors({ slug: errCopy.duplicate, setSlug: errCopy.duplicate });
          }
          setFeedback({
            tone: 'error',
            message: result.status === 'forbidden' ? review.forbidden : c[result.status],
          });
          return;
        }
        setDoc({ ...doc, ...result, changed: false, withdrawal: false, state: 'save', reason: null });
        setDirty(false); setFeedback({ tone: 'success', message: c.saved });
      } catch { setFeedback({ tone: 'error', message: review.failed }); }
    });
  }

  function status(row: { action: Document['state']; published: boolean; withdrawal: boolean }) {
    if (!row.action || row.action === 'publish' || row.action === 'direct') {
      return row.published ? a.live : row.withdrawal ? c.withdrawn : c.original;
    }
    return (row.withdrawal ? c.removal + ' · ' : '') + review.states[row.action];
  }
  async function transition(action: PaperAction) {
    if (!doc || busy || dirty) return;
    if (action === 'return' && !reason.trim()) {
      setFieldErrors({ reason: errCopy.reason });
      setFeedback({ tone: 'error', message: errCopy.reason });
      return;
    }
    const release = action === 'publish' || action === 'direct';
    if (action === 'direct' && !(await confirm({ message: review.confirm, tone: 'danger' }))) return;
    if (release && doc.withdrawal && !(await confirm({ message: c.confirmWithdraw, tone: 'danger' }))) return;
    start(async () => {
      try {
        const result = await changePaper({ action, id: doc.paper.id, expected: doc.expected,
          baseline: doc.baseline, stamp: doc.stamp, ...(action === 'return' ? { reason } : {}) });
        if (result !== 'saved' && result !== 'cache') {
          setFeedback({
            tone: 'error',
            message: result === 'forbidden' || result === 'failed' ? review[result] : c[result],
          });
          return;
        }
        const updated = await getDraft(doc.paper.id);
        if (!updated) return setFeedback({ tone: 'error', message: review.failed });
        setDoc(updated); setReason(''); setActive(updated.paper.sections[0]?.sectionId ?? '');
        setFilter(initialFilter);
        setFeedback({
          tone: result === 'cache' ? 'error' : 'success',
          message: result === 'cache' ? c.cache : release ? c.queued : a.saved,
        });
      } catch { setFeedback({ tone: 'error', message: review.failed }); }
    });
  }

  return <section id="paper-builder" className="site-card scroll-mt-24 space-y-4 p-5 sm:p-6">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="text-xl font-extrabold">{c.title}</h2>
      {doc ? <button disabled={busy} className={btn} onClick={async () => {
        if (dirty && !(await confirm({ message: a.discard, tone: 'danger' }))) return;
        setActive(''); setDoc(undefined); setList(undefined); setPreview(false); setFeedback(null); setPage(0); setSearch('');
      }}>{c.back}</button> : workspace.editable &&
        <button disabled={busy} className={primary} onClick={() => open()}><Plus size={16} className="mr-1 inline" />{c.create}</button>}
    </div>
    <p className="text-sm text-slate-600">{c.private}</p>
    {!paper || !doc ? <>
      <input aria-label={c.search} className={field} type="search" placeholder={c.search} value={search}
        onChange={e => { setSearch(e.target.value); setPage(0); }} />
      <div className="divide-y divide-slate-100">
        {!matching && !feedback?.message && <p>{bank.load}</p>}
        {matching?.length === 0 && <p>{c.emptyList}</p>}
        {matching?.slice(page * 6, page * 6 + 6).map(row => <button key={row.id} disabled={busy} onClick={() => open(row.id)}
          className="flex w-full flex-wrap items-center justify-between gap-2 rounded-xl p-3 text-left text-sm hover:bg-slate-50">
          <span className="min-w-0 flex-1 basis-48 [overflow-wrap:anywhere]"><strong>{lang === 'hi' ? row.titleHi : row.titleEn}</strong>
            <span className="block text-xs text-slate-600">{c.types[row.paperKind]} · {row.slug}</span></span>
          <span className="text-xs font-bold text-blue-700">{status(row)}</span>
        </button>)}
      </div>
      <div className="flex items-center justify-between text-sm">
        <button disabled={!page} className={btn} onClick={() => setPage(page - 1)}>{bank.previous}</button>{page + 1}
        <button disabled={!matching || matching.length <= (page + 1) * 6} className={btn} onClick={() => setPage(page + 1)}>{bank.next}</button>
      </div>
    </> : preview ? <PaperPreview lang={lang} paper={paper} items={ordered} close={() => setPreview(false)} /> : <>
      <div className="space-y-1 rounded-xl bg-slate-50 p-3 text-sm">
        <strong>{status({ ...doc, action: doc.state })}{doc.sequence > 0 && ' · ' + review.version + ' ' + doc.sequence}</strong>
        {doc.reason && <p className="[overflow-wrap:anywhere]">{review.reason} · {doc.reason}</p>}
        {doc.changed && <p className="text-amber-900">{c.changed}</p>}
      </div>
      {doc.stale && <p className="text-sm text-amber-900">{c.conflict}</p>}
      <fieldset disabled={locked} className="grid min-w-0 gap-3 text-sm font-semibold sm:grid-cols-2">
        <FormField label={a.examId} required error={fieldErrors.examId} alert={firstErrorField === 'examId'}>
          {(controlProps) => <select {...controlProps} className={field} disabled={doc.existing} value={paper.examId}
            onChange={e => void chooseExam(e.target.value)}><option value="" disabled>{c.choose}</option>
            {exams.map(exam => <option key={exam.id} value={exam.id}>{name(exam)}</option>)}</select>}
        </FormField>
        <FormField label={c.type} error={fieldErrors.paperKind} alert={firstErrorField === 'paperKind'}>
          {(controlProps) => <select {...controlProps} className={field} disabled={doc.existing} value={paper.paperKind}
            onChange={e => edit({ paperKind: paperKinds.find(k => k === e.target.value) ?? 'full' })}>
            {paperKinds.map(k => <option key={k} value={k}>{c.types[k]}</option>)}</select>}
        </FormField>
        <FormField label={c.nameEn} required error={fieldErrors.titleEn} alert={firstErrorField === 'titleEn'}>
          {(controlProps) => <input {...controlProps} className={field} value={paper.titleEn} onChange={e => edit({ titleEn: e.target.value })} />}
        </FormField>
        <FormField label={c.nameHi} required error={fieldErrors.titleHi} alert={firstErrorField === 'titleHi'}>
          {(controlProps) => <input {...controlProps} className={field} value={paper.titleHi} onChange={e => edit({ titleHi: e.target.value })} />}
        </FormField>
        <FormField label={c.set} required error={fieldErrors.setSlug} alert={firstErrorField === 'setSlug'}>
          {(controlProps) => <input {...controlProps} className={field} readOnly={doc.existing} value={paper.setSlug} onChange={e => {
            const prefix = exams.find(exam => exam.id === paper.examId)?.slug;
            edit({ setSlug: e.target.value, ...(prefix && (!paper.slug || paper.slug === prefix + '-' + paper.setSlug)
              ? { slug: prefix + '-' + e.target.value } : {}) });
          }} />}
        </FormField>
        <FormField label={a.slug} required error={fieldErrors.slug} alert={firstErrorField === 'slug'}>
          {(controlProps) => <input {...controlProps} className={field} readOnly={doc.existing} value={paper.slug} onChange={e => edit({ slug: e.target.value })} />}
        </FormField>
        <FormField label={c.language} error={fieldErrors.language} alert={firstErrorField === 'language'}>
          {(controlProps) => <select {...controlProps} className={field} value={paper.language ?? ''} onChange={e => {
            const value = e.target.value;
            edit({ language: value === 'hi' || value === 'en' ? value : null });
          }}><option value="">{c.both}</option><option value="en">{bank.en}</option><option value="hi">{bank.hi}</option></select>}
        </FormField>
        <FormField label={c.sourceLabel} required={paper.paperKind.startsWith('pyq')} error={fieldErrors.sourceLabel} alert={firstErrorField === 'sourceLabel'}>
          {(controlProps) => <input {...controlProps} className={field} value={paper.sourceLabel} onChange={e => edit({ sourceLabel: e.target.value })} />}
        </FormField>
        <FormField label={a.defaultDurationSec} required error={fieldErrors.durationSec} alert={firstErrorField === 'durationSec'}>
          {(controlProps) => <input {...controlProps} className={field} type="number" min="1" value={paper.durationSec || ''}
            onChange={e => edit({ durationSec: Number(e.target.value) })} />}
        </FormField>
        <div className="grid grid-cols-2 gap-2">
          {(['marksCorrect', 'marksWrong'] as const).map(key => (
            <FormField key={key} label={key === 'marksCorrect' ? a.defaultMarksCorrect : a.defaultMarksWrong} required error={fieldErrors[key]} alert={firstErrorField === key}>
              {(controlProps) => <input {...controlProps} type="number" min="0" step="any" className={field} value={paper[key]} onChange={e => edit({ [key]: e.target.value })} />}
            </FormField>
          ))}
        </div>
      </fieldset>
      {!!paper.examId && !paper.sections.length && <p>{c.setup}</p>}
      {!!paper.sections.length && <>
        <h3 className="font-bold">{c.arrange}</h3>
        {doc.source && <p className="text-sm text-slate-600">{shift ? c.imported : c.standard}</p>}
        <div className="grid gap-2 lg:grid-cols-2">
          {paper.sections.map((group, index) => {
            const section = sections.find(row => row.id === group.sectionId);
            const target = shift?.counts.get(group.sectionId) ?? section?.questionCount;
            const sectionLabel = section ? `${section.code} · ${name(section)}` : c.missing;
            return <div key={group.sectionId} className="flex items-center gap-1">
              <button className={btn + ' min-w-0 flex-1 truncate text-left aria-pressed:bg-blue-50 aria-pressed:text-blue-800'}
                aria-pressed={active === group.sectionId} onClick={() => { setActive(group.sectionId); setFilter(initialFilter); }}>
                {sectionLabel} ({target === 0 ? c.absent : group.ids.length + '/' + target})
              </button>
              {workspace.editable && arrows(index, paper.sections.length, to => edit({ sections: move(paper.sections, index, to) }), sectionLabel)}
            </div>;
          })}
        </div>
      </>}
      {current && <div className={'grid min-w-0 gap-4 ' + (workspace.editable ? 'lg:grid-cols-2' : '')}>
        {workspace.editable && <div className="min-w-0 space-y-2">
          <h3 className="font-bold">{c.candidates}</h3>
          <form key={active} className="space-y-1" onSubmit={e => {
            e.preventDefault();
            const form = new FormData(e.currentTarget);
            setFilter({ page: 0, query: String(form.get('query')), chapter: String(form.get('chapter')) });
          }}>
            <input type="search" className={field} name="query" aria-label={bank.search} placeholder={bank.search} maxLength={250} />
            <div className="flex items-end gap-2"><select className={field} name="chapter" aria-label={bank.topic}>
              <option value="">{bank.any}</option>
              {chapters.filter(ch => ch.subjectKey === subject?.subjectKey || subject?.code === 'D').map(ch =>
                <option key={ch.id} value={ch.slug}>{name(ch)}</option>)}
            </select><button className={btn}>{bank.filter}</button></div>
          </form>
          <div className="max-h-80 divide-y overflow-y-auto rounded-xl border border-slate-200">
            {!candidates ? <p className="p-3">{bank.load}</p> : !candidates.rows.length ? <p className="p-3">{bank.empty}</p> :
              candidates.rows.map(item => <button key={item.id} disabled={locked || selected.has(item.id)}
                className="flex w-full items-center gap-2 p-3 text-left text-sm hover:bg-blue-50 disabled:opacity-40"
                onClick={() => changeIds([...current.ids, item.id], [...doc.items, item])}>
                <span className="min-w-0 flex-1 [overflow-wrap:anywhere]"><strong className="block text-xs text-blue-700">{item.externalId}</strong>
                  {caption(item, lang)}</span><Plus size={16} aria-label={c.add} />
              </button>)}
          </div>
          <div className="flex justify-between">
            <button className={btn} disabled={!filter.page} onClick={() => setFilter({ ...filter, page: filter.page - 1 })}>{bank.previous}</button>
            <button className={btn} disabled={!candidates?.more} onClick={() => setFilter({ ...filter, page: filter.page + 1 })}>{bank.next}</button>
          </div>
        </div>}
        <div className="min-w-0">
          <h3 className="mb-2 font-bold">{c.selected} · {current.ids.length}</h3>
          <div className="max-h-96 divide-y overflow-auto rounded-xl border border-slate-200">
            {!current.ids.length && <p className="p-4 text-sm text-slate-600">{c.empty}</p>}
            {current.ids.map((id, index) => {
              const item = selected.get(id);
              const questionLabel = item?.externalId ?? `${index + 1} · ${c.missing}`;
              return <div key={id} className="space-y-2 p-3 text-sm [overflow-wrap:anywhere]">
                <strong className="block text-xs">{index + 1} · {item?.externalId ?? c.missing}</strong>
                {item && caption(item, lang)}
                {workspace.editable && <div className="flex gap-1">
                  {arrows(index, current.ids.length, to => changeIds(move(current.ids, index, to)), questionLabel)}
                  <button className={btn} aria-label={removeItemLabel(questionLabel, lang)} disabled={locked} onClick={() =>
                    changeIds(current.ids.filter(value => value !== id), doc.items.filter(row => row.id !== id))}><X size={15} /></button>
                </div>}
              </div>;
            })}
          </div>
        </div>
      </div>}
      {stats && <div className="space-y-1 rounded-xl bg-slate-50 p-4 text-sm">
        <strong>{a.questionCount} · {stats.total} &nbsp; {c.marks} · {stats.marks}</strong>
        {stats.issues.length ? stats.issues.map(issue => <p className="text-amber-900" key={issue}>
          {issue === 'language' ? c.translation : issue === 'marks' ? c.score : c[issue]}</p>) : <p className="text-emerald-800">{c.ready}</p>}
      </div>}
      {doc.allowed.includes('return') && (
        <FormField label={review.reason} required error={fieldErrors.reason} alert={firstErrorField === 'reason'} labelClassName="text-sm font-semibold">
          {(controlProps) => (
            <textarea {...controlProps} className={field} value={reason} maxLength={500} onChange={e => {
              setReason(e.target.value);
              if (fieldErrors.reason) {
                setFieldErrors(prev => {
                  const next = { ...prev };
                  delete next.reason;
                  return next;
                });
              }
            }} />
          )}
        </FormField>
      )}
      <div className="flex flex-wrap gap-2">
        {workspace.editable && <button className={primary} disabled={locked || !canSave || !paper.sections.length} onClick={save}>{review.actions.save}</button>}
        {doc.allowed.map(action => <button key={action} className={btn}
          disabled={busy || dirty || doc.stale || (action === 'return' ? !reason.trim() :
            doc.changed || (action !== 'withdraw' && !doc.withdrawal && !!stats?.issues.length))}
          onClick={() => void transition(action)}>
          {action === 'withdraw' ? c.withdraw : doc.withdrawal && action === 'publish'
            ? c.unpublish : review.actions[action]}
        </button>)}
        <button className={btn} disabled={busy || !ordered.length} onClick={() => setPreview(true)}>{c.preview}</button>
      </div>
    </>}
    <FormFeedback tone={feedback?.tone} message={feedback?.message} />
    {confirmDialog}
  </section>;
}
