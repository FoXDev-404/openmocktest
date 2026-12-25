'use client';

import { useEffect, useState, useTransition } from 'react';
import { ReportInbox } from './ReportInbox';
import { FileUp, Plus } from 'lucide-react';
import { useConfirmDialog } from '@/components/ConfirmDialog';
import { FormFeedback, type FeedbackTone } from '@/components/FormFeedback';
import { FormField } from '@/components/FormField';
import { RichText } from '@/components/RichText';
import { adminCatalogCopy, faqReviewCopy, formErrorCopy, questionBankCopy, reportInboxCopy } from '@/lib/i18n';
import { bankQuestion, type BankFilter } from '@/lib/question-bank';
import type { CatalogWorkspace } from '@/server/catalog-admin';
import type { Lang } from '@/types/domain';
import { changeQuestion, findQuestions, getQuestion, importQuestions } from './question-actions';

type Detail = NonNullable<Awaited<ReturnType<typeof getQuestion>>>;
type Results = NonNullable<Awaited<ReturnType<typeof findQuestions>>>;
const input = 'mt-1 block w-full min-w-0 rounded-xl border border-slate-300 bg-white p-3 text-sm font-normal disabled:bg-slate-50';
const button = 'min-h-11 rounded-xl border border-slate-200 px-4 py-2 text-sm font-bold hover:bg-slate-50 disabled:opacity-50';
const primary = 'min-h-11 rounded-xl bg-[var(--site-brand)] px-4 py-2 text-sm font-bold text-white hover:bg-blue-700 disabled:opacity-50';
const letters = ['A', 'B', 'C', 'D'];
const locales = ['en', 'hi'] as const;
const initial: BankFilter = { page: 0, state: 'all', query: '', chapter: '' };
const states = ['all', 'save', 'submit', 'approve', 'return', 'published'] as const;

function readFields(data: FormData) {
  const value = (key: string) => String(data.get(key) ?? '').trim() || null;
  const pair = (key: string) => ({ en: value(key + 'en'), hi: value(key + 'hi') });
  const options = (locale: Lang) => {
    const items = letters.map(letter => value(letter + locale));
    return items.some(Boolean) ? items : null;
  };
  const source = { exam: value('exam'), date: value('date'), shift: value('shift') };
  return {
    external_id: value('external'), chapter_slug: value('chapter'), text: pair('question'),
    options: { en: options('en'), hi: options('hi') }, correct_index: Number(data.get('key')),
    passage: pair('passage'), explanation: pair('explanation'), image_url: value('image'),
    links: { short: value('short'), doubt: value('doubt') }, part_d_variant: value('variant'),
    difficulty: value('difficulty') ? Number(value('difficulty')) : null,
    source: Object.values(source).some(Boolean) ? source : null,
  };
}

function Preview({ question, lang }: { question: Detail['question']; lang: Lang }) {
  const c = questionBankCopy[lang];
  return <div className="grid gap-3 py-3 sm:grid-cols-2">
    {locales.map(locale => question.text[locale] && <article key={locale} lang={locale}
      className="min-w-0 space-y-2 rounded-xl bg-slate-50 p-4 text-sm [overflow-wrap:anywhere]">
      <strong>{c[locale]}</strong>
      <RichText html={question.passage?.[locale] ?? ''} />
      <RichText html={question.text[locale] ?? ''} questionProse />
      {question.options[locale]?.map((option, i) => <div key={i} className={i === question.correct_index
        ? 'flex gap-2 rounded-lg bg-emerald-100 p-2 font-bold text-emerald-900' : 'flex gap-2 p-2'}>
        <span>{letters[i]}</span><RichText html={option} />
      </div>)}
      <RichText html={question.explanation?.[locale] ?? ''} />
    </article>)}
  </div>;
}

export function QuestionBank({ workspace, lang }: { workspace: CatalogWorkspace; lang: Lang }) {
  const c = questionBankCopy[lang];
  const review = faqReviewCopy[lang];
  const catalog = adminCatalogCopy[lang];
  const errCopy = formErrorCopy[lang];
  const messages = { ...review, ...catalog, ...c };
  const chapters = workspace.items.flatMap(item => item.live?.kind === 'chapter' ? [item.live] : []);
  const [filter, setFilter] = useState(initial);
  const [results, setResults] = useState<Results>();
  const [detail, setDetail] = useState<Detail>();
  const [mode, setMode] = useState<'list' | 'edit' | 'import'>('list');
  const [busy, start] = useTransition();
  const [dirty, setDirty] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<{ tone: FeedbackTone; message: string } | null>(null);
  const [batch, setBatch] = useState<{ data: unknown; count: number; sample: string[] }>();
  const [file, setFile] = useState<File>();
  const { confirm, dialog: confirmDialog } = useConfirmDialog(lang);
  const q = detail?.question;
  const actions = detail?.allowed ?? ['save'];
  const firstErrorField = Object.keys(fieldErrors)[0] ?? null;

  function mapQuestionPaths(paths: readonly string[]): Record<string, string> {
    const mapped: Record<string, string> = {};
    for (const rawPath of paths) {
      const clean = rawPath.replace(/^question\./, '');
      if (clean === 'external_id') mapped.external = errCopy.required;
      else if (clean === 'chapter_slug') mapped.chapter = errCopy.select;
      else if (clean === 'text') {
        mapped.questionen = errCopy.questionMissing;
        mapped.questionhi = errCopy.questionMissing;
      } else if (clean === 'text.en') mapped.questionen = errCopy.required;
      else if (clean === 'text.hi') mapped.questionhi = errCopy.required;
      else if (clean === 'options.en') {
        for (const letter of letters) mapped[letter + 'en'] = errCopy.optionsIncomplete;
      } else if (clean === 'options.hi') {
        for (const letter of letters) mapped[letter + 'hi'] = errCopy.optionsIncomplete;
      } else if (clean.startsWith('options.en.') || clean.startsWith('options.hi.')) {
        const [, loc, idx] = clean.split('.');
        const letter = letters[Number(idx)];
        if (letter && (loc === 'en' || loc === 'hi')) mapped[letter + loc] = errCopy.required;
      } else if (clean === 'correct_index') mapped.key = errCopy.select;
      else if (clean === 'part_d_variant') mapped.variant = errCopy.invalidValue;
      else if (clean === 'difficulty') mapped.difficulty = errCopy.number;
      else if (clean === 'image_url') mapped.image = errCopy.imageHost;
      else if (clean === 'links.short') mapped.short = errCopy.invalidValue;
      else if (clean === 'links.doubt') mapped.doubt = errCopy.invalidValue;
      else if (clean === 'source.exam') mapped.exam = errCopy.invalidValue;
      else if (clean === 'source.date') mapped.date = errCopy.invalidValue;
      else if (clean === 'source.shift') mapped.shift = errCopy.invalidValue;
      else if (clean === 'reason') mapped.reason = errCopy.reason;
    }
    return mapped;
  }
  const options = chapters.map(row => <option key={row.id} value={row.slug}>{lang === 'hi' ? row.nameHi : row.nameEn} · {row.slug}</option>);
  const stateName = (state: BankFilter['state']) => state === 'all' || state === 'published' ? c[state] : review.states[state];
  useEffect(() => {
    if (mode !== 'list') return;
    let active = true;
    setResults(undefined);
    findQuestions(filter).then(data => {
      if (!active) return;
      if (data) setResults(data);
      else setFeedback({ tone: 'error', message: c.failure });
    }).catch(() => { if (active) setFeedback({ tone: 'error', message: c.failure }); });
    return () => { active = false; };
  }, [mode, filter, c.failure]);

  function open(id?: string) {
    setFeedback(null);
    setFieldErrors({});
    setDirty(false);
    if (!id) {
      setDetail(undefined);
      setMode('edit');
      return;
    }
    start(async () => {
      const record = await getQuestion(id).catch(() => null);
      if (!record) return setFeedback({ tone: 'error', message: c.failure });
      setDetail(record);
      setMode('edit');
    });
  }

  function upload(preview: boolean) {
    start(async () => {
      try {
        if (!file || file.size > 65536) return setFeedback({ tone: 'error', message: c.large });
        const data: unknown = preview ? JSON.parse(await file.text()) : batch?.data;
        const result = await importQuestions(data, preview);
        if (result.status !== 'saved' || !('count' in result)) {
          const paths = 'fields' in result && result.fields ? result.fields.join(', ') : '';
          return setFeedback({ tone: 'error', message: messages[result.status] + ' ' + paths });
        }
        if (preview) {
          setBatch({ data, count: result.count, sample: result.sample });
          setFeedback(null);
        } else {
          setBatch(undefined);
          setFilter(initial);
          setFeedback({ tone: 'success', message: c.imported + ' · ' + result.count });
          setMode('list');
        }
      } catch (error) {
        setFeedback({ tone: 'error', message: error instanceof SyntaxError ? c.invalid : review.failed });
      }
    });
  }

  return <>
  <ReportInbox lang={lang} blocked={busy || dirty || mode === 'import'} open={id => {
    open(id);
    document.getElementById('questions')?.scrollIntoView({ block: 'start' });
  }} />
  <section id="questions" className="site-card scroll-mt-24 space-y-4 p-5 sm:p-6">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-xl font-extrabold">{c.title}</h2>
      {mode === 'list' ? workspace.editable && <div className="flex flex-wrap gap-2">
        <button className={button} disabled={busy} onClick={() => { setBatch(undefined); setFile(undefined); setFeedback(null); setMode('import'); }}>
          <FileUp className="mr-1 inline" size={16} />{c.upload}</button>
        <button className={primary} disabled={busy} onClick={() => open()}><Plus className="mr-1 inline" size={16} />{c.add}</button>
      </div> : <button className={button} disabled={busy} onClick={async () => {
        if (dirty && !(await confirm({ message: catalog.discard, tone: 'danger' }))) return;
        setMode('list'); setFeedback(null); setDirty(false);
      }}>{c.cancel}</button>}
    </div>
    {mode === 'list' && <>
      <form className="grid items-end gap-2 text-sm font-semibold sm:grid-cols-2 xl:grid-cols-[1fr_1fr_10rem_auto]"
        onSubmit={event => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          setFeedback(null);
          setFilter({ page: 0, query: String(data.get('search')), chapter: String(data.get('chapter')),
            state: states.find(state => state === data.get('state')) ?? 'all' });
        }}>
        <label>{c.search}<input className={input} type="search" name="search" maxLength={250} defaultValue={filter.query} /></label>
        <label className="min-w-0">{c.topic}<select className={input} name="chapter" defaultValue={filter.chapter}>
          <option value="">{c.any}</option>{options}</select></label>
        <select className={input} aria-label={c.all} name="state" defaultValue={filter.state}>
          {states.map(key => <option key={key} value={key}>{stateName(key)}</option>)}</select>
        <button className={primary} disabled={busy}>{c.filter}</button>
      </form>
      {!results && !feedback?.message && <p>{c.load}</p>}
      {results && <div className="max-h-96 divide-y divide-slate-100 overflow-auto">
        {!results.rows.length && <p className="py-3 text-sm">{c.empty}</p>}
        {results.rows.map(item => <button key={item.id} className="flex w-full flex-wrap items-center justify-between gap-2 rounded-lg p-3 text-left text-sm hover:bg-blue-50"
          disabled={busy} onClick={() => open(item.id)}>
          <span className="min-w-0 flex-1 basis-48 [overflow-wrap:anywhere]">
            <strong className="block text-xs text-blue-700">{item.external}</strong>
            {item.title.replace(/<[^>]*>/g, ' ')}
            <span className="block text-xs text-slate-500">{item.chapter}</span>
          </span><span className="rounded-lg bg-slate-100 px-2 py-1 text-xs font-bold">{stateName(item.state)}</span>
        </button>)}
      </div>}
      <div className="flex items-center justify-between text-sm">
        <button className={button} disabled={!filter.page || busy} onClick={() => setFilter({ ...filter, page: filter.page - 1 })}>{c.previous}</button>
        {filter.page + 1}
        <button className={button} disabled={!results?.more || busy} onClick={() => setFilter({ ...filter, page: filter.page + 1 })}>{c.next}</button>
      </div>
    </>}
    {mode === 'import' && <div className="space-y-3 text-sm">
      <p>{c.importHint}</p>
      <input type="file" accept=".json,application/json" className={input} aria-label={c.upload} disabled={busy}
        onChange={e => { setFile(e.target.files?.[0]); setBatch(undefined); setFeedback(null); }} />
      {batch && <p className="break-words">{c.checked} · {batch.count} · {batch.sample.join(', ')}</p>}
      <button className={primary} disabled={!file || busy} onClick={() => upload(!batch)}>{batch ? c.import : c.check}</button>
    </div>}
    {mode === 'edit' && <form key={detail?.expected ?? detail?.id ?? 'new'} noValidate className="space-y-4 text-sm font-semibold"
      onChange={e => {
        const targetName = (e.target as HTMLElement).getAttribute('name');
        if (targetName && fieldErrors[targetName]) {
          setFieldErrors(prev => {
            const next = { ...prev };
            delete next[targetName];
            return next;
          });
        }
        if (targetName !== 'reason') setDirty(true);
      }}
      onSubmit={async e => {
        e.preventDefault();
        const action = (e.nativeEvent as SubmitEvent).submitter?.getAttribute('value');
        if (!action || busy || (dirty && action !== 'save')) return;
        const data = new FormData(e.currentTarget);
        if (action === 'return' && !String(data.get('reason') ?? '').trim()) {
          setFieldErrors({ reason: errCopy.reason });
          setFeedback({ tone: 'error', message: errCopy.reason });
          return;
        }
        if (action === 'save') {
          const parsed = bankQuestion.safeParse(readFields(data));
          if (!parsed.success) {
            const issuePaths = parsed.error.issues.map(issue => issue.path.map(String).join('.'));
            setFieldErrors(mapQuestionPaths(issuePaths));
            setFeedback({ tone: 'error', message: c.invalid });
            return;
          }
        }
        if (action === 'direct' && !(await confirm({ message: review.confirm, tone: 'danger' }))) return;
        const id = detail?.id ?? crypto.randomUUID();
        const command = { id, expected: detail?.expected ?? null, baseline: detail?.baseline ?? '', action,
          ...(action === 'save' && { question: readFields(data) }), ...(action === 'return' && { reason: data.get('reason') }) };
        setFieldErrors({});
        start(async () => {
          try {
            const result = await changeQuestion(command);
            const paths = 'fields' in result && result.fields ? result.fields.join(', ') : '';
            if (result.status === 'invalid' && 'fields' in result && result.fields) {
              setFieldErrors(mapQuestionPaths(result.fields));
            } else if (result.status === 'duplicate') {
              setFieldErrors({ external: errCopy.duplicate });
            } else if (result.status === 'chapter') {
              setFieldErrors({ chapter: errCopy.chapter });
            }
            setFeedback({
              tone: result.status === 'saved' ? 'success' : 'error',
              message: messages[result.status] + (paths ? ' ' + paths : ''),
            });
            if (result.status === 'saved' || result.status === 'cache') {
              const fresh = await getQuestion(id);
              if (!fresh) return setFeedback({ tone: 'error', message: c.failure });
              setDetail(fresh); setDirty(false);
            }
          } catch { setFeedback({ tone: 'error', message: review.failed }); }
        });
      }}>
      {detail && <>
        {detail.needsEdit && <p className="rounded-xl bg-blue-50 p-3 text-blue-800">{reportInboxCopy[lang].edit}</p>}
        <details open={!workspace.editable}><summary className="cursor-pointer text-blue-700">{c.preview}</summary>
          <Preview question={detail.question} lang={lang} /></details>
        {detail.original && <details><summary className="cursor-pointer text-blue-700">{c.old}</summary>
          <Preview question={detail.original} lang={lang} /></details>}
        <p className="break-words text-xs text-slate-600">{c.impact} · {detail.papers.length} {detail.papers.join(', ')}</p>
      </>}
      <p className="font-normal text-slate-600">{c.hint}</p>
      <fieldset disabled={!workspace.editable || busy} className="min-w-0 space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label={c.external} required error={fieldErrors.external} alert={firstErrorField === 'external'}>
            {(controlProps) => <input {...controlProps} name="external" className={input} required maxLength={250} readOnly={!!detail} defaultValue={q?.external_id} />}
          </FormField>
          <FormField label={c.topic} required error={fieldErrors.chapter} alert={firstErrorField === 'chapter'}>
            {(controlProps) => <select {...controlProps} className={input} name="chapter" required defaultValue={q?.chapter_slug ?? ''}>
              <option disabled value="">{c.topic}</option>{options}</select>}
          </FormField>
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          {locales.map(locale => <div key={locale} className="min-w-0 space-y-2 rounded-xl bg-slate-50 p-3">
            <h3 className="font-bold text-blue-800">{c[locale]}</h3>
            <FormField label={c.passage} error={fieldErrors['passage' + locale]} alert={firstErrorField === 'passage' + locale}>
              {(controlProps) => <textarea {...controlProps} className={input} name={'passage' + locale} defaultValue={q?.passage?.[locale] ?? ''} />}
            </FormField>
            <FormField label={c.question} error={fieldErrors['question' + locale]} alert={firstErrorField === 'question' + locale}>
              {(controlProps) => <textarea {...controlProps} className={input} rows={3} name={'question' + locale} defaultValue={q?.text[locale] ?? ''} />}
            </FormField>
            {letters.map((letter, i) => (
              <FormField key={letter} label={`${c.answer} ${letter}`} error={fieldErrors[letter + locale]} alert={firstErrorField === letter + locale}>
                {(controlProps) => <input {...controlProps} className={input} name={letter + locale} defaultValue={q?.options[locale]?.[i] ?? ''} />}
              </FormField>
            ))}
            <FormField label={c.explanation} error={fieldErrors['explanation' + locale]} alert={firstErrorField === 'explanation' + locale}>
              {(controlProps) => <textarea {...controlProps} className={input} name={'explanation' + locale} defaultValue={q?.explanation?.[locale] ?? ''} />}
            </FormField>
          </div>)}
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <FormField label={c.key} required error={fieldErrors.key} alert={firstErrorField === 'key'}>
            {(controlProps) => <select {...controlProps} name="key" className={input} required defaultValue={q?.correct_index ?? ''}>
              <option value="" disabled>{c.key}</option>{letters.map((letter, i) => <option key={letter} value={i}>{letter}</option>)}</select>}
          </FormField>
          <FormField label={c.variant} error={fieldErrors.variant} alert={firstErrorField === 'variant'}>
            {(controlProps) => <select {...controlProps} name="variant" className={input} defaultValue={q?.part_d_variant ?? ''}>
              <option value="">{c.none}</option><option value="english">{c.en}</option><option value="hindi">{c.hi}</option></select>}
          </FormField>
          <FormField label={c.difficulty} error={fieldErrors.difficulty} alert={firstErrorField === 'difficulty'}>
            {(controlProps) => <input {...controlProps} type="number" name="difficulty" className={input} defaultValue={q?.difficulty ?? ''} />}
          </FormField>
        </div>
        <details><summary className="cursor-pointer text-blue-700">{c.more}</summary>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {(['image','short','doubt','exam','date','shift'] as const).map(key => (
              <FormField key={key} label={c[key]} error={fieldErrors[key]} alert={firstErrorField === key}>
                {(controlProps) => <input {...controlProps} className={input} name={key} type={key === 'date' ? 'date' : 'text'}
                  defaultValue={(key === 'image' ? q?.image_url : key === 'short' || key === 'doubt' ? q?.links?.[key] : q?.source?.[key]) ?? ''} />}
              </FormField>
            ))}
          </div>
        </details>
      </fieldset>
      {detail?.allowed.includes('return') && (
        <FormField label={review.reason} required error={fieldErrors.reason} alert={firstErrorField === 'reason'}>
          {(controlProps) => <textarea {...controlProps} className={input} name="reason" maxLength={500} />}
        </FormField>
      )}
      {dirty && <p className="text-xs text-slate-600">{review.saveFirst}</p>}
      <div className="flex flex-wrap gap-2">{actions.map(action => <button key={action} value={action} disabled={busy || (action !== 'save' && dirty)}
        className={action === 'direct' || action === 'return' ? button : primary}>{review.actions[action]}</button>)}</div>
      {!!detail?.history.length && <div className="divide-y text-xs">
        <h3 className="py-2 text-sm">{review.history}</h3>
        {detail.history.map(item => <p key={item.sequence} className="py-2">
          {item.action === 'publish' ? c.published : review.states[item.action]} · {new Date(item.createdAt).toLocaleString(
            lang === 'hi' ? 'hi-IN' : 'en-IN', { timeZone: 'Asia/Kolkata' })} {item.reason}
        </p>)}
      </div>}
    </form>}
    <FormFeedback tone={feedback?.tone} message={feedback?.message} className="break-words" />
    {confirmDialog}
  </section>
  </>;
}
