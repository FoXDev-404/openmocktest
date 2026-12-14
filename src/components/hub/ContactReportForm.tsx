'use client';

import { Suspense, useEffect, useMemo, useState, type FormEvent } from 'react';
import { useSearchParams } from 'next/navigation';
import { EXAM_HUBS } from '@/config/exams';

const SUPPORT_EMAIL = 'support@openmocktest.com';

const ISSUE_TYPES = [
  'Incorrect Answer Key',
  'Option / Question Typo',
  'Hindi / English Translation Issue',
  'Missing / Unclear Diagram',
  'Other Feedback',
] as const;

function ReportFormInner() {
  const params = useSearchParams();
  const [exam, setExam] = useState(params.get('exam') ?? 'rrb-ntpc');
  const [paper, setPaper] = useState(params.get('paper') ?? '');
  const [questionNo, setQuestionNo] = useState(params.get('q') ?? '');
  const [lang, setLang] = useState(params.get('lang') === 'hi' ? 'hi' : 'en');
  const [issueType, setIssueType] = useState<string>(ISSUE_TYPES[0]);
  const [details, setDetails] = useState('');
  const [copied, setCopied] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    const qExam = params.get('exam');
    const qPaper = params.get('paper');
    const qNum = params.get('q');
    const qLang = params.get('lang');
    if (qExam) setExam(qExam);
    if (qPaper) setPaper(qPaper);
    if (qNum) setQuestionNo(qNum);
    if (qLang === 'hi' || qLang === 'en') setLang(qLang);
  }, [params]);

  const examName = useMemo(
    () => EXAM_HUBS.find((h) => h.id === exam)?.name ?? (exam || 'General'),
    [exam],
  );

  const summaryText = useMemo(() => {
    const lines = [
      `Exam: ${examName}`,
      `Paper / Shift: ${paper.trim() || 'Not specified'}`,
      `Question #: ${questionNo.trim() || 'Not specified'}`,
      `Language: ${lang === 'hi' ? 'Hindi (हिंदी)' : 'English'}`,
      `Issue: ${issueType}`,
      `Details: ${details.trim() || 'Please specify what looks wrong and the expected answer.'}`,
    ];
    return lines.join('\n');
  }, [examName, paper, questionNo, lang, issueType, details]);

  const mailtoHref = useMemo(() => {
    const subject = `[OpenMockTest Correction] ${examName}${questionNo.trim() ? ` - Q${questionNo.trim()}` : ''} (${issueType})`;
    return `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(summaryText)}`;
  }, [examName, questionNo, issueType, summaryText]);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(summaryText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSubmitted(true);
    window.location.href = mailtoHref;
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
        onSubmit={handleSubmit}
        className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4"
      >
        <div>
          <h2 className="font-display text-lg font-bold text-slate-900">
            Report a Question or Answer-Key Error
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
            Fill in the paper and question details below to generate an instant email or copyable error report.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <label className="block space-y-1 text-xs font-semibold text-slate-700">
            <span>Exam</span>
            <select
              value={exam}
              onChange={(e) => setExam(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 max-sm:min-h-[44px] text-sm text-slate-900 outline-none focus:border-blue-500 focus:bg-white"
            >
              {EXAM_HUBS.map((hub) => (
                <option key={hub.id} value={hub.id}>
                  {hub.name}
                </option>
              ))}
              <option value="daily-quiz">Daily Quiz</option>
              <option value="other">Other / Site Issue</option>
            </select>
          </label>

          <label className="block space-y-1 text-xs font-semibold text-slate-700">
            <span>Paper / Shift Slug or Title</span>
            <input
              type="text"
              value={paper}
              onChange={(e) => setPaper(e.target.value)}
              placeholder="e.g. 16 Mar 2026 Shift 1"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 max-sm:min-h-[44px] text-sm text-slate-900 outline-none focus:border-blue-500 focus:bg-white"
            />
          </label>

          <label className="block space-y-1 text-xs font-semibold text-slate-700">
            <span>Question Number</span>
            <input
              type="text"
              value={questionNo}
              onChange={(e) => setQuestionNo(e.target.value)}
              placeholder="e.g. 14"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 max-sm:min-h-[44px] text-sm text-slate-900 outline-none focus:border-blue-500 focus:bg-white"
            />
          </label>

          <label className="block space-y-1 text-xs font-semibold text-slate-700">
            <span>Paper Language</span>
            <select
              value={lang}
              onChange={(e) => setLang(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 max-sm:min-h-[44px] text-sm text-slate-900 outline-none focus:border-blue-500 focus:bg-white"
            >
              <option value="en">English</option>
              <option value="hi">Hindi (हिंदी)</option>
            </select>
          </label>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block space-y-1 text-xs font-semibold text-slate-700">
            <span>Issue Type</span>
            <select
              value={issueType}
              onChange={(e) => setIssueType(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 max-sm:min-h-[44px] text-sm text-slate-900 outline-none focus:border-blue-500 focus:bg-white"
            >
              {ISSUE_TYPES.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1 text-xs font-semibold text-slate-700">
            <span>What looks wrong / Expected correction</span>
            <textarea
              rows={2}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="Share why the current option or translation seems wrong..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500 focus:bg-white"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            className="site-button px-5 py-2.5 max-sm:min-h-[44px] text-xs sm:text-sm font-bold text-white"
          >
            Send via Email ({SUPPORT_EMAIL}) &rarr;
          </button>
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 px-4 py-2.5 max-sm:min-h-[44px] text-xs sm:text-sm font-semibold text-slate-800"
          >
            {copied ? 'Copied Report Summary!' : 'Copy Report Summary'}
          </button>
          <a
            href={mailtoHref}
            className="inline-flex items-center max-sm:min-h-[44px] text-xs font-semibold text-blue-700 underline underline-offset-2 hover:text-blue-900"
          >
            Open mailto link directly
          </a>
        </div>

        {submitted && (
          <p role="status" className="text-xs font-medium text-emerald-700">
            Prepared email draft for {SUPPORT_EMAIL}. If your mail client did not open, copy the summary above and send it to {SUPPORT_EMAIL}.
          </p>
        )}
      </form>
    </div>
  );
}

export function ContactReportForm() {
  return (
    <Suspense fallback={<div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">Loading error report form...</div>}>
      <ReportFormInner />
    </Suspense>
  );
}
