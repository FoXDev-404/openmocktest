'use client';

import { useEffect, useRef, useState, useTransition } from 'react';
import { ArrowDown, ArrowUp, GripVertical, Plus } from 'lucide-react';
import { useConfirmDialog } from '@/components/ConfirmDialog';
import { FormFeedback, type FeedbackTone } from '@/components/FormFeedback';
import { FormField } from '@/components/FormField';
import { PageSettings } from './PageSettings';
import { ImagePicker } from './ImagePicker';
import { ContentCard } from '@/components/PageSections';
import { moveDownLabel, moveUpLabel, removeItemLabel } from '@/lib/a11y-labels';
import { adminCatalogCopy, faqReviewCopy, formErrorCopy, pageCopy, questionBankCopy } from '@/lib/i18n';
import { complete, destinations, initialLayout, pageName, hubNames, allowsCards, isAnalysisPage, isDynamicPage, isHub, isStudentPage, studentClasses, pageSlots, tones, type Layout, type PageCard, type PageCommand, type PageName } from '@/lib/page-builder';
import type { Lang } from '@/types/domain';
import { loadLayout, updateLayout } from './page-actions';

const btn = 'min-h-10 rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold hover:bg-blue-50 disabled:opacity-40';
const field = 'mt-1 block w-full min-w-0 rounded-xl border border-slate-300 bg-white p-2 text-sm font-normal';
const blank = { title: '', body: '', button: '' };
type Workspace = NonNullable<Awaited<ReturnType<typeof loadLayout>>>;

export function PageBuilder({ lang }: { lang: Lang }) {
  const c = pageCopy[lang], a = adminCatalogCopy[lang], r = faqReviewCopy[lang], errCopy = formErrorCopy[lang];
  const [page, setPage] = useState<PageName>('home');
  const [workspace, setWorkspace] = useState<Workspace>();
  const [value, setValue] = useState(initialLayout('home'));
  const [selected, select] = useState('');
  const [locale, setLocale] = useState<Lang>(lang);
  const [mobile, setMobile] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [submittedInvalid, setSubmittedInvalid] = useState(false);
  const [reasonInvalid, setReasonInvalid] = useState(false);
  const [reason, setReason] = useState('');
  const [loadError, setLoadError] = useState<'failed' | 'forbidden'>();
  const [feedback, setFeedback] = useState<{ tone: FeedbackTone; message: string } | null>(null);
  const [busy, start] = useTransition();
  const { confirm, dialog: confirmDialog } = useConfirmDialog(lang);
  const drag = useRef<number | null>(null);
  const latest = workspace?.history[0];
  const editable = workspace?.allowed.includes('save') && !busy;
  const blocks = value.blocks;
  const card = blocks.find((block): block is PageCard => block.type === 'card' && block.id === selected);
  const valid = complete(value);
  const showFieldErrors = dirty || submittedInvalid;
  const cardErrors: Record<string, string> = {};
  if (card && showFieldErrors) {
    for (const l of ['en', 'hi'] as const) {
      if (card.image && !card.image[l].trim()) cardErrors[`image-${l}`] = errCopy.required;
      if (!card[l].title.trim()) cardErrors[`title-${l}`] = errCopy.required;
      if (card.expandable && !card[l].body.trim()) cardErrors[`body-${l}`] = errCopy.required;
      else if (Boolean(card.en.body.trim()) !== Boolean(card.hi.body.trim()) && !card[l].body.trim()) {
        cardErrors[`body-${l}`] = errCopy.bodyPair;
      }
      if (card.destination !== 'none' && !card[l].button.trim()) cardErrors[`button-${l}`] = errCopy.required;
    }
  }
  const reasonError = reasonInvalid && !reason.trim() ? errCopy.reason : undefined;
  const firstCardError = Object.keys(cardErrors)[0] ?? (reasonError ? 'reason' : null);

  function accept(data: Workspace, name: PageName) {
    setWorkspace(data); setValue(data.history[0]?.layout ?? initialLayout(name));
    setDirty(false); setSubmittedInvalid(false); setReasonInvalid(false); select(''); setReason('');
  }
  useEffect(() => {
    let live = true;
    loadLayout(page).then(data => {
      if (!live) return;
      if (data) accept(data, page);
      else setLoadError('forbidden');
    }).catch(() => { if (live) setLoadError('failed'); });
    return () => { live = false; };
  }, [page]);

  function update(next: Layout) {
    if (!editable) return;
    setValue(next); setDirty(true); setFeedback(null);
  }
  function edit(blocks: Layout['blocks']) {
    update({ ...value, blocks });
  }
  function move(index: number, to: number) {
    const item = blocks[index];
    if (!item || to < 0 || to >= blocks.length || index === to) return;
    const next = blocks.slice();
    next.splice(index, 1); next.splice(to, 0, item);
    edit(next);
  }
  function add(original?: PageCard) {
    const item: PageCard = { type: 'card', en: blank, hi: blank, destination: 'none', tone: 'blue',
      centered: false, ...original, id: crypto.randomUUID() };
    edit([item, ...blocks]); select(item.id);
  }
  function change(patch: Partial<PageCard>) {
    edit(blocks.map(block => block.type === 'card' && block.id === selected ? { ...block, ...patch } : block));
  }
  function submit(action: PageCommand['action']) {
    if (action === 'return' && !reason.trim()) {
      setReasonInvalid(true);
      setFeedback({ tone: 'error', message: errCopy.reason });
      return;
    }
    if (action !== 'save' && !valid) {
      setSubmittedInvalid(true);
      setFeedback({ tone: 'error', message: complete({ ...value, blocks: [] }) ? c.required : c.incomplete });
      return;
    }
    start(async () => {
      try {
        const result = await updateLayout({ page, expected: latest?.id ?? null, action,
          ...(action === 'save' ? { layout: value } : action === 'return' ? { reason } : {}) });
        if (result !== 'saved') {
          if (result === 'invalid') setSubmittedInvalid(true);
          setFeedback({
            tone: 'error',
            message: result === 'conflict' || result === 'mediaMissing' ? c[result] : r[result],
          });
          return;
        }
        const data = await loadLayout(page);
        if (!data) return setFeedback({ tone: 'error', message: r.failed });
        accept(data, page);
        setFeedback({
          tone: 'success',
          message: action !== 'publish' ? a.saved : isDynamicPage(page) ? c.live : c.queued,
        });
      } catch { setFeedback({ tone: 'error', message: r.failed }); }
    });
  }

  return <section id="page-builder" className="site-card scroll-mt-24 space-y-4 p-5 sm:p-6">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-xl font-extrabold">{c.title}</h2>
      <select className={btn + ' max-w-full'} aria-label={c.page} value={page} disabled={busy} onChange={async e => {
        const next = pageName.parse(e.target.value);
        if (dirty && !(await confirm({ message: a.discard, tone: 'danger' }))) return;
        setWorkspace(undefined); setLoadError(undefined); setPage(next); setFeedback(null); setDirty(false);
      }}>
        {pageName.options.map(key => isHub(key) ? null : <option key={key} value={key}>{c[key]}</option>)}
        <optgroup label={c.hubs}>{Array.from(hubNames, ([key, name]) => <option key={key} value={key}>{name}</option>)}</optgroup>
      </select>
    </div>
    {workspace && <>
      <p className="text-sm text-slate-600">{page === 'login' ? c.loginHint : page === 'profileSettings' ? c.profileHint : isAnalysisPage(page) ? c.analysisHint : c.hint}</p>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <strong className="rounded-lg bg-slate-100 px-3 py-2">{latest ? r.version + ' ' + latest.sequence + ' · ' +
          (latest.action === 'publish' ? a.live : r.states[latest.action]) : c.original}</strong>
        {latest?.reason && <span className="[overflow-wrap:anywhere]">{r.reason} · {latest.reason}</span>}
      </div>
      <PageSettings value={value} lang={lang} editable={!!editable} change={update} showErrors={showFieldErrors} />
      <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <div className="min-w-0 space-y-2">
          <h3 className="font-bold">{c.outline}</h3>
          {editable && allowsCards(page) && <button className={btn} disabled={blocks.length >= pageSlots(page).length + 8} onClick={() => add()}>
            <Plus className="mr-1 inline" size={16} />{c.add}
          </button>}
          {blocks.map((block, i) => {
            const blockLabel = block.type === 'section' ? c[block.id] : (block[locale].title || `${c.block} ${i + 1}`);
            return <div key={block.id} draggable={!!editable}
              onDragStart={() => { drag.current = i; }} onDragEnd={() => { drag.current = null; }}
              onDragOver={e => e.preventDefault()} onDrop={e => {
                e.preventDefault();
                if (drag.current !== null) move(drag.current, i);
                drag.current = null;
              }}
              className={'flex min-w-0 items-center gap-1 rounded-xl border p-1 ' +
                (selected === block.id ? 'border-blue-600 bg-blue-50' : 'border-slate-200')}>
              {editable && <GripVertical className="shrink-0 cursor-grab text-slate-400" size={15} />}
              {block.type === 'section' ? <span className="flex-1 px-1 text-sm font-semibold">{c[block.id]}</span> :
                <button className="min-h-10 min-w-0 flex-1 truncate px-1 text-left text-sm font-bold text-blue-700"
                  onClick={() => select(block.id)}>{block[locale].title || c.block}</button>}
              {editable && <>
                <button className={btn} aria-label={moveUpLabel(blockLabel, lang)} disabled={!i} onClick={() => move(i, i - 1)}><ArrowUp size={15} /></button>
                <button className={btn} aria-label={moveDownLabel(blockLabel, lang)} disabled={i === blocks.length - 1} onClick={() => move(i, i + 1)}><ArrowDown size={15} /></button>
              </>}
            </div>;
          })}
          {card && <fieldset disabled={!editable} className="min-w-0 space-y-3 rounded-xl border p-3 text-sm font-semibold">
            <label className="block"><input type="checkbox" checked={!!card.expandable}
              onChange={e => change({ expandable: e.target.checked })} /> {c.expandable}</label>
            {editable && <ImagePicker key={card.id} lang={lang} image={card.image} onChange={image => change({ image })} />}
            <FormField label={c.tone}>
              {(controlProps) => (
                <select {...controlProps} className={field} value={card.tone}
                  onChange={e => change({ tone: tones.find(t => t === e.target.value) ?? 'white' })}>
                  {tones.map(t => <option key={t} value={t}>{c[t]}</option>)}</select>
              )}
            </FormField>
            <label className="block"><input type="checkbox" checked={card.centered} onChange={e => change({ centered: e.target.checked })} /> {c.center}</label>
            <FormField label={c.destination}>
              {(controlProps) => (
                <select {...controlProps} className={field} value={card.destination}
                  onChange={e => change({ destination: destinations.find(d => d === e.target.value) ?? 'none' })}>
                  {destinations.map(d => <option key={d} value={d}>{c[d]}</option>)}</select>
              )}
            </FormField>
            {(['en','hi'] as const).map(l => <div className="space-y-2" key={l}>
              <strong>{questionBankCopy[lang][l]}</strong>
              {card.image && (
                <FormField label={`${c.alt} · ${l.toUpperCase()}`} required error={cardErrors[`image-${l}`]} alert={firstCardError === `image-${l}`}>
                  {(controlProps) => (
                    <input {...controlProps} className={field} lang={l} maxLength={160} value={card.image?.[l] ?? ''}
                      onFocus={() => setLocale(l)} onChange={e => card.image && change({ image: { ...card.image, [l]: e.target.value } })} />
                  )}
                </FormField>
              )}
              {(['title','body','button'] as const).map(key => {
                if (key === 'button' && card.destination === 'none') return null;
                const errKey = `${key}-${l}`;
                const required = key === 'title' || key === 'button' || (key === 'body' && !!card.expandable);
                return (
                  <FormField
                    key={key}
                    label={`${key === 'title' ? (card.expandable ? c.question : c.heading) : key === 'body' && card.expandable ? c.answer : c[key]} · ${l.toUpperCase()}`}
                    required={required}
                    error={cardErrors[errKey]}
                    alert={firstCardError === errKey}
                  >
                    {(controlProps) => (
                      <textarea {...controlProps} className={field} lang={l} rows={key === 'body' ? 3 : 1} value={card[l][key]}
                        maxLength={key === 'body' ? 600 : key === 'title' ? 100 : 48}
                        onFocus={() => setLocale(l)} onChange={e => change({ [l]: { ...card[l], [key]: e.target.value } })} />
                    )}
                  </FormField>
                );
              })}
            </div>)}
            {editable && <div className="flex flex-wrap gap-2">
              <button className={btn} disabled={blocks.length >= pageSlots(page).length + 8} onClick={() => add(card)}>{c.duplicate}</button>
              <button className={btn} aria-label={removeItemLabel(card[locale].title || c.block, lang)} onClick={() => { edit(blocks.filter(v => v.id !== selected)); select(''); }}>{c.remove}</button>
            </div>}
          </fieldset>}
        </div>
        <div className="min-w-0 space-y-3 rounded-2xl bg-slate-100 p-3 lg:sticky lg:top-24">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="mr-auto font-bold">{c.preview}</h3>
            <button className={btn} onClick={() => setMobile(!mobile)}>{mobile ? c.wide : c.mobile}</button>
            <button className={btn} onClick={() => setLocale(locale === 'en' ? 'hi' : 'en')}>{pageCopy[locale].switchLang}</button>
          </div>
          {page === 'login' ? <div className={'mx-auto grid overflow-hidden rounded-xl border text-center text-sm font-bold ' +
            (mobile ? 'max-w-[360px]' : blocks[0]?.id === 'loginAccess' ? 'grid-cols-[46%_54%]' : 'grid-cols-[54%_46%]')}>
            {blocks.map(block => block.type === 'section' && <div key={block.id}
              className={'grid min-h-32 place-items-center p-3 [overflow-wrap:anywhere] ' +
                (block.id === 'loginAccess'
                  ? (mobile ? 'order-first ' : '') + (value.loginTheme === 'ocean' ? 'bg-blue-50' : 'bg-white')
                  : value.loginTheme === 'ocean' ? 'bg-blue-900 text-white' : 'bg-[var(--site-navy)] text-white')}>
              {pageCopy[locale][block.id]}
            </div>)}
          </div> : page === 'profileSettings' ? <div className={'mx-auto ' + studentClasses(value.studentStyle) + (mobile ? ' max-w-[360px]' : '')}>
            <div className={'grid gap-1 rounded-2xl bg-slate-100 p-1.5 ' + (mobile ? 'grid-cols-2' : 'grid-cols-4')}>
              {blocks.map(block => block.type === 'section' &&
                <span key={block.id} className={'grid min-h-11 place-items-center rounded-xl p-1 text-center text-xs font-bold [overflow-wrap:anywhere] ' +
                  (block.id === 'profile' ? 'border-b-[3px] border-blue-600 bg-white text-blue-700' : 'text-slate-600')}>
                  {pageCopy[locale][block.id]}
                </span>)}
            </div>
            <div className="site-card p-6 font-bold">{pageCopy[locale].profile}</div>
          </div> : <div className={'mx-auto max-h-[65vh] overflow-y-auto ' +
            (isStudentPage(page) ? studentClasses(value.studentStyle) : 'space-y-2') + (mobile ? ' max-w-[360px]' : '')}>
            {blocks.map(block => block.type === 'section' ?
              <div className={isStudentPage(page) ? 'site-card p-4 text-center text-sm font-bold' :
                'rounded-xl border border-dashed border-slate-300 bg-white p-4 text-center text-sm font-bold text-slate-600'} key={block.id}>
                {pageCopy[locale][block.id]}
              </div> : <div key={block.id} className={selected === block.id ? 'rounded-2xl border-2 border-blue-600' : ''}>
                {block.expandable ? <ContentCard card={block} lang={locale} preview /> :
                <div role="button" tabIndex={0} aria-label={block[locale].title || c.block} onClick={() => select(block.id)}
                  onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); select(block.id); } }}
                  className="cursor-pointer rounded-2xl focus-visible:ring-2 focus-visible:ring-blue-600">
                  <ContentCard card={block} lang={locale} preview />
                </div>}
              </div>)}
          </div>}
        </div>
      </div>
      {!valid && <p className="text-sm text-amber-900">{complete({ ...value, blocks: [] }) ? c.required : c.incomplete}</p>}
      {workspace.allowed.includes('return') && (
        <FormField label={r.reason} required error={reasonError} alert={firstCardError === 'reason'} labelClassName="text-sm font-bold">
          {(controlProps) => (
            <textarea {...controlProps} className={field} maxLength={500} value={reason} onChange={e => { setReason(e.target.value); setReasonInvalid(false); }} />
          )}
        </FormField>
      )}
      <div className="flex flex-wrap gap-2">
        {workspace.allowed.map(action => <button key={action} className={btn}
          disabled={busy || (action === 'save' ? !dirty : dirty || !valid || (action === 'return' && !reason.trim()))}
          onClick={() => submit(action)}>{r.actions[action]}</button>)}
        {editable && <button className={btn} onClick={async () => {
          if (await confirm({ message: a.discard, tone: 'danger' })) { update(initialLayout(page)); select(''); }
        }}>{c.reset}</button>}
      </div>
      {!!workspace.history.length && <details>
        <summary className="cursor-pointer text-sm font-bold">{r.history}</summary>
        {workspace.history.map(row => <div key={row.id} className="flex flex-wrap items-center justify-between gap-2 border-b py-2 text-sm">
          <span>{row.sequence} · {r.states[row.action]} · {new Date(row.at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}</span>
          {editable && <button className={btn} onClick={async () => {
            if (dirty && !(await confirm({ message: a.discard, tone: 'danger' }))) return;
            update(row.layout); select('');
          }}>{c.restore}</button>}
        </div>)}
      </details>}
    </>}
    <FormFeedback
      tone={loadError ? 'error' : feedback?.tone}
      message={loadError ? r[loadError] : feedback?.message}
      className="font-bold"
    />
    {confirmDialog}
  </section>;
}
