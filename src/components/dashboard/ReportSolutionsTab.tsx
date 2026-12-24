import { RichText } from '@/components/RichText';
import { partLabel } from '@/components/result/ChapterTable';
import { dashboardCopy, t } from '@/lib/i18n';
import { formatTopicTitleEn } from '@/lib/question-prose';
import type { DashboardReport } from '@/server/dashboard-report';
import type { Lang, SolutionQuestion } from '@/types/domain';

type Props = {
  report: DashboardReport;
  lang: Lang;
};

const LETTERS = ['A', 'B', 'C', 'D'];

function chapterLabel(q: SolutionQuestion, lang: Lang): string | null {
  if (lang === 'hi') return q.chapterNameHi ?? q.chapterNameEn;
  return q.chapterNameEn ? formatTopicTitleEn(q.chapterNameEn) : q.chapterNameHi;
}

export function ReportSolutionsTab({ report, lang }: Props) {
  const c = dashboardCopy[lang];
  return (
    <section
      id="report-solutions"
      aria-labelledby="report-solutions-heading"
      className="site-card p-5 sm:p-6"
    >
      <h2 id="report-solutions-heading" className="text-lg font-extrabold text-slate-900 sm:text-xl">
        {t(lang, 'solTitle')}
      </h2>
      <p className="mt-1 text-sm text-slate-600">{c.reportSolutionsIntro}</p>
      <ol className="mt-5 space-y-4">
        {report.result.solutions.map((q, index) => {
          const options =
            (lang === 'hi' ? q.optionsHi ?? q.optionsEn : q.optionsEn ?? q.optionsHi) ?? [];
          const correctOption = options[q.correctIndex] ?? '';
          const explanation =
            lang === 'hi' ? q.explanationHi ?? q.explanationEn : q.explanationEn ?? q.explanationHi;
          const chapter = chapterLabel(q, lang);
          const shortLink = q.links?.short;
          return (
            <li key={q.id} className="print-break-avoid rounded-2xl border border-slate-200 p-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-lg bg-[var(--site-navy)] px-2.5 py-0.5 text-xs font-extrabold text-white">
                  {`Q.${index + 1}`}
                </span>
                <span className="text-xs font-bold text-[var(--site-brand)]">
                  {partLabel(lang, q.sectionCode)}
                </span>
                {chapter ? (
                  <span className="text-xs font-semibold text-slate-600">{chapter}</span>
                ) : null}
              </div>
              <div className="mt-3 rounded-xl border border-site-success-border bg-site-success-surface p-3">
                <p className="text-[11px] font-bold uppercase tracking-wider text-site-success-text">
                  {t(lang, 'correctAnswer')}
                </p>
                <div className="mt-1 flex items-start gap-2 text-sm text-site-ink">
                  <span className="grid h-5 w-5 shrink-0 place-items-center rounded bg-[var(--status-success-bg)] text-[11px] font-extrabold text-white">
                    {LETTERS[q.correctIndex] ?? ''}
                  </span>
                  <RichText
                    html={correctOption}
                    questionProse
                    className="min-w-0 font-semibold text-site-success-ink"
                  />
                </div>
              </div>
              {explanation ? (
                <RichText html={explanation} className="mt-3 text-sm leading-relaxed text-slate-700" />
              ) : null}
              {shortLink ? (
                <a
                  href={shortLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-3 inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100"
                >
                  {t(lang, 'btnYtShort')}
                </a>
              ) : null}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
