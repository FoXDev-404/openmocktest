'use client';
import { SUBJECT_DONUT_PALETTE } from '@/lib/contrast-tokens';
import { dashboardCopy } from '@/lib/i18n';
import { localizedSubjectName, type ProgressSubject } from '@/lib/dashboard-progress';
import type { Lang } from '@/types/domain';

const RADIUS = 54;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

function colorAt(index: number): string {
  return SUBJECT_DONUT_PALETTE[index % SUBJECT_DONUT_PALETTE.length] ?? SUBJECT_DONUT_PALETTE[0];
}

export function SubjectDonut({
  subjects,
  overall,
  lang,
}: {
  subjects: readonly ProgressSubject[];
  overall: number | null;
  lang: Lang;
}) {
  const c = dashboardCopy[lang];
  if (subjects.length === 0 || overall === null) {
    return <p className="py-6 text-slate-600">{c.noSubjects}</p>;
  }
  const weights = subjects.map((subject) => Math.max(0, Number.isFinite(subject.accuracy) ? subject.accuracy : 0));
  const totalWeight = weights.reduce((sum, value) => sum + value, 0);
  const shares = weights.map((value) => (totalWeight > 0 ? value / totalWeight : 1 / subjects.length));
  let offset = 0;
  const segments = subjects.map((subject, index) => {
    const share = shares[index] ?? 0;
    const length = share * CIRCUMFERENCE;
    const segment = { key: subject.code, color: colorAt(index), length, offset };
    offset += length;
    return segment;
  });
  return (
    <>
      <div className="relative mx-auto h-40 w-40">
        <svg viewBox="0 0 160 160" className="h-40 w-40" aria-hidden="true">
          <circle cx="80" cy="80" r={RADIUS} fill="none" stroke="var(--study-line)" strokeWidth={14} />
          {segments.map((segment) =>
            segment.length > 0 ? (
              <circle
                key={segment.key}
                cx="80"
                cy="80"
                r={RADIUS}
                fill="none"
                stroke={segment.color}
                strokeWidth={14}
                strokeDasharray={`${segment.length.toFixed(3)} ${(CIRCUMFERENCE - segment.length).toFixed(3)}`}
                strokeDashoffset={(-segment.offset).toFixed(3)}
                transform="rotate(-90 80 80)"
              />
            ) : null,
          )}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-extrabold text-slate-900">{`${overall}%`}</span>
          <span className="text-[11px] font-bold text-slate-600">{c.overall}</span>
        </div>
      </div>
      <ul className="mt-4 space-y-2 text-sm">
        {subjects.map((subject, index) => (
          <li key={subject.code} className="flex items-center justify-between gap-3">
            <span className="flex min-w-0 items-center gap-2 font-semibold text-slate-800">
              <span
                aria-hidden="true"
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: colorAt(index) }}
              />
              <span className="truncate">{localizedSubjectName(subject, lang, c.section)}</span>
            </span>
            <span className="shrink-0 font-extrabold text-slate-900">{`${subject.accuracy}%`}</span>
          </li>
        ))}
      </ul>
    </>
  );
}
