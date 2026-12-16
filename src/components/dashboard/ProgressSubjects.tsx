'use client';
import { dashboardCopy } from '@/lib/i18n';
import { localizedSubjectName, type ProgressSubject } from '@/lib/dashboard-progress';
import type { Lang } from '@/types/domain';
import { formatCopy } from './format';

export type ProgressChapterRow = {
  chapter_id: string;
  attempted: number;
  correct: number;
  wrong: number;
  unattempted: number;
  chapters: { name_en: string; name_hi: string };
};

function chapterName(row: ProgressChapterRow, lang: Lang): string {
  return lang === 'hi'
    ? row.chapters.name_hi || row.chapters.name_en
    : row.chapters.name_en || row.chapters.name_hi;
}

export function ProgressSubjects({
  subjects,
  chapters,
  lang,
}: {
  subjects: readonly ProgressSubject[];
  chapters: readonly ProgressChapterRow[];
  lang: Lang;
}) {
  const c = dashboardCopy[lang];
  return (
    <div className="space-y-6">
      <section className="site-card space-y-4 p-5">
        <h2 className="text-lg font-extrabold text-slate-900">{c.subjectAccuracy}</h2>
        {subjects.length === 0 ? (
          <p className="py-6 text-slate-600">{c.noSubjects}</p>
        ) : (
          <ul className="space-y-4">
            {subjects.map((subject) => {
              const label = localizedSubjectName(subject, lang, c.section);
              const width = Math.max(0, Math.min(100, subject.accuracy));
              return (
                <li key={subject.code} className="space-y-1.5">
                  <div className="flex flex-wrap items-baseline justify-between gap-3 text-sm">
                    <span className="font-semibold text-slate-800">{label}</span>
                    <span className="font-extrabold text-slate-900">{`${subject.accuracy}%`}</span>
                  </div>
                  <p className="text-xs text-slate-600">
                    {formatCopy(c.correctOfAttempted, {
                      right: subject.right,
                      attempted: subject.attempted,
                    })}
                  </p>
                  <div
                    role="progressbar"
                    aria-label={label}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={subject.accuracy}
                    className="h-2 overflow-hidden rounded-full bg-slate-100"
                  >
                    <div className="h-full rounded-full bg-emerald-500" style={{ width: `${width}%` }} />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="site-card space-y-4 p-5">
        <h2 className="text-lg font-extrabold text-slate-900">{c.weakChapters}</h2>
        <p className="text-sm text-slate-600">{c.minimum}</p>
        {chapters.length === 0 ? (
          <p className="text-slate-600">{c.none}</p>
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-sm">
                <caption className="sr-only">{c.weakChapters}</caption>
                <thead>
                  <tr className="border-b border-slate-100 text-left text-xs font-bold uppercase tracking-wide text-slate-600">
                    <th scope="col" className="px-3 py-3">
                      {c.chapter}
                    </th>
                    <th scope="col" className="px-3 py-3">
                      {c.attempted}
                    </th>
                    <th scope="col" className="px-3 py-3">
                      {c.correct}
                    </th>
                    <th scope="col" className="px-3 py-3">
                      {c.wrong}
                    </th>
                    <th scope="col" className="px-3 py-3">
                      {c.skipped}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {chapters.map((row) => (
                    <tr key={row.chapter_id}>
                      <th scope="row" className="px-3 py-3 text-left font-bold text-slate-900">
                        {chapterName(row, lang)}
                      </th>
                      <td className="px-3 py-3 text-slate-700">{row.attempted}</td>
                      <td className="px-3 py-3 text-slate-700">{row.correct}</td>
                      <td className="px-3 py-3 text-slate-700">{row.wrong}</td>
                      <td className="px-3 py-3 text-slate-700">{row.unattempted}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <ul className="divide-y divide-slate-100 md:hidden">
              {chapters.map((row) => (
                <li key={row.chapter_id} className="space-y-2 py-3 first:pt-0 last:pb-0">
                  <p className="font-bold text-slate-900">{chapterName(row, lang)}</p>
                  <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
                    {(
                      [
                        [c.attempted, row.attempted],
                        [c.correct, row.correct],
                        [c.wrong, row.wrong],
                        [c.skipped, row.unattempted],
                      ] as const
                    ).map(([label, value]) => (
                      <div key={label} className="flex items-baseline justify-between gap-2">
                        <dt className="text-slate-600">{label}</dt>
                        <dd className="font-semibold text-slate-900">{value}</dd>
                      </div>
                    ))}
                  </dl>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </div>
  );
}
