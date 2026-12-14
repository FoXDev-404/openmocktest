'use client';
import { useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { hubCopy as c } from '@/lib/i18n';

const PATTERN_TABS = ['cbt1', 'cbt2', 'compare'] as const;

export function Pattern() {
  const [tab, setTab] = useState<(typeof PATTERN_TABS)[number]>('cbt1'),
    [stage, setStage] = useState(1),
    [minutes, setMinutes] = useState({ ga: 16, re: 26, ma: 38 });
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  function handlePatternKeyDown(event: ReactKeyboardEvent<HTMLButtonElement>, index: number) {
    const count = PATTERN_TABS.length;
    let nextIndex: number | null = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % count;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + count) % count;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = count - 1;
    if (nextIndex === null) return;
    const nextTab = PATTERN_TABS[nextIndex];
    if (!nextTab) return;
    event.preventDefault();
    setTab(nextTab);
    tabRefs.current[nextIndex]?.focus();
  }
  const count = stage === 1 ? { ga: 40, re: 30, ma: 30 } : { ga: 50, re: 35, ma: 35 };
  const buffer = 90 - minutes.ga - minutes.re - minutes.ma;

  return (
    <section id="exam-pattern" className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 scroll-mt-20">
      <div className="max-w-3xl">
        <span className="inline-flex rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700">
          {c.text4StageStreamlinedSelection}
        </span>
        <h2 className="mt-2.5 font-display text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
          {c.detailedExamPattern90MinuteStrategy}
        </h2>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-blue-200 bg-white p-4 shadow-card">
          <div className="flex items-center justify-between">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-600 font-mono text-xs font-bold text-white">
              01
            </span>
            <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[10px] font-bold text-blue-700">
              {c.screening15}
            </span>
          </div>
          <h3 className="mt-2.5 font-display text-sm font-bold text-slate-900">{c.stage1Cbt1}</h3>
          <p className="mt-1 text-xs text-slate-600">{c.text100Qs90MinQualifyingStage}</p>
        </div>
        <div className="rounded-2xl border border-amber-200 bg-white p-4 shadow-card">
          <div className="flex items-center justify-between">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-500 font-mono text-xs font-bold text-slate-950">
              02
            </span>
            <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[10px] font-bold text-amber-800">
              {c.merit}
            </span>
          </div>
          <h3 className="mt-2.5 font-display text-sm font-bold text-slate-900">{c.stage2Cbt2}</h3>
          <p className="mt-1 text-xs text-slate-600">{c.text120Qs90MinCbatOr}</p>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-white p-4 shadow-card">
          <div className="flex items-center justify-between">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-600 font-mono text-xs font-bold text-white">
              03
            </span>
            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700">
              {c.postSpecific}
            </span>
          </div>
          <h3 className="mt-2.5 font-display text-sm font-bold text-slate-900">
            {c.stage3SkillOrAptitudeTest}
          </h3>
          <p className="mt-1 text-xs text-slate-600">{c.cbatForStationMasterAndTraffic}</p>
        </div>
        <div className="site-card p-4 shadow-card">
          <div className="flex items-center justify-between">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-navy-800 font-mono text-xs font-bold text-white">
              04
            </span>
            <span className="rounded-full bg-rose-50 px-2.5 py-0.5 text-[10px] font-bold text-rose-700">
              {c.a2B2C2}
            </span>
          </div>
          <h3 className="mt-2.5 font-display text-sm font-bold text-slate-900">
            {c.stage4DocumentVerificationAndMedical}
          </h3>
          <p className="mt-1 text-xs text-slate-600">{c.rrbChecksOriginalDocumentsAndThe}</p>
        </div>
      </div>

      <div className="mt-6 site-card p-5 sm:p-6 shadow-card">
        <div className="flex flex-col justify-between gap-3 border-b border-slate-200 pb-4 sm:flex-row sm:items-center">
          <h3 className="font-display text-lg font-bold text-slate-900">{c.cbt1Cbt2PatternQualifying}</h3>
          <div className="flex flex-wrap gap-2" role="tablist" aria-label="Exam pattern comparison">
            {[
              { key: 'cbt1' as const, label: c.cbt1100Qs },
              { key: 'cbt2' as const, label: c.cbt2120Qs },
              { key: 'compare' as const, label: c.cbt1VsCbt2 },
            ].map((item, index) => (
              <button
                key={item.key}
                ref={(el) => {
                  tabRefs.current[index] = el;
                }}
                type="button"
                role="tab"
                data-ptab={item.key}
                onClick={() => setTab(item.key)}
                onKeyDown={(event) => handlePatternKeyDown(event, index)}
                aria-selected={tab === item.key}
                tabIndex={tab === item.key ? 0 : -1}
                className={
                  tab === item.key
                    ? 'ptab-btn rounded-xl bg-navy-800 px-3.5 py-2 max-sm:min-h-[44px] text-xs font-bold text-white'
                    : 'ptab-btn rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 max-sm:min-h-[44px] text-xs font-bold text-slate-600'
                }
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div id="ptab-cbt1" className={tab === 'cbt1' ? 'ptab-panel mt-4 overflow-x-auto' : 'hidden'}>
          <table className="site-table w-full text-left text-xs sm:text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2.5">{c.subject}</th>
                <th className="px-4 py-2.5">{c.questions}</th>
                <th className="px-4 py-2.5">{c.marks}</th>
                <th className="px-4 py-2.5">{c.weightage}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              <tr>
                <td className="px-4 py-2.5 font-semibold">{c.generalAwareness}</td>
                <td className="px-4 py-2.5 font-mono">40</td>
                <td className="px-4 py-2.5 font-mono">40</td>
                <td className="px-4 py-2.5 font-mono font-bold text-blue-700">40.0%</td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-semibold">{c.mathematics}</td>
                <td className="px-4 py-2.5 font-mono">30</td>
                <td className="px-4 py-2.5 font-mono">30</td>
                <td className="px-4 py-2.5 font-mono font-bold text-amber-700">30.0%</td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-semibold">{c.generalIntelligenceReasoning}</td>
                <td className="px-4 py-2.5 font-mono">30</td>
                <td className="px-4 py-2.5 font-mono">30</td>
                <td className="px-4 py-2.5 font-mono font-bold text-emerald-700">30.0%</td>
              </tr>
              <tr className="bg-slate-50 font-bold">
                <td className="px-4 py-2.5">{c.total90Min120MinScribe}</td>
                <td className="px-4 py-2.5 font-mono">{c.text100Qs}</td>
                <td className="px-4 py-2.5 font-mono">{c.text100M}</td>
                <td className="px-4 py-2.5 font-mono text-blue-700">{c.text54SecQ}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div id="ptab-cbt2" className={tab === 'cbt2' ? 'ptab-panel mt-4 overflow-x-auto' : 'hidden'}>
          <table className="site-table w-full text-left text-xs sm:text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2.5">{c.subject}</th>
                <th className="px-4 py-2.5">{c.questions}</th>
                <th className="px-4 py-2.5">{c.marks}</th>
                <th className="px-4 py-2.5">{c.weightage}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              <tr>
                <td className="px-4 py-2.5 font-semibold">{c.generalAwareness}</td>
                <td className="px-4 py-2.5 font-mono">50</td>
                <td className="px-4 py-2.5 font-mono">50</td>
                <td className="px-4 py-2.5 font-mono font-bold text-blue-700">41.67%</td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-semibold">{c.mathematics}</td>
                <td className="px-4 py-2.5 font-mono">35</td>
                <td className="px-4 py-2.5 font-mono">35</td>
                <td className="px-4 py-2.5 font-mono font-bold text-amber-700">29.17%</td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-semibold">{c.generalIntelligenceReasoning}</td>
                <td className="px-4 py-2.5 font-mono">35</td>
                <td className="px-4 py-2.5 font-mono">35</td>
                <td className="px-4 py-2.5 font-mono font-bold text-emerald-700">29.17%</td>
              </tr>
              <tr className="bg-slate-50 font-bold">
                <td className="px-4 py-2.5">{c.total90Min120MinScribe}</td>
                <td className="px-4 py-2.5 font-mono">{c.text120Qs}</td>
                <td className="px-4 py-2.5 font-mono">{c.text120M}</td>
                <td className="px-4 py-2.5 font-mono text-amber-700">{c.text45SecQ}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div id="ptab-compare" className={tab === 'compare' ? 'ptab-panel mt-4 overflow-x-auto' : 'hidden'}>
          <table className="site-table w-full text-left text-xs sm:text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2.5">{c.feature}</th>
                <th className="px-4 py-2.5 text-blue-700">{c.cbt1}</th>
                <th className="px-4 py-2.5 text-amber-700">{c.cbt2}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              <tr>
                <td className="px-4 py-2.5 font-semibold">{c.role}</td>
                <td className="px-4 py-2.5">{c.screening15Shortlisted}</td>
                <td className="px-4 py-2.5 font-bold">{c.postSpecificMerit}</td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-semibold">{c.questionsMarks}</td>
                <td className="px-4 py-2.5 font-mono">{c.text100Qs100Marks}</td>
                <td className="px-4 py-2.5 font-mono">{c.text120Qs120Marks}</td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-semibold">{c.speedRequired}</td>
                <td className="px-4 py-2.5 font-mono">{c.text54SecQ}</td>
                <td className="px-4 py-2.5 font-mono text-rose-700">{c.text45SecQ}</td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-semibold">{c.negativeMarking}</td>
                <td className="px-4 py-2.5 font-mono">-1/3 (-0.33)</td>
                <td className="px-4 py-2.5 font-mono">-1/3 (-0.33)</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 border-t border-slate-200 pt-5">
          <div className="rounded-2xl bg-slate-50 p-4 border border-slate-200 text-xs">
            <div className="font-bold text-slate-900">{c.officialMinimumQualifyingMarksCbt1}</div>
            <div className="mt-2.5 grid grid-cols-3 gap-2 text-center font-mono">
              <div className="rounded-xl bg-white p-2 border border-slate-200">
                <div className="text-[10px] text-slate-500">{c.urEws}</div>
                <div className="font-bold text-blue-700">40% (40/48)</div>
              </div>
              <div className="rounded-xl bg-white p-2 border border-slate-200">
                <div className="text-[10px] text-slate-500">{c.obcNclSc}</div>
                <div className="font-bold text-emerald-700">30% (30/36)</div>
              </div>
              <div className="rounded-xl bg-white p-2 border border-slate-200">
                <div className="text-[10px] text-slate-500">{c.st}</div>
                <div className="font-bold text-amber-700">25% (25/30)</div>
              </div>
            </div>
          </div>
          <div className="rounded-2xl bg-slate-50 p-4 border border-slate-200 text-xs text-slate-600">
            <div className="font-bold text-slate-900">{c.normalization15ExamLanguages}</div>
            <p className="mt-1.5 leading-relaxed">
              {c.multiShiftExamsUse} <strong>{c.percentileNormalization}</strong>
              {c.questionsAreAvailableIn} <strong>{c.text15Languages}</strong>{' '}
              {c.englishHindiAssameseBengaliGujaratiKannada}
            </p>
          </div>
        </div>
      </div>

      <div className="mt-6 rounded-3xl bg-gradient-to-br from-[#0A192F] to-[#0F2544] p-6 text-white shadow-xl">
        <div className="flex flex-col justify-between gap-3 border-b border-white/10 pb-4 sm:flex-row sm:items-center">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
              {c.noSectionalTimerBankTimeIn}
            </span>
            <h3 className="mt-1 font-display text-lg font-bold">
              {c.interactive90MinuteTimeAllocationPlanner}
            </h3>
          </div>
          <div className="flex gap-2">
            <button
              id="plan-cbt1"
              type="button"
              onClick={() => setStage(1)}
              className={
                stage === 1
                  ? 'rounded-xl bg-amber-500 px-3.5 py-1.5 max-sm:min-h-[44px] text-xs font-bold text-slate-950'
                  : 'rounded-xl border border-white/15 bg-white/10 px-3.5 py-1.5 max-sm:min-h-[44px] text-xs font-bold text-slate-200'
              }
            >
              {c.cbt1100Qs}
            </button>
            <button
              id="plan-cbt2"
              type="button"
              onClick={() => setStage(2)}
              className={
                stage === 2
                  ? 'rounded-xl bg-amber-500 px-3.5 py-1.5 max-sm:min-h-[44px] text-xs font-bold text-slate-950'
                  : 'rounded-xl border border-white/15 bg-white/10 px-3.5 py-1.5 max-sm:min-h-[44px] text-xs font-bold text-slate-200'
              }
            >
              {c.cbt2120Qs}
            </button>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-white/10 bg-white/[0.06] p-3.5">
              <div className="flex justify-between text-xs font-semibold">
                <span>
                  {c.ga}
                  <span id="pl-ga-q">{count.ga}</span>
                  {c.q}
                </span>
                <span className="font-mono text-amber-300">
                  <span id="pl-ga-m">{minutes.ga}</span>
                  {c.m}
                  <span id="pl-ga-s">{Math.round((minutes.ga * 60) / count.ga)}</span>
                  {c.sQ}
                </span>
              </div>
              <input
                id="pl-ga"
                type="range"
                min="10"
                max="35"
                aria-label="General Awareness minutes allocation"
                value={minutes.ga}
                onChange={(e) => setMinutes({ ...minutes, ga: Number(e.target.value) })}
                className="mt-2.5 w-full accent-amber-400 cursor-pointer"
              />
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/[0.06] p-3.5">
              <div className="flex justify-between text-xs font-semibold">
                <span>
                  {c.reasoning}
                  <span id="pl-re-q">{count.re}</span>
                  {c.q}
                </span>
                <span className="font-mono text-emerald-300">
                  <span id="pl-re-m">{minutes.re}</span>
                  {c.m}
                  <span id="pl-re-s">{Math.round((minutes.re * 60) / count.re)}</span>
                  {c.sQ}
                </span>
              </div>
              <input
                id="pl-re"
                type="range"
                min="15"
                max="40"
                aria-label="General Intelligence and Reasoning minutes allocation"
                value={minutes.re}
                onChange={(e) => setMinutes({ ...minutes, re: Number(e.target.value) })}
                className="mt-2.5 w-full accent-emerald-400 cursor-pointer"
              />
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/[0.06] p-3.5">
              <div className="flex justify-between text-xs font-semibold">
                <span>
                  {c.maths}
                  <span id="pl-ma-q">{count.ma}</span>
                  {c.q}
                </span>
                <span className="font-mono text-blue-300">
                  <span id="pl-ma-m">{minutes.ma}</span>
                  {c.m}
                  <span id="pl-ma-s">{Math.round((minutes.ma * 60) / count.ma)}</span>
                  {c.sQ}
                </span>
              </div>
              <input
                id="pl-ma"
                type="range"
                min="20"
                max="50"
                aria-label="Mathematics minutes allocation"
                value={minutes.ma}
                onChange={(e) => setMinutes({ ...minutes, ma: Number(e.target.value) })}
                className="mt-2.5 w-full accent-blue-400 cursor-pointer"
              />
            </div>
          </div>

          <div className="lg:col-span-4 rounded-2xl border border-white/10 bg-white/[0.07] p-4 text-center">
            <div className="text-[11px] uppercase tracking-wider text-slate-300">{c.autoRevisionBuffer}</div>
            <div
              id="pl-buf"
              className={
                'mt-1 font-mono text-3xl font-extrabold ' +
                (buffer < 0 ? 'text-rose-300' : 'text-emerald-300')
              }
            >
              {buffer} {c.minutes}
            </div>
            <p id="pl-tip" className="mt-1.5 text-[11px] text-slate-300">
              {buffer < 0 ? c.over : c.tip}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
