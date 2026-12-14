'use client';
import { useState } from 'react';
import { hubCopy as c } from '@/lib/i18n';
import { diagnostic } from '@/lib/i18n';
import { API_ROUTES } from '@/config/routes';
const empty = {
  score: 0,
  correct: 0,
  wrong: 0,
  accuracy: 0,
  review: [] as ({ answer: number; explanation: string; explanationHi?: string } | null)[],
};
export function Diagnostic({ start, hasMocks = true }: { start: string; hasMocks?: boolean }) {
  const [index, setIndex] = useState(0),
    [hi, setHi] = useState(false),
    [done, setDone] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(false);
  const [answers, setAnswers] = useState<number[]>([]);
  const [grade, setGrade] = useState(empty);
  const question = diagnostic[index] ?? diagnostic[0],
    review = grade.review[index];
  async function choose(option: number) {
    const next = answers.slice();
    next[index] = option;
    setBusy(true);
    setError(false);
    try {
      const response = await fetch(API_ROUTES.diagnostic, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ answers: diagnostic.map((_, i) => next[i] ?? null) }),
      });
      const result = await response.json();
      if (!response.ok || !result.ok) throw new Error();
      setGrade(result.data);
      setAnswers(next);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="lg:col-span-6">
      <div className="relative rounded-3xl border border-white/15 bg-slate-900/85 p-5 sm:p-6 shadow-glass backdrop-blur-xl">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3.5">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-300">
              {hi ? 'त्वरित जाँच (+1 / -0.33)' : c.quickDiagnostic1033}
            </span>
            <h2 className="mt-1 font-display text-base sm:text-lg font-bold text-white">
              {hi ? '5-प्रश्न सीबीटी 1 तैयारी जाँच' : c.text5QuestionCbt1ReadinessCheck}
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              id="diag-lang-btn"
              onClick={() => setHi(!hi)}
              type="button"
              aria-pressed={hi}
              className="rounded-lg border border-amber-400/40 bg-amber-500/10 px-2.5 py-1 max-sm:min-h-[44px] font-mono text-[11px] font-bold text-amber-300 hover:bg-amber-500/20"
            >
              {hi ? 'हिंदी / EN' : c.en}
            </button>
            <div
              className="rounded-lg bg-white/10 px-2.5 py-1 font-mono text-xs font-bold text-emerald-300"
              id="diag-live-score"
            >
              {grade.score.toFixed(2)}
            </div>
          </div>
        </div>

        <div id="diag-active" className={!done ? 'mt-4' : 'hidden'}>
          <div id="diag-prog" className="grid grid-cols-5 gap-1.5">
            {diagnostic.map((q, i) => (
              <button
                type="button"
                key={q.q}
                aria-label={String(i + 1)}
                onClick={() => setIndex(i)}
                className={
                  'h-1.5 rounded-full ' +
                  (grade.review[i]
                    ? grade.review[i]?.answer === answers[i]
                      ? 'bg-emerald-400'
                      : 'bg-rose-400'
                    : i === index
                      ? 'bg-amber-400'
                      : 'bg-white/15')
                }
              />
            ))}
          </div>
          <div className="mt-3.5 flex items-center justify-between text-xs">
            <span
              id="diag-q-num"
              className="rounded-md bg-blue-500/20 px-2 py-0.5 font-mono font-bold text-blue-300"
            >
              {hi ? `प्रश्न ${index + 1} / 5` : `Q${index + 1} / 5`}
            </span>
            <span id="diag-subj" className="font-semibold text-amber-300">
              {hi ? question.subjHi : question.subj}
            </span>
          </div>
          <p id="diag-q-text" className="mt-2.5 text-sm font-semibold leading-relaxed text-white">
            {hi ? question.qHi : question.q}
          </p>
          <div id="diag-opts" className="mt-3 space-y-2">
            {(hi ? question.optsHi : question.opts).map((option, i) => (
              <button
                key={i}
                disabled={busy || !!review}
                onClick={() => choose(i)}
                className={
                  'flex w-full items-center gap-2.5 rounded-xl border px-3 py-2 max-sm:min-h-[44px] text-left text-xs font-medium transition ' +
                  (!review
                    ? 'border-white/10 bg-white/[0.04] text-slate-200 hover:border-amber-400/50'
                    : i === review.answer
                      ? 'border-emerald-400 bg-emerald-500/20 text-white'
                      : i === answers[index]
                        ? 'border-rose-400 bg-rose-500/20 text-rose-100'
                        : 'border-white/5 bg-white/[0.02] text-slate-300 opacity-85')
                }
              >
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-white/10 font-mono text-[11px] font-bold">
                  {'ABCD'[i]}
                </span>
                <span>{option}</span>
              </button>
            ))}
            {error && <p role="alert">{hi ? 'कृपया पुनः प्रयास करें।' : c.retry}</p>}
          </div>

          <div
            id="diag-exp"
            className={
              review
                ? 'mt-3 rounded-xl border border-blue-400/30 bg-blue-950/60 p-3 text-xs leading-relaxed text-slate-200 animate-fade-slide'
                : 'hidden'
            }
          >
            <span className="font-bold text-blue-300">{hi ? 'व्याख्या:' : c.explanation}</span>{' '}
            <span id="diag-exp-text">
              {hi ? (review?.explanationHi ?? review?.explanation) : review?.explanation}
            </span>
          </div>

          <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3.5">
            <button
              id="diag-prev"
              disabled={busy || index === 0}
              onClick={() => setIndex(index - 1)}
              type="button"
              className="rounded-xl border border-white/15 bg-white/5 px-3 py-2 max-sm:min-h-[44px] text-xs font-semibold text-slate-200 hover:bg-white/10 disabled:opacity-40"
            >
              {hi ? '← पिछला' : c.prev}
            </button>
            <span id="diag-acc-pill" className="font-mono text-[11px] text-slate-300">
              {hi ? 'सटीकता:' : c.accuracy}{' '}
              {grade.correct + grade.wrong ? Math.round(grade.accuracy) : '--'}%
            </span>
            <button
              id="diag-next"
              disabled={busy}
              onClick={() => (index === 4 ? setDone(true) : setIndex(index + 1))}
              type="button"
              className="rounded-xl bg-blue-600 px-4 py-2 max-sm:min-h-[44px] text-xs font-bold text-white hover:bg-blue-500"
            >
              {index === 4 ? (hi ? 'समाप्त →' : c.finish) : (hi ? 'अगला →' : c.next)}
            </button>
          </div>
        </div>

        <div id="diag-done" className={done ? 'mt-4 text-center py-3 animate-fade-slide' : 'hidden'}>
          <div
            className="inline-flex rounded-full bg-emerald-500/20 px-3 py-1 font-mono text-xs font-bold text-emerald-300"
            id="diag-final-badge"
          >
            {hi ? 'त्वरित जाँच पूर्ण' : c.diagnosticComplete}
          </div>
          <div className="mt-2 font-mono text-3xl font-extrabold text-white" id="diag-final-score">
            {grade.score.toFixed(2)} / 5.00
          </div>
          <p className="mt-1 text-xs text-slate-300" id="diag-final-meta">
            {grade.correct} {hi ? 'सही' : c.correct} · {grade.wrong} {hi ? 'गलत' : c.incorrect}
          </p>
          <div className="mt-4 flex flex-col sm:flex-row gap-2.5 justify-center">
            <button
              id="diag-retake"
              onClick={() => {
                setDone(false);
                setAnswers([]);
                setGrade(empty);
                setIndex(0);
                setError(false);
              }}
              type="button"
              className="rounded-xl border border-white/15 bg-white/10 px-4 py-2.5 max-sm:min-h-[44px] text-xs font-bold text-white hover:bg-white/15"
            >
              {hi ? 'पुनः प्रयास करें' : c.retake}
            </button>
            <button
              id="diag-launch-full"
              onClick={() => location.assign(start)}
              type="button"
              className="rounded-xl bg-amber-500 px-5 py-2.5 max-sm:min-h-[44px] text-xs font-bold text-slate-950 hover:bg-amber-400"
            >
              {hasMocks
                ? hi
                  ? 'पूर्ण CBT मॉक शुरू करें →'
                  : c.launchFullCbtMock
                : hi
                  ? 'लाइव शिफ्ट पेपर शुरू करें →'
                  : 'Practice Shift PYQ →'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
