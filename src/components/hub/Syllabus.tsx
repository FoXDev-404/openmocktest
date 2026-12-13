'use client';
import { useState, useEffect } from 'react';
import { chapterPyqPath } from '@/config/routes';
import { hubCopy as c, topics } from '@/lib/i18n';
export function Syllabus() {
  const [subject, setSubject] = useState<keyof typeof topics>('ga');
  useEffect(() => {
    function followSearch() {
      const key = location.hash.replace(/^#syllabus-/, '');
      if (key === 'ga' || key === 'math' || key === 'reasoning') {
        setSubject(key);
        document.getElementById('syllabus')?.scrollIntoView();
      }
    }
    followSearch();
    window.addEventListener('hashchange', followSearch);
    return () => window.removeEventListener('hashchange', followSearch);
  }, []);
  function select(key: keyof typeof topics) {
    setSubject(key);
    if (location.hash.startsWith('#syllabus-')) history.replaceState(history.state, '', '#syllabus-' + key);
  }
  return (
    <section id="syllabus" className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 scroll-mt-20">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <span className="inline-flex rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
            {c.officialCen062025Topics}
          </span>
          <h2 className="mt-2 font-display text-2xl font-extrabold text-slate-900 sm:text-3xl">
            {c.chapterWiseSyllabusExplorer}
          </h2>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            data-stab="ga"
            onClick={() => select('ga')}
            aria-pressed={subject === 'ga'}
            className={
              subject === 'ga'
                ? 'stab-btn rounded-xl bg-navy-800 px-4 py-2 max-sm:min-h-[44px] text-xs font-bold text-white'
                : 'stab-btn rounded-xl border border-slate-200 bg-white px-4 py-2 max-sm:min-h-[44px] text-xs font-bold text-slate-600'
            }
          >
            {c.generalAwareness4050m}
          </button>
          <button
            type="button"
            data-stab="math"
            onClick={() => select('math')}
            aria-pressed={subject === 'math'}
            className={
              subject === 'math'
                ? 'stab-btn rounded-xl bg-navy-800 px-4 py-2 max-sm:min-h-[44px] text-xs font-bold text-white'
                : 'stab-btn rounded-xl border border-slate-200 bg-white px-4 py-2 max-sm:min-h-[44px] text-xs font-bold text-slate-600'
            }
          >
            {c.mathematics3035m}
          </button>
          <button
            type="button"
            data-stab="reasoning"
            onClick={() => select('reasoning')}
            aria-pressed={subject === 'reasoning'}
            className={
              subject === 'reasoning'
                ? 'stab-btn rounded-xl bg-navy-800 px-4 py-2 max-sm:min-h-[44px] text-xs font-bold text-white'
                : 'stab-btn rounded-xl border border-slate-200 bg-white px-4 py-2 max-sm:min-h-[44px] text-xs font-bold text-slate-600'
            }
          >
            {c.reasoning3035m}
          </button>
        </div>
      </div>

      <div id="syllabus-grid" className="mt-6 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        {topics[subject].map((topic) => (
          <div
            key={topic.name}
            className="flex flex-col justify-between site-card p-4 shadow-card"
          >
            <div>
              <span
                className={
                  'rounded-md ' +
                  (topic.yield === 'High Yield'
                    ? 'bg-amber-50 text-amber-800 border-amber-200'
                    : 'bg-slate-100 text-slate-600 border-slate-200') +
                  ' border px-2 py-0.5 text-[10px] font-bold'
                }
              >
                {topic.yield}
              </span>
              <h3 className="mt-2 font-display text-sm font-bold text-slate-900">{topic.name}</h3>
            </div>
            <a
              href={chapterPyqPath('rrb-ntpc', topic.chapterSlug)}
              className="mt-3 text-left text-xs font-bold text-blue-600 hover:text-blue-800"
            >
              {c.practice}
            </a>
          </div>
        ))}
      </div>
    </section>
  );
}
