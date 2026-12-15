import { testPath } from '@/config/routes';
import { catalogCopy as l, hubCopy as c } from '@/lib/i18n';
import type { CatalogTest } from '@/server/catalog';
export function group(test: CatalogTest) {
  if (test.kind === 'pyq_shift') return 'pyq';
  if (test.kind !== 'full') return 'sectional';
  return /cbt[ -]?2\b/i.test(test.titleEn + ' ' + test.slug) ? 'cbt2' : 'cbt1';
}
export function TestCard({ test }: { test: CatalogTest }) {
  return (
    <article className="flex flex-col justify-between site-card p-4 shadow-card transition hover:-translate-y-0.5 hover:border-blue-300">
      <div>
        <div className="flex items-center justify-between gap-2">
          <span className="rounded-lg bg-blue-50 px-2 py-0.5 font-mono text-[10px] font-bold text-blue-700">
            {test.kind === 'full' && /^rrb-ntpc(-|$)/.test(test.examSlug)
              ? group(test) === 'cbt1'
                ? l.cbt1
                : l.cbt2
              : l[test.kind]}
          </span>
          {test.isFree && <span className="text-[10px] font-semibold text-slate-600">{c.free}</span>}
        </div>
        <h3 className="mt-2.5 font-display text-sm font-bold leading-snug text-slate-900">{test.titleEn}</h3>
        <p className="mt-1 font-mono text-[11px] text-slate-600">
          {test.totalQuestions} {c.questions} • {Math.ceil(test.durationSec / 60)} {c.duration}
        </p>
      </div>
      <a
        className="mt-4 w-full site-button py-2 max-sm:min-h-[44px] max-sm:inline-flex max-sm:items-center max-sm:justify-center text-center text-xs font-bold text-white transition"
        href={testPath(test)}
      >
        {test.isFree ? c.start : c.open}
      </a>
    </article>
  );
}
