'use client';

import { Suspense, useEffect, useRef, useState, type FormEvent } from 'react';
import { useSearchParams } from 'next/navigation';
import { FormFeedback, type FeedbackTone } from '@/components/FormFeedback';
import { FormField } from '@/components/FormField';
import { API_ROUTES } from '@/config/routes';
import { contactReportCopy as copy, formErrorCopy } from '@/lib/i18n';
import { EXAM_HUBS } from '@/config/exams';
import type { Lang } from '@/types/domain';

import {
  buildQuestionReport, issueTypes as ISSUE_TYPES, reportContext, supportEmail as SUPPORT_EMAIL,
} from '@/lib/question-report';

const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() || '';
const TURNSTILE_SCRIPT_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

interface TurnstileRenderOptions {
  sitekey: string;
  size?: 'invisible' | 'normal' | 'compact' | 'flexible';
  execution?: 'render' | 'execute';
  callback?: (token: string) => void;
  'error-callback'?: () => void;
  'expired-callback'?: () => void;
}

interface TurnstileApi {
  render: (container: HTMLElement, options: TurnstileRenderOptions) => string;
  execute: (widgetId: string) => void;
  reset: (widgetId: string) => void;
  remove: (widgetId: string) => void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

let turnstileScriptPromise: Promise<TurnstileApi | null> | null = null;

function loadTurnstileApi(): Promise<TurnstileApi | null> {
  if (typeof window === 'undefined') return Promise.resolve(null);
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (turnstileScriptPromise) return turnstileScriptPromise;

  turnstileScriptPromise = new Promise((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${TURNSTILE_SCRIPT_SRC}"]`,
    );
    const finish = () => resolve(window.turnstile ?? null);
    if (existing) {
      existing.addEventListener('load', finish, { once: true });
      existing.addEventListener('error', () => resolve(null), { once: true });
      return;
    }
    const script = document.createElement('script');
    script.src = TURNSTILE_SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.addEventListener('load', finish, { once: true });
    script.addEventListener('error', () => resolve(null), { once: true });
    document.head.appendChild(script);
  });

  return turnstileScriptPromise;
}

function ReportQuery({ onQuery }: { onQuery: (query: string) => void }) {
  const params = useSearchParams();
  const query = params.toString();
  useEffect(() => onQuery(query), [onQuery, query]);
  return null;
}

function ReportFields({
  context,
  uiLang = 'en',
}: {
  context: ReturnType<typeof reportContext>;
  uiLang?: Lang;
}) {
  const errCopy = formErrorCopy[uiLang];
  const [exam, setExam] = useState(context.exam);
  const [paper, setPaper] = useState(context.paper);
  const [questionNo, setQuestionNo] = useState(context.questionNo);
  const [lang, setLang] = useState(context.lang);
  const [issueType, setIssueType] = useState<string>(ISSUE_TYPES[0]);
  const [details, setDetails] = useState('');
  const [feedback, setFeedback] = useState<{ tone: FeedbackTone; message: string } | null>(null);
  const [showValidation, setShowValidation] = useState(false);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState('');
  const [opened, setOpened] = useState('');
  const turnstileContainerRef = useRef<HTMLDivElement | null>(null);
  const turnstileWidgetIdRef = useRef<string | null>(null);
  const turnstileResolveRef = useRef<((token: string | null) => void) | null>(null);
  const report = buildQuestionReport({ exam, paper, questionNo, lang, issueType, details }, context);
  const duplicate = !!report && report.summary === opened;
  const validation = exam === 'other'
    ? 'Describe the issue and use a positive question number if provided.'
    : 'Enter the paper and a question number between 1 and 9999.';
  const trimmedQuestionNo = questionNo.trim();
  const validQuestionNo = /^[1-9]\d{0,3}$/.test(trimmedQuestionNo);
  const paperInvalid = showValidation && exam !== 'other' && !paper.trim();
  const questionNoInvalid =
    showValidation &&
    (exam !== 'other' ? !validQuestionNo : trimmedQuestionNo.length > 0 && !validQuestionNo);
  const detailsInvalid = showValidation && exam === 'other' && !details.trim();
  const paperError = paperInvalid ? errCopy.reportPaper : undefined;
  const questionNoError = questionNoInvalid ? errCopy.reportQuestionNo : undefined;
  const detailsError = detailsInvalid ? errCopy.reportDetails : undefined;
  const firstErrorField = paperError
    ? 'paper'
    : questionNoError
      ? 'questionNo'
      : detailsError
        ? 'details'
        : null;
  const fieldClass = (invalid: boolean) =>
    `w-full rounded-xl border px-3 py-2.5 max-sm:min-h-[44px] text-sm text-slate-900 outline-none ${
      invalid
        ? 'border-rose-300 bg-white focus:border-rose-400'
        : 'border-[var(--site-control-border)] bg-slate-50 focus:border-blue-500 focus:bg-white'
    }`;
  const textareaClass = (invalid: boolean) =>
    `w-full rounded-xl border px-3 py-2 text-sm text-slate-900 outline-none ${
      invalid
        ? 'border-rose-300 bg-white focus:border-rose-400'
        : 'border-[var(--site-control-border)] bg-slate-50 focus:border-blue-500 focus:bg-white'
    }`;

  useEffect(() => {
    if (!TURNSTILE_SITE_KEY) return;
    let active = true;
    void loadTurnstileApi().then((api) => {
      if (!active || !api || !turnstileContainerRef.current) return;
      turnstileWidgetIdRef.current = api.render(turnstileContainerRef.current, {
        sitekey: TURNSTILE_SITE_KEY,
        size: 'invisible',
        execution: 'execute',
        callback: (token) => {
          turnstileResolveRef.current?.(token);
          turnstileResolveRef.current = null;
        },
        'error-callback': () => {
          turnstileResolveRef.current?.(null);
          turnstileResolveRef.current = null;
        },
        'expired-callback': () => {
          turnstileResolveRef.current?.(null);
          turnstileResolveRef.current = null;
        },
      });
    });
    return () => {
      active = false;
      turnstileResolveRef.current?.(null);
      turnstileResolveRef.current = null;
      if (turnstileWidgetIdRef.current && window.turnstile) {
        window.turnstile.remove(turnstileWidgetIdRef.current);
        turnstileWidgetIdRef.current = null;
      }
    };
  }, []);

  async function requestTurnstileToken(): Promise<string | null> {
    if (!TURNSTILE_SITE_KEY) return null;
    const api = await loadTurnstileApi();
    const widgetId = turnstileWidgetIdRef.current;
    if (!api || !widgetId) return null;

    return new Promise((resolve) => {
      const timeout = window.setTimeout(() => {
        if (turnstileResolveRef.current) {
          turnstileResolveRef.current = null;
          resolve(null);
        }
      }, 10_000);
      turnstileResolveRef.current = (token) => {
        window.clearTimeout(timeout);
        resolve(token);
      };
      api.reset(widgetId);
      api.execute(widgetId);
    });
  }

  async function handleCopy() {
    if (!report) {
      setShowValidation(true);
      setFeedback({ tone: 'error', message: validation });
      return;
    }
    setShowValidation(false);
    try {
      await navigator.clipboard.writeText(report.summary);
      setFeedback({
        tone: 'success',
        message: 'Copied. Paste the report into your email to ' + SUPPORT_EMAIL + '.',
      });
    } catch {
      setFeedback({
        tone: 'error',
        message: 'Clipboard unavailable. Select the report text below and copy it manually.',
      });
    }
  }

  async function submitReport(event: FormEvent) {
    event.preventDefault();
    if (!report) {
      setShowValidation(true);
      setFeedback({ tone: 'error', message: validation });
      return;
    }
    setShowValidation(false);
    if (sending || sent === report.summary) return;
    setSending(true);
    setFeedback(null);
    try {
      const turnstileToken = TURNSTILE_SITE_KEY ? await requestTurnstileToken() : null;
      if (TURNSTILE_SITE_KEY && !turnstileToken) {
        setFeedback({ tone: 'error', message: copy.verificationFailed });
        return;
      }
      const response = await fetch(API_ROUTES.questionReports, {
        method: 'POST', credentials: 'omit', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          turnstileToken ? { ...report.input, turnstileToken } : report.input,
        ),
      });
      if (response.status === 429) {
        setFeedback({ tone: 'error', message: copy.rateLimited });
        return;
      }
      if (response.status === 403) {
        setFeedback({ tone: 'error', message: copy.verificationFailed });
        return;
      }
      if (!response.ok || !(await response.json()).ok) throw new Error();
      setSent(report.summary);
      setFeedback({ tone: 'success', message: copy.received });
    } catch { setFeedback({ tone: 'error', message: copy.failed }); }
    finally {
      if (turnstileWidgetIdRef.current && window.turnstile) {
        window.turnstile.reset(turnstileWidgetIdRef.current);
      }
      setSending(false);
    }
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!report) {
      setShowValidation(true);
      setFeedback({ tone: 'error', message: validation });
      return;
    }
    setShowValidation(false);
    if (duplicate) {
      setFeedback({
        tone: 'error',
        message: 'You already requested this draft. Check your email app or copy the report below.',
      });
      return;
    }
    if (report.href.length > 2000) {
      setFeedback({
        tone: 'error',
        message: 'This draft may be too long for your email app. Copy the report below or shorten the details.',
      });
      return;
    }
    setOpened(report.summary);
    setFeedback({
      tone: 'success',
      message: 'Send the draft in your email app to finish. If it did not open, copy the report below.',
    });
    window.location.href = report.href;
  }

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-blue-200 bg-blue-50/70 p-4 text-sm text-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="font-bold text-slate-900">Direct Support Email: </span>
          <a
            href={`mailto:${SUPPORT_EMAIL}`}
            className="inline-flex items-center max-sm:min-h-[44px] font-mono font-bold text-blue-700 underline underline-offset-2 hover:text-blue-900"
          >
            {SUPPORT_EMAIL}
          </a>
        </div>
        <span className="text-xs font-medium text-slate-600">
          No login or social account required
        </span>
      </div>

      <form
        id="question-report-form"
        noValidate
        onSubmit={submitReport}
        onChange={() => {
          setFeedback(null);
          setShowValidation(false);
        }}
        className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4"
      >
        <fieldset disabled={sending} className="min-w-0 space-y-4">
          <legend className="sr-only">{errCopy.reportLegend}</legend>
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">
              Report a Question or Answer-Key Error
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
              {copy.hint}
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <FormField
              label="Exam"
              className="space-y-1"
              labelClassName="text-xs font-semibold text-slate-700"
            >
              {(controlProps) => (
                <select
                  {...controlProps}
                  value={exam}
                  onChange={(e) => setExam(e.target.value)}
                  className="w-full rounded-xl border border-[var(--site-control-border)] bg-slate-50 px-3 py-2.5 max-sm:min-h-[44px] text-sm text-slate-900 outline-none focus:border-blue-500 focus:bg-white"
                >
                  {EXAM_HUBS.map((hub) => (
                    <option key={hub.id} value={hub.id}>
                      {hub.name}
                    </option>
                  ))}
                  <option value="daily-quiz">Daily Quiz</option>
                  <option value="other">Other / Site Issue</option>
                </select>
              )}
            </FormField>

            <FormField
              label="Paper / Shift Slug or Title"
              required={exam !== 'other'}
              error={paperError}
              alert={firstErrorField === 'paper'}
              className="space-y-1"
              labelClassName="text-xs font-semibold text-slate-700"
            >
              {(controlProps) => (
                <input
                  {...controlProps}
                  type="text"
                  maxLength={250}
                  required={exam !== 'other'}
                  value={paper}
                  onChange={(e) => setPaper(e.target.value)}
                  placeholder="e.g. 16 Mar 2026 Shift 1"
                  className={fieldClass(paperInvalid)}
                />
              )}
            </FormField>

            <FormField
              label="Question Number"
              required={exam !== 'other'}
              error={questionNoError}
              alert={firstErrorField === 'questionNo'}
              className="space-y-1"
              labelClassName="text-xs font-semibold text-slate-700"
            >
              {(controlProps) => (
                <input
                  {...controlProps}
                  type="text"
                  inputMode="numeric"
                  maxLength={4}
                  required={exam !== 'other'}
                  value={questionNo}
                  onChange={(e) => setQuestionNo(e.target.value)}
                  placeholder="e.g. 14"
                  className={fieldClass(questionNoInvalid)}
                />
              )}
            </FormField>

            <FormField
              label="Paper Language"
              className="space-y-1"
              labelClassName="text-xs font-semibold text-slate-700"
            >
              {(controlProps) => (
                <select
                  {...controlProps}
                  value={lang}
                  onChange={(e) => setLang(e.target.value)}
                  className="w-full rounded-xl border border-[var(--site-control-border)] bg-slate-50 px-3 py-2.5 max-sm:min-h-[44px] text-sm text-slate-900 outline-none focus:border-blue-500 focus:bg-white"
                >
                  <option value="en">English</option>
                  <option value="hi">Hindi (हिंदी)</option>
                </select>
              )}
            </FormField>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              label="Issue Type"
              className="space-y-1"
              labelClassName="text-xs font-semibold text-slate-700"
            >
              {(controlProps) => (
                <select
                  {...controlProps}
                  value={issueType}
                  onChange={(e) => setIssueType(e.target.value)}
                  className="w-full rounded-xl border border-[var(--site-control-border)] bg-slate-50 px-3 py-2.5 max-sm:min-h-[44px] text-sm text-slate-900 outline-none focus:border-blue-500 focus:bg-white"
                >
                  {ISSUE_TYPES.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              )}
            </FormField>

            <FormField
              label="What looks wrong / Expected correction"
              required={exam === 'other'}
              error={detailsError}
              alert={firstErrorField === 'details'}
              className="space-y-1"
              labelClassName="text-xs font-semibold text-slate-700"
            >
              {(controlProps) => (
                <textarea
                  {...controlProps}
                  rows={2}
                  required={exam === 'other'}
                  maxLength={500}
                  value={details}
                  onChange={(e) => setDetails(e.target.value)}
                  placeholder="Share why the current option or translation seems wrong..."
                  className={textareaClass(detailsInvalid)}
                />
              )}
            </FormField>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit" disabled={!!report && sent === report.summary}
              className="site-button disabled:opacity-60 px-5 py-2.5 max-sm:min-h-[44px] text-xs sm:text-sm font-bold text-white transition-colors"
            >
              {sending ? copy.sending : copy.send}
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              className="rounded-xl border border-[var(--site-control-border)] bg-slate-50 hover:bg-slate-100 px-4 py-2.5 max-sm:min-h-[44px] text-xs sm:text-sm font-semibold text-slate-800 transition-colors"
            >
              Prepare Email ({SUPPORT_EMAIL}) &rarr;
            </button>
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="rounded-xl border border-[var(--site-control-border)] bg-white hover:bg-slate-50 px-4 py-2.5 max-sm:min-h-[44px] text-xs sm:text-sm font-semibold text-slate-800 transition-colors"
            >
              Copy Report Summary
            </button>
          </div>

        </fieldset>
        {TURNSTILE_SITE_KEY && (
          <div ref={turnstileContainerRef} aria-hidden="true" className="hidden" />
        )}
        <FormFeedback variant="banner" tone={feedback?.tone} message={feedback?.message} />
        {report && (
          <label className="block space-y-1 text-xs font-semibold text-slate-700">
            <span>Report preview</span>
            <textarea
              readOnly
              rows={report.summary.split('\n').length}
              value={report.summary}
              onFocus={(event) => event.target.select()}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900"
            />
          </label>
        )}
      </form>
    </div>
  );
}

export function ContactReportForm({ lang = 'en' }: { lang?: Lang } = {}) {
  const [query, setQuery] = useState('');
  return (
    <>
      <Suspense fallback={null}>
        <ReportQuery onQuery={setQuery} />
      </Suspense>
      <ReportFields key={query} context={reportContext(new URLSearchParams(query))} uiLang={lang} />
    </>
  );
}
