'use client';

import { ArrowRight, CheckCircle2, Clock, FileText } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { resultPath } from '@/config/routes';
import { formatMarkNumber } from '@/lib/cbt';
import { getSscCglHubCopy } from '@/lib/ssc-cgl-copy';
import {
  sscCglShiftDetailHref,
  sscCglShiftLaunchHref,
  type SscCglShiftItem,
} from '@/lib/ssc-cgl-hub';
import { readPaperProgress, unattempted, type PaperProgress } from '@/lib/pyq-progress';
import type { CatalogTest } from '@/server/catalog';
import type { Lang } from '@/types/domain';

type SscCglPaperRowProps = {
  item: SscCglShiftItem;
  pageLang: Lang;
  listing?: boolean;
};

/**
 * One SSC CGL Tier 1 shift pair (EN + HI) in the hub's PYQ column.
 * Mirrors the NTPC `PaperActionRow` markup so both hubs share `graduate.css`.
 */
export function SscCglPaperRow({ item, pageLang, listing = false }: SscCglPaperRowProps) {
  const c = getSscCglHubCopy(pageLang);

  const [selectedLang, setSelectedLang] = useState<Lang>(
    pageLang === 'hi' && item.hiTest ? 'hi' : item.enTest ? 'en' : 'hi',
  );
  const [progress, setProgress] = useState<PaperProgress>(unattempted);

  const activeTest: CatalogTest | null =
    selectedLang === 'hi' ? (item.hiTest ?? item.enTest) : (item.enTest ?? item.hiTest);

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
  const detailHref = sscCglShiftDetailHref(item);
  const launchHref = sscCglShiftLaunchHref(item, selectedLang);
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
              {item.totalQuestions} {c.questionsWord}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {item.durationMin} {c.minWord}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {item.totalMarks} {c.marksWord}
            </span>
            {!item.isComplete ? (
              <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                {c.partialBadge}
              </span>
            ) : null}
            {progress.status === 'completed' && activeTest ? (
              <Link
                href={resultPath(activeTest.slug)}
                prefetch={false}
                className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700 hover:underline"
              >
                <CheckCircle2 size={12} aria-hidden="true" />
                {progress.score !== undefined
                  ? `${formatMarkNumber(progress.score)}/${item.totalMarks}`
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
          aria-label={`${actionLabel} ${title} (${selectedLang === 'hi' ? c.langHi : c.langEn})`}
        >
          <span>{actionLabel}</span>
          <ArrowRight size={15} aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}
