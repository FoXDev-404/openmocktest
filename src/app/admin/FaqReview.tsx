'use client';

import { useState, useTransition } from 'react';
import { useConfirmDialog } from '@/components/ConfirmDialog';
import { FormFeedback } from '@/components/FormFeedback';
import { FormField } from '@/components/FormField';
import { HOME_FAQS } from '@/config/home';
import { faqReviewCopy, formErrorCopy } from '@/lib/i18n';
import type { FaqCommand, FaqContent, FaqResult } from '@/lib/faq-review';
import type { FaqHistory } from '@/server/faq-review';
import type { Lang } from '@/types/domain';
import { updateFaq } from './actions';
import { ReleasePanel } from './ReleasePanel';

export type FaqWorkspace = { history: FaqHistory; allowed: FaqCommand['action'][] };
const fields = ['questionEn', 'answerEn', 'questionHi', 'answerHi'] as const;
const input = 'mt-1 w-full rounded-xl border border-slate-300 bg-white p-3 text-sm font-normal text-slate-900';
const date = (lang: Lang) => new Intl.DateTimeFormat(lang === 'hi' ? 'hi-IN' : 'en-IN', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata',
});

function Preview({ content, lang }: { content: FaqContent; lang: Lang }) {
  const missing = faqReviewCopy[lang].missing;
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {(['en', 'hi'] as const).map(locale => (
        <div key={locale} lang={locale} className="min-w-0 rounded-2xl bg-white border border-slate-200 p-4 [overflow-wrap:anywhere]">
          <p className="font-display font-bold text-slate-900 text-sm sm:text-base">
            {(locale === 'en' ? content.questionEn : content.questionHi) || missing}
          </p>
          <p className="mt-2 text-slate-600 text-sm leading-relaxed">
            {(locale === 'en' ? content.answerEn : content.answerHi) || missing}
          </p>
        </div>
      ))}
    </div>
  );
}

export function FaqReview({ workspace, lang }: { workspace: FaqWorkspace; lang: Lang }) {
  const { history, allowed } = workspace;
  const current = history[0]?.event;
  const initial = current?.content ?? {
    questionEn: HOME_FAQS[0]?.question ?? '', answerEn: HOME_FAQS[0]?.answer ?? '',
    questionHi: '', answerHi: '',
  };
  const [content, setContent] = useState(initial);
  const [reason, setReason] = useState('');
  const [error, setError] = useState<Exclude<FaqResult, 'saved'>>();
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<(typeof fields)[number] | 'reason', string>>>({});
  const [pending, start] = useTransition();
  const { confirm, dialog: confirmDialog } = useConfirmDialog(lang);
  const c = faqReviewCopy[lang];
  const errCopy = formErrorCopy[lang];
  const dirty = fields.some(field => content[field] !== initial[field]);
  const complete = fields.every(field => content[field].trim());
  const format = date(lang);
  const firstErrorField = fields.find(field => Boolean(fieldErrors[field])) ?? (fieldErrors.reason ? 'reason' : null);

  function clearFieldError(key: (typeof fields)[number] | 'reason') {
    if (!fieldErrors[key]) return;
    setFieldErrors(prev => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }

  async function act(action: FaqCommand['action']) {
    if (action === 'save' && !fields.some(field => content[field].trim())) {
      setFieldErrors({
        questionEn: errCopy.required,
        answerEn: errCopy.required,
        questionHi: errCopy.required,
        answerHi: errCopy.required,
      });
      setError('invalid');
      return;
    }
    if (action === 'submit' && !complete) {
      const next: Partial<Record<(typeof fields)[number], string>> = {};
      for (const field of fields) {
        if (!content[field].trim()) next[field] = errCopy.required;
      }
      setFieldErrors(next);
      setError('invalid');
      return;
    }
    if (action === 'return' && !reason.trim()) {
      setFieldErrors({ reason: errCopy.reason });
      setError('invalid');
      return;
    }
    if (action === 'direct' && !(await confirm({ message: c.confirm, tone: 'danger' }))) return;
    const expected = current?.id ?? null;
    const command: FaqCommand = action === 'save' ? { action, expected, content }
      : action === 'return' ? { action, expected, reason } : { action, expected };
    setError(undefined);
    setFieldErrors({});
    start(async () => {
      try {
        const result = await updateFaq(command);
        if (result !== 'saved') {
          if (result === 'invalid') {
            if (action === 'return') {
              setFieldErrors({ reason: errCopy.reason });
            } else {
              const next: Partial<Record<(typeof fields)[number], string>> = {};
              for (const field of fields) {
                if (!content[field].trim()) next[field] = errCopy.required;
              }
              setFieldErrors(Object.keys(next).length ? next : { questionEn: errCopy.invalidValue });
            }
          }
          setError(result);
        }
      } catch {
        setError('failed');
      }
    });
  }

  return (
    <section id="faq-review" className="site-card scroll-mt-24 space-y-5 p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-extrabold">{c.title}</h2>
        <span role="status" className="rounded-xl bg-slate-100 px-3 py-2 text-sm font-bold">
          {current ? c.version + ' ' + current.version + ' · ' + c.states[current.action] : c.original}
        </span>
      </div>
      {current?.reason && <p className="break-words text-sm font-semibold">{c.reason} · {current.reason}</p>}
      <ReleasePanel lang={lang} />
      {allowed.includes('save') && (
        <div className="grid gap-3 sm:grid-cols-2">
          {fields.map(field => {
            const question = field.startsWith('question');
            return (
              <FormField
                key={field}
                label={c[field]}
                required
                error={fieldErrors[field]}
                alert={firstErrorField === field}
                labelClassName="text-sm font-bold"
              >
                {(controlProps) => (
                  <textarea
                    {...controlProps}
                    className={input}
                    lang={field.endsWith('Hi') ? 'hi' : 'en'}
                    value={content[field]}
                    disabled={pending}
                    rows={question ? 2 : 4}
                    maxLength={question ? 300 : 2000}
                    onChange={e => {
                      clearFieldError(field);
                      setContent({ ...content, [field]: e.target.value });
                    }}
                  />
                )}
              </FormField>
            );
          })}
        </div>
      )}
      <div className="space-y-2">
        <h3 className="font-bold">{c.preview}</h3>
        <Preview content={content} lang={lang} />
      </div>
      {allowed.includes('return') && (
        <FormField
          label={c.reason}
          required
          error={fieldErrors.reason}
          alert={firstErrorField === 'reason'}
          labelClassName="text-sm font-bold"
        >
          {(controlProps) => (
            <textarea
              {...controlProps}
              className={input}
              rows={2}
              value={reason}
              maxLength={500}
              disabled={pending}
              onChange={e => {
                clearFieldError('reason');
                setReason(e.target.value);
              }}
            />
          )}
        </FormField>
      )}
      {!current && <p className="text-sm text-slate-600">{c.waiting}</p>}
      {allowed.includes('save') && (!complete || dirty) && (
        <p className="text-sm text-slate-600">{complete ? c.saveFirst : c.complete}</p>
      )}
      {error && <FormFeedback tone="error" message={c[error]} className="font-bold" />}
      {allowed.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {allowed.map(action => (
            <button key={action} type="button" onClick={() => void act(action)}
              disabled={pending || (action === 'save' ? Boolean(current) && !dirty : dirty) || (action === 'return' && !reason.trim())}
              className={action === 'direct' || action === 'return'
                ? 'min-h-11 rounded-xl border border-slate-300 px-4 text-sm font-bold disabled:opacity-50'
                : 'min-h-11 rounded-xl bg-blue-700 px-4 text-sm font-bold text-white hover:bg-blue-800 disabled:opacity-50'}>
              {c.actions[action]}
            </button>
          ))}
        </div>
      )}
      {history.length > 0 && (
        <details className="border-t border-slate-200 pt-2">
          <summary className="cursor-pointer py-3 font-bold">{c.history}</summary>
          {history.map(({ event, name }) => (
            <details key={event.id} className="border-t border-slate-200 py-2 text-sm">
              <summary className="cursor-pointer break-words py-2">
                {c.version} {event.version} · {c.states[event.action]} · {name || event.actorId} · {format.format(event.createdAt)}
              </summary>
              {event.reason && <p className="mb-3 break-words">{c.reason} · {event.reason}</p>}
              <Preview content={event.content} lang={lang} />
            </details>
          ))}
        </details>
      )}
      {confirmDialog}
    </section>
  );
}
