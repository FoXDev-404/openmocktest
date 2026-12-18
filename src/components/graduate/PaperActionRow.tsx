'use client';

import { ArrowRight, BookOpen, CheckCircle2, Clock, FileText } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import {
  availableLanguages,
  getNtpcHubCopy,
  resolveDirectLaunchHref,
  type GraduateMockItem,
  type GraduateShiftItem,
  type NtpcTrack,
} from '@/lib/ntpc-graduate';
import { readPaperProgress, unattempted, type PaperProgress } from '@/lib/pyq-progress';
import { cbtDirectLaunchHref, ntpcTrackChapterPath, resultPath } from '@/config/routes';
import { formatMarkNumber } from '@/lib/cbt';
import { questionSourceCopy } from '@/lib/i18n';
import { formatTopicTitleEn } from '@/lib/question-prose';
import type { CatalogTest, ChapterDirectoryEntry } from '@/server/catalog';
import type { Lang } from '@/types/domain';

type PaperActionRowProps = {
  kind: 'pyq' | 'mock';
  item: GraduateShiftItem | GraduateMockItem;
  detailHref: string;
  pageLang: Lang;
  preferredLang?: Lang;
};

export function PaperActionRow({
  kind,
  item,
  detailHref,
  pageLang,
  preferredLang,
}: PaperActionRowProps) {
  const track: NtpcTrack = item.track;
  const c = getNtpcHubCopy(track, pageLang);
  const langs = availableLanguages(item);
  const initialSelected: Lang =
    preferredLang && ((preferredLang === 'en' && langs.en) || (preferredLang === 'hi' && langs.hi))
      ? preferredLang
      : langs.en
        ? 'en'
        : 'hi';

  const [selectedLang, setSelectedLang] = useState<Lang>(initialSelected);
  const [progress, setProgress] = useState<PaperProgress>(unattempted);

  const activeTest: CatalogTest | null =
    selectedLang === 'hi'
      ? (item.hiTest ?? (item as GraduateMockItem).bilingualTest ?? item.enTest)
      : (item.enTest ?? (item as GraduateMockItem).bilingualTest ?? item.hiTest);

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
  const launchHref = resolveDirectLaunchHref(item, selectedLang) ?? detailHref;
  const actionLabel =
    progress.status === 'active'
      ? c.resumeBtn
      : kind === 'mock'
        ? c.startTestBtn
        : c.attemptBtn;

  return (
    <article className="grad-paper-row" data-paper-slug={item.baseSlug}>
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
              {item.totalQuestions} {pageLang === 'hi' ? 'प्रश्न' : 'Questions'}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {item.durationMin} {pageLang === 'hi' ? 'मिनट' : 'Min'}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {item.totalMarks} {pageLang === 'hi' ? 'अंक' : 'Marks'}
            </span>
            {progress.status === 'completed' && activeTest ? (
              <Link
                href={resultPath(activeTest.slug)}
                prefetch={false}
                className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700 hover:underline"
              >
                <CheckCircle2 size={12} aria-hidden="true" />
                {progress.score !== undefined
                  ? `${formatMarkNumber(progress.score)}/${item.totalMarks}`
                  : c.listing.attemptedBadge}
              </Link>
            ) : progress.status === 'active' ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                <Clock size={12} aria-hidden="true" />
                {c.listing.inProgressBadge}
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
            disabled={!langs.en}
            onClick={() => setSelectedLang('en')}
          >
            {c.langEn}
          </button>
          <button
            type="button"
            className="grad-lang-opt"
            aria-pressed={selectedLang === 'hi'}
            disabled={!langs.hi}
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

export function ChapterDrillRow({
  chapter,
  pageLang,
  track = 'graduate',
}: {
  chapter: ChapterDirectoryEntry;
  pageLang: Lang;
  track?: NtpcTrack;
}) {
  const c = getNtpcHubCopy(track, pageLang);
  const hasEn = chapter.languages.includes('en');
  const hasHi = chapter.languages.includes('hi');
  const [selectedLang, setSelectedLang] = useState<Lang>(
    pageLang === 'hi' && hasHi ? 'hi' : hasEn ? 'en' : 'hi',
  );

  const chapterTitle =
    pageLang === 'hi' && chapter.titleHi
      ? chapter.titleHi
      : formatTopicTitleEn(chapter.titleEn);
  const chooserHref = ntpcTrackChapterPath(track, chapter.chapterSlug);
  const directDrillHref = cbtDirectLaunchHref(
    ntpcTrackChapterPath(track, `chapter-${chapter.chapterSlug}-${selectedLang}`),
  );

  return (
    <article className="grad-paper-row">
      <div className="flex min-w-0 items-start gap-3">
        <span
          aria-hidden="true"
          className="mt-0.5 inline-flex h-9 w-9 flex-none items-center justify-center rounded-lg border border-[var(--study-line)] bg-[var(--grad-tint)] text-[var(--study-link)]"
        >
          <BookOpen size={17} />
        </span>
        <div className="min-w-0 flex-1">
          <Link href={chooserHref} prefetch={false} className="grad-paper-title">
            {chapterTitle}
          </Link>
          <div className="mt-0.5 text-xs text-[var(--study-muted)] tabular">
            {chapter.totalQuestions}{' '}
            {questionSourceCopy[pageLang].chapter}
          </div>
        </div>
      </div>

      <div className="grad-action-bar">
        <div
          className="grad-lang-seg"
          role="group"
          aria-label={`Language for ${chapterTitle}`}
        >
          <button
            type="button"
            className="grad-lang-opt"
            aria-pressed={selectedLang === 'en'}
            disabled={!hasEn}
            onClick={() => setSelectedLang('en')}
          >
            {c.langEn}
          </button>
          <button
            type="button"
            className="grad-lang-opt"
            aria-pressed={selectedLang === 'hi'}
            disabled={!hasHi}
            onClick={() => setSelectedLang('hi')}
          >
            {c.langHi}
          </button>
        </div>

        <Link href={directDrillHref} prefetch={false} className="grad-launch-btn">
          <span>{c.openDrillBtn}</span>
          <ArrowRight size={15} aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}
