'use client';

import { ArrowRight, CheckCircle2, Clock, FileText } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { resultPath } from '@/config/routes';
import { formatMarkNumber } from '@/lib/cbt';
import { getSscGdHubCopy } from '@/lib/ssc-gd-copy';
import {
  sscGdPaperMeta,
  sscGdShiftDetailHref,
  sscGdShiftLaunchHref,
  type SscGdShiftItem,
} from '@/lib/ssc-gd-hub';
import { readPaperProgress, unattempted, type PaperProgress } from '@/lib/pyq-progress';
import type { Lang } from '@/types/domain';

type SscGdPaperRowProps = {
  item: SscGdShiftItem;
  pageLang: Lang;
  listing?: boolean;
};

/**
 * One SSC GD Constable 2026 shift pair (EN + HI) showing the selected
 * language's real question count, duration, marks, and Part D status.
 */
export function SscGdPaperRow({ item, pageLang, listing = false }: SscGdPaperRowProps) {
  const c = getSscGdHubCopy(pageLang);

  const [selectedLang, setSelectedLang] = useState<Lang>(
    pageLang === 'hi' && item.hiTest ? 'hi' : item.enTest ? 'en' : 'hi',
  );
  const [progress, setProgress] = useState<PaperProgress>(unattempted);

  const meta = sscGdPaperMeta(item, selectedLang);
  const activeTest = meta.test;

  useEffect(() => {
    if (!activeTest) {
      setProgress(unattempted);
      return;
    }
    try {
      setProgress(readPaperProgress(activeTest, Date.now()));
    } catch {
      setProgress(unattempted);
    }
  }, [activeTest]);

  const title = pageLang === 'hi' ? item.titleHi : item.titleEn;
  const partDBadge = pageLang === 'hi' ? meta.partDLabelHi : meta.partDLabelEn;
  const detailHref = sscGdShiftDetailHref(item);
  const launchHref = sscGdShiftLaunchHref(item, selectedLang);
  const actionLabel = progress.status === 'active' ? c.resumeBtn : c.attemptBtn;

  return (
    <article className={listing ? 'grad-paper-row grad-pyq-row' : 'grad-paper-row'} data-paper-slug={item.baseSlug}>
      <div className="flex min-w-0 items-start gap-3">
        <span
          aria-hidden="true"
          className="mt-0.5 inline-flex h-9 w-9 flex-none items-center justify-center rounded-lg border border-[var(--study-line)] bg-[var(--grad-tint)] text-[var(--study-link)]"
        >
          <FileText size={17} />
        </span>
        <div className="min-w-0 flex-1">
          <Link href={detailHref} prefetch={false} className="grad-paper-title">
            {title}
          </Link>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--study-muted)] tabular">
            <span>
              {meta.totalQuestions} {c.questionsWord}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {meta.durationMin} {c.minWord}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {meta.totalMarks} {c.marksWord}
            </span>
            <span
              className={
                meta.hasPartD
                  ? 'rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700'
                  : 'rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-800'
              }
            >
              {partDBadge}
            </span>
            {progress.status === 'completed' && activeTest ? (
              <Link
                href={resultPath(activeTest.slug)}
                prefetch={false}
                className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700 hover:underline"
              >
                <CheckCircle2 size={12} aria-hidden="true" />
                {progress.score !== undefined
                  ? `${formatMarkNumber(progress.score)}/${meta.totalMarks}`
                  : c.attemptBtn}
              </Link>
            ) : progress.status === 'active' ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                <Clock size={12} aria-hidden="true" />
                {c.resumeBtn}
              </span>
            ) : null}
          </div>
        </div>
      </div>

      <div className="grad-action-bar">
        <div
          className="grad-lang-seg"
          role="group"
          aria-label={
            pageLang === 'hi'
              ? `${title} परीक्षा भाषा चुनें`
              : `Select exam language for ${title}`
          }
        >
          <button
            type="button"
            className="grad-lang-opt"
            aria-pressed={selectedLang === 'en'}
            disabled={!item.enTest}
            onClick={() => setSelectedLang('en')}
          >
            {c.langEn}
          </button>
          <button
            type="button"
            className="grad-lang-opt"
            aria-pressed={selectedLang === 'hi'}
            disabled={!item.hiTest}
            onClick={() => setSelectedLang('hi')}
          >
            {c.langHi}
          </button>
        </div>

        <Link
          href={launchHref}
          prefetch={false}
          className="grad-launch-btn"
          aria-label={`${actionLabel} ${title} (${selectedLang === 'hi' ? c.langHi : c.langEn}, ${meta.totalQuestions} ${c.questionsWord})`}
        >
          <span>{actionLabel}</span>
          <ArrowRight size={15} aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}
