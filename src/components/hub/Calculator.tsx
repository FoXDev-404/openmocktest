'use client';
import { useState } from 'react';
import { hubCopy as c } from '@/lib/i18n';

export function Calculator() {
  const [right, setRight] = useState(74),
    [wrong, setWrong] = useState(9),
    [min, setMin] = useState(40),
    [stage, change] = useState(1);
  function setStage(n: number) {
    change(n);
    if (n === 1) {
      setRight(Math.min(right, 100));
      setWrong(Math.max(0, Math.min(wrong, 100 - right)));
    }
  }
  const total = stage === 1 ? 100 : 120,
    score = right - wrong / 3,
    pass = score * 100 >= min * total;

  return (
    <section id="score-calculator" className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 scroll-mt-20">
      <div className="site-card p-6 sm:p-8 shadow-card">
        <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-center">
          <div>
            <span className="rounded-full bg-rose-50 px-3 py-1 text-xs font-bold text-rose-700">
              {c.text13NegativeMarkingTool}
            </span>
            <h2 className="mt-2 font-display text-2xl font-extrabold text-slate-900">
              {c.rrbNtpcRawScoreCutoffCalculator}
            </h2>
          </div>
          <div className="flex gap-2">
            <button
              id="calc-cbt1"
              type="button"
              onClick={() => setStage(1)}
              className={
                stage === 1
                  ? 'rounded-xl bg-navy-800 px-4 py-2 max-sm:min-h-[44px] text-xs font-bold text-white'
                  : 'rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 max-sm:min-h-[44px] text-xs font-bold text-slate-600'
              }
            >
              {c.cbt1100Qs}
            </button>
            <button
              id="calc-cbt2"
              type="button"
              onClick={() => setStage(2)}
              className={
                stage === 2
                  ? 'rounded-xl bg-navy-800 px-4 py-2 max-sm:min-h-[44px] text-xs font-bold text-white'
                  : 'rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 max-sm:min-h-[44px] text-xs font-bold text-slate-600'
              }
            >
              {c.cbt2120Qs}
            </button>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-6 space-y-4">
            <div>
              <label htmlFor="calc-cat" className="block text-xs font-bold text-slate-700">
                {c.categoryOfficialMinQualifying}
              </label>
              <select
                id="calc-cat"
                onChange={(e) => setMin(Number(e.target.value))}
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-900"
              >
                <option value="40">{c.urEwsMin40}</option>
                <option value="30">{c.obcNclScMin30}</option>
                <option value="25">{c.stMin25}</option>
              </select>
            </div>
            <div>
              <div className="flex justify-between text-xs font-bold text-slate-700">
                <span>{c.correctAnswers1Each}</span>
                <span className="font-mono text-emerald-700" id="calc-cor-val">
                  {right}
                </span>
              </div>
              <input
                id="calc-cor"
                type="range"
                min="0"
                aria-label={c.correctAnswers1Each}
                max={total}
                value={right}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  setRight(n);
                  setWrong(Math.min(wrong, total - n));
                }}
                className="mt-2 w-full accent-emerald-600 cursor-pointer"
              />
            </div>
            <div>
              <div className="flex justify-between text-xs font-bold text-slate-700">
                <span>{c.incorrectAnswers033Each}</span>
                <span className="font-mono text-rose-700" id="calc-wrg-val">
                  {wrong}
                </span>
              </div>
              <input
                id="calc-wrg"
                type="range"
                min="0"
                aria-label={c.incorrectAnswers033Each}
                max={total - right}
                value={wrong}
                onChange={(e) => setWrong(Number(e.target.value))}
                className="mt-2 w-full accent-rose-600 cursor-pointer"
              />
            </div>
          </div>

          <div className="lg:col-span-6 rounded-2xl bg-[var(--site-navy)] p-5 text-white">
            <div className="flex items-center justify-between">
              <span className="text-xs uppercase tracking-wider text-slate-300">{c.netRawScore}</span>
              <span
                id="calc-qual-badge"
                className={
                  pass
                    ? 'rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-bold text-emerald-300'
                    : 'rounded-full bg-rose-500/20 px-3 py-1 text-xs font-bold text-rose-300'
                }
              >
                {(pass ? c.pass : c.below) + ' (' + min + '%+)'}
              </span>
            </div>
            <div className="mt-1 flex items-baseline gap-2">
              <span id="calc-raw" className="font-mono text-4xl font-extrabold text-white">
                {score.toFixed(2)}
              </span>
              <span id="calc-max" className="font-mono text-sm text-slate-300">
                {'/ ' + total}
              </span>
            </div>
            <div className="mt-4 grid grid-cols-3 gap-2.5 text-center">
              <div className="rounded-xl bg-white/[0.07] p-2.5">
                <div className="text-[10px] text-slate-300">{c.penalty}</div>
                <div id="calc-pen" className="font-mono text-sm font-bold text-rose-300">
                  {wrong === 0 ? '0.00' : (-wrong / 3).toFixed(2)}
                </div>
              </div>
              <div className="rounded-xl bg-white/[0.07] p-2.5">
                <div className="text-[10px] text-slate-300">{c.unattempted}</div>
                <div id="calc-unatt" className="font-mono text-sm font-bold text-slate-200">
                  {total - right - wrong}
                </div>
              </div>
              <div className="rounded-xl bg-white/[0.07] p-2.5">
                <div className="text-[10px] text-slate-300">{c.accuracyLabel}</div>
                <div id="calc-acc" className="font-mono text-sm font-bold text-amber-300">
                  {(right + wrong ? (100 * right) / (right + wrong) : 0).toFixed(1) + '%'}
                </div>
              </div>
            </div>
            <p
              id="calc-advisory"
              className="mt-4 rounded-xl border border-amber-400/30 bg-amber-500/10 p-3 text-xs text-amber-200"
            >
              {c.advice}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
