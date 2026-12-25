'use client';
import type { Layout } from '@/lib/page-builder';
import { useCallback, useRef, useState, type KeyboardEvent } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { QuestionReview } from '@/components/result/QuestionReview';
import {
  REPORT_TABS,
  formatReportTimestamp,
  reportKindKey,
  reportTitle,
  type ReportTab,
} from '@/lib/attempt-report';
import { dashboardCopy } from '@/lib/i18n';
import type { DashboardReportData } from '@/server/dashboard-report';
import type { Lang } from '@/types/domain';
import { ReportResultTab } from './ReportResultTab';
import { ReportSolutionsTab } from './ReportSolutionsTab';

const TAB_COPY: Record<ReportTab, 'reportTabResult' | 'reportTabReview' | 'reportTabSolutions'> = {
  result: 'reportTabResult',
  review: 'reportTabReview',
  solutions: 'reportTabSolutions',
};

export function ReportView({ data, lang, layout }: { layout?: Layout; data: DashboardReportData; lang: Lang }) {
  const c = dashboardCopy[lang];
  const [tab, setTab] = useState<ReportTab>('result');
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const report = data.report;

  function handleTabKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const count = REPORT_TABS.length;
    let nextIndex: number | null = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % count;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + count) % count;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = count - 1;
    if (nextIndex === null) return;
    const nextTab = REPORT_TABS[nextIndex];
    if (!nextTab) return;
    event.preventDefault();
    setTab(nextTab);
    tabRefs.current[nextIndex]?.focus();
  }

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    window.setTimeout(() => {
      setToastMessage((current) => (current === message ? null : current));
    }, 2800);
  }, []);

  return (
    <div className="space-y-6">
      <section className="site-card p-5 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <h1 className="break-words text-2xl font-extrabold text-slate-900 sm:text-3xl">
              {reportTitle(report.test, lang)}
            </h1>
            <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-slate-600 sm:text-sm">
              <span>{`${c.reportAttemptedOn}: ${formatReportTimestamp(report.submittedAt, lang)}`}</span>
              <span aria-hidden="true" className="text-slate-300">
                |
              </span>
              <span>{`${c.reportTestType}: ${c[reportKindKey(report.test.kind)]}`}</span>
            </p>
          </div>
          <span className="inline-flex w-fit shrink-0 items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden />
            {c.reportCompleted}
          </span>
        </div>
      </section>

      <div className="no-print overflow-x-auto border-b border-slate-200">
        <div role="tablist" aria-label={c.reportTabs} className="flex min-w-max">
          {REPORT_TABS.map((item, index) => {
            const active = item === tab;
            return (
              <button
                key={item}
                ref={(element) => {
                  tabRefs.current[index] = element;
                }}
                type="button"
                role="tab"
                id={`report-tab-${item}`}
                aria-selected={active}
                aria-controls={`report-panel-${item}`}
                tabIndex={active ? 0 : -1}
                onClick={() => setTab(item)}
                onKeyDown={(event) => handleTabKeyDown(event, index)}
                className={
                  active
                    ? 'inline-flex min-h-[44px] items-center border-b-2 border-blue-600 px-4 text-sm font-bold text-[var(--site-brand)]'
                    : 'inline-flex min-h-[44px] items-center border-b-2 border-transparent px-4 text-sm font-semibold text-slate-600 hover:text-slate-900'
                }
              >
                {c[TAB_COPY[item]]}
              </button>
            );
          })}
        </div>
      </div>

      <div
        role="tabpanel"
        id={`report-panel-${tab}`}
        aria-labelledby={`report-tab-${tab}`}
        tabIndex={0}
      >
        {tab === 'result' && (
          <ReportResultTab
            layout={layout}
            report={report}
            lang={lang}
            onReview={() => setTab('review')}
            onToast={showToast}
          />
        )}
        {tab === 'review' && (
          <QuestionReview
            solutions={report.result.solutions}
            lang={lang}
            authenticated
            test={report.test}
            onToast={showToast}
          />
        )}
        {tab === 'solutions' && <ReportSolutionsTab report={report} lang={lang} />}
      </div>

      <div
        className="no-print pointer-events-none fixed bottom-5 right-5 z-50 space-y-2"
        aria-live="polite"
      >
        {toastMessage ? (
          <div className="toast-animate pointer-events-auto rounded-xl border border-white/15 bg-[var(--site-navy)] px-4 py-2.5 text-xs font-bold text-white shadow-lg">
            {toastMessage}
          </div>
        ) : null}
      </div>
    </div>
  );
}
