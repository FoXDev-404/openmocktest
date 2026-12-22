'use client';
import { PageSections } from '@/components/PageSections';
import { initialLayout, studentClasses, type Layout } from '@/lib/page-builder';
import { CheckCircle2, Clock, Download, Medal, Search, Target, TrendingUp, Trophy } from 'lucide-react';
import { ChapterTable, partLabel, type AnalysisProps } from '@/components/result/ChapterTable';
import { ResultDiagnostics } from '@/components/result/ResultDiagnostics';
import {
  buildReportKpis,
  buildReportSubjects,
  formatReportMinutes,
  formatReportPercent,
  reportBandKey,
} from '@/lib/attempt-report';
import { formatMarkNumber } from '@/lib/cbt';
import { formatDuration } from '@/lib/dashboard-progress';
import { dashboardCopy, t } from '@/lib/i18n';
import type { DashboardReport } from '@/server/dashboard-report';
import type { Lang, ScoreBand } from '@/types/domain';

type Props = {
  layout?: Layout;
  report: DashboardReport;
  lang: Lang;
  onReview: () => void;
  onToast: (message: string) => void;
};

const BAND_ICON: Record<ScoreBand, typeof Medal> = { high: Medal, mid: TrendingUp, low: Target };
const BAND_TONE: Record<ScoreBand, { icon: string; text: string }> = {
  high: { icon: 'bg-emerald-50 text-emerald-700', text: 'text-emerald-700' },
  mid: { icon: 'bg-amber-50 text-amber-700', text: 'text-amber-700' },
  low: { icon: 'bg-rose-50 text-rose-700', text: 'text-rose-700' },
};
const pill =
  'inline-flex min-w-[3.5rem] items-center justify-center rounded-full border px-2 py-0.5 text-xs font-bold tabular-nums';

function accuracyPillClass(accuracy: number | null): string {
  if (accuracy === null || !Number.isFinite(accuracy)) {
    return 'border-slate-200 bg-slate-100 text-slate-700';
  }
  if (accuracy >= 80) return 'border-emerald-200 bg-emerald-50 text-emerald-700';
  if (accuracy >= 65) return 'border-amber-200 bg-amber-50 text-amber-700';
  return 'border-rose-200 bg-rose-50 text-rose-700';
}

function subjectName(
  lang: Lang,
  subject: { code: string; nameEn: string | null; nameHi: string | null },
): string {
  const primary =
    lang === 'hi' ? subject.nameHi ?? subject.nameEn : subject.nameEn ?? subject.nameHi;
  return primary ?? partLabel(lang, subject.code);
}

export function ReportResultTab({ layout = initialLayout('report'), report, lang, onReview, onToast }: Props) {
  const c = dashboardCopy[lang];
  const { result, test, sections, previews } = report;
  const totalMarks = result.totalMarks > 0 ? result.totalMarks : test.totalMarks;
  const totalQuestions =
    result.correct + result.wrong + result.unattempted || test.totalQuestions;
  const { subjects, hasTiming } = buildReportSubjects(result.solutions, sections);
  const kpis = buildReportKpis({
    score: result.score,
    totalMarks,
    accuracy: result.accuracy,
    attempted: result.attempted,
    percentile: result.percentile,
    timeTakenSec: result.timeTakenSec,
  });
  const analysis: AnalysisProps = { lang, test, result, sections, previews };
  const overallAccuracy = result.attempted > 0 ? result.accuracy : null;

  const summary = (
    <>
      <div className="grid gap-6 xl:grid-cols-2">
        <section
          aria-labelledby="report-performance-heading"
          className="site-card print-break-avoid p-5 sm:p-6"
        >
          <h2 id="report-performance-heading" className="text-lg font-extrabold text-slate-900">
            {c.reportPerformanceTitle}
          </h2>
          <div className="mt-4 overflow-x-auto">
            <table className="site-table w-full text-left text-sm">
              <caption className="sr-only">{c.reportPerformanceTitle}</caption>
              <thead>
                <tr className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                  <th scope="col" className="px-3 py-2">
                    {c.subject}
                  </th>
                  <th scope="col" className="px-3 py-2">
                    {c.reportColCorrectTotal}
                  </th>
                  <th scope="col" className="px-3 py-2 text-right">
                    {c.accuracyShort}
                  </th>
                </tr>
              </thead>
              <tbody>
                {subjects.map((subject) => (
                  <tr key={subject.code} className="border-t border-slate-200">
                    <td
                      data-report-subject={subject.code}
                      className="px-3 py-2.5 font-semibold text-slate-800"
                    >
                      {subjectName(lang, subject)}
                    </td>
                    <td className="px-3 py-2.5 tabular-nums text-slate-700">
                      {`${subject.correct} / ${subject.total}`}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <span
                        data-report-accuracy={subject.code}
                        className={`${pill} ${accuracyPillClass(subject.accuracy)}`}
                      >
                        {subject.accuracy === null ? '—' : formatReportPercent(subject.accuracy)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr
                  data-report-overall="true"
                  className="border-t-2 border-slate-200 bg-slate-50 font-bold"
                >
                  <td className="px-3 py-3 text-slate-900">{c.overall}</td>
                  <td className="px-3 py-3 tabular-nums text-slate-900">
                    {`${result.correct} / ${totalQuestions}`}
                  </td>
                  <td className="px-3 py-3 text-right">
                    <span className={`${pill} ${accuracyPillClass(overallAccuracy)}`}>
                      {overallAccuracy === null ? '—' : formatReportPercent(overallAccuracy)}
                    </span>
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>

        <section aria-labelledby="report-time-heading" className="site-card print-break-avoid p-5 sm:p-6">
          <h2 id="report-time-heading" className="text-lg font-extrabold text-slate-900">
            {c.reportTimeTitle}
          </h2>
          <div className="mt-4 overflow-x-auto">
            <table className="site-table w-full text-left text-sm">
              <caption className="sr-only">{c.reportTimeTitle}</caption>
              <thead>
                <tr className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                  <th scope="col" className="px-3 py-2">
                    {c.subject}
                  </th>
                  <th scope="col" className="px-3 py-2 text-right">
                    {t(lang, 'kpiTime')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {subjects.map((subject) => (
                  <tr key={subject.code} className="border-t border-slate-200">
                    <td className="px-3 py-2.5 font-semibold text-slate-800">
                      {subjectName(lang, subject)}
                    </td>
                    <td
                      data-report-time={subject.code}
                      className="px-3 py-2.5 text-right tabular-nums text-slate-700"
                    >
                      {hasTiming
                        ? `${formatReportMinutes(subject.timeSpentSec)} ${c.reportMinUnit}`
                        : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-slate-200 bg-slate-50 font-bold">
                  <td className="px-3 py-3 text-slate-900">{c.totalTime}</td>
                  <td className="px-3 py-3 text-right tabular-nums text-slate-900">
                    {`${formatReportMinutes(result.timeTakenSec)} ${c.reportMinUnit} / ${formatReportMinutes(
                      test.durationSec,
                    )} ${c.reportMinUnit}`}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>
      </div>

      <div className="no-print flex flex-col gap-3 sm:flex-row sm:flex-wrap">
        <button
          type="button"
          data-report-action="review"
          onClick={onReview}
          className="site-button inline-flex min-h-[44px] items-center justify-center gap-2 px-5 py-2.5 text-sm font-bold"
        >
          <Search className="h-4 w-4" aria-hidden />
          {c.reportReviewQuestions}
        </button>
        <button
          type="button"
          data-report-action="download"
          onClick={() => window.print()}
          className="site-button-secondary inline-flex min-h-[44px] items-center justify-center gap-2 px-5 py-2.5 text-sm font-bold"
        >
          <Download className="h-4 w-4" aria-hidden />
          {c.reportDownloadPdf}
        </button>
      </div>
    </>
  );

  return (
    <div className={studentClasses(layout.studentStyle)}>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((kpi) => {
          if (kpi.key === 'score') {
            return (
              <div key="score" data-report-kpi="score" className="site-card print-break-avoid p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                    {c.reportYourScore}
                  </p>
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-700">
                    <Trophy className="h-4 w-4" aria-hidden />
                  </span>
                </div>
                <p className="mt-2 text-2xl font-extrabold tabular-nums text-emerald-700">
                  {formatMarkNumber(kpi.score)}
                  <span className="text-sm font-semibold text-slate-600">
                    {` / ${formatMarkNumber(kpi.totalMarks)}`}
                  </span>
                </p>
              </div>
            );
          }
          if (kpi.key === 'accuracy') {
            const value = kpi.attempted > 0 ? formatReportPercent(kpi.accuracy) : '—';
            return (
              <div key="accuracy" data-report-kpi="accuracy" className="site-card print-break-avoid p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                    {c.accuracyShort}
                  </p>
                  <span
                    className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${accuracyPillClass(
                      kpi.attempted > 0 ? kpi.accuracy : null,
                    )}`}
                  >
                    <CheckCircle2 className="h-4 w-4" aria-hidden />
                  </span>
                </div>
                <p className="mt-2 text-2xl font-extrabold tabular-nums text-slate-900">{value}</p>
              </div>
            );
          }
          if (kpi.key === 'percentile') {
            return (
              <div key="percentile" data-report-kpi="percentile" className="site-card print-break-avoid p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                    {c.reportPercentile}
                  </p>
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-700">
                    <TrendingUp className="h-4 w-4" aria-hidden />
                  </span>
                </div>
                <p className="mt-2 text-2xl font-extrabold tabular-nums text-[var(--site-navy)]">
                  {`${kpi.percentile.toFixed(1)}%ile`}
                </p>
              </div>
            );
          }
          if (kpi.key === 'time') {
            return (
              <div key="time" data-report-kpi="time" className="site-card print-break-avoid p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                    {t(lang, 'kpiTime')}
                  </p>
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-700">
                    <Clock className="h-4 w-4" aria-hidden />
                  </span>
                </div>
                <p className="mt-2 text-2xl font-extrabold tabular-nums text-[var(--site-navy)]">
                  {formatDuration(kpi.timeTakenSec)}
                </p>
              </div>
            );
          }
          const BandIcon = BAND_ICON[kpi.band];
          const tone = BAND_TONE[kpi.band];
          return (
            <div key="band" data-report-kpi="band" className="site-card print-break-avoid p-4">
              <div className="flex items-center gap-3">
                <span
                  className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${tone.icon}`}
                >
                  <BandIcon className="h-5 w-5" aria-hidden />
                </span>
                <p className={`text-base font-extrabold leading-snug ${tone.text}`}>
                  {c[reportBandKey(kpi.band)]}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      <PageSections value={layout} lang={lang} sections={{
        reportSummary: summary,
        chapterTable: <ChapterTable {...analysis} onToast={onToast} />,
        diagnostics: <ResultDiagnostics {...analysis} />,
      }} />
    </div>
  );
}
