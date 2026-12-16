'use client';

import { ArrowLeft, BookOpen, Search, Timer } from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import {
  ROUTES,
  ntpcTrackHubPath,
  ntpcTrackMockDetailPath,
  ntpcTrackPyqListPath,
} from '@/config/routes';
import {
  getNtpcHubCopy,
  type GraduateMockItem,
  type GraduateShiftItem,
  type GraduateStage,
  type NtpcTrack,
} from '@/lib/ntpc-graduate';
import type { ChapterDirectoryEntry } from '@/server/catalog';
import type { Lang } from '@/types/domain';
import { GraduatePageChrome } from './GraduatePageChrome';
import { ChapterDrillRow, PaperActionRow } from './PaperActionRow';
import { PyqListingClient } from './PyqListingClient';

type Props = {
  track?: NtpcTrack;
  mode: 'pyq' | 'mock';
  shifts: GraduateShiftItem[];
  mocks: GraduateMockItem[];
  years: string[];
  chapters: ChapterDirectoryEntry[];
};

export function GraduateCatalogClient({
  track = 'graduate',
  mode,
  shifts,
  mocks,
  years,
  chapters,
}: Props) {
  const [lang, setLang] = useState<Lang>('en');
  const [stage, setStage] = useState<GraduateStage | 'all'>('all');
  const [query, setQuery] = useState('');
  const [visibleChapters, setVisibleChapters] = useState(18);

  const c = getNtpcHubCopy(track, lang);
  const l = c.listing;
  const hubHref = ntpcTrackHubPath(track);
  const pyqListHref = ntpcTrackPyqListPath(track);

  const filteredMocks = useMemo(() => {
    const q = query.trim().toLowerCase();
    return mocks.filter((mock) => {
      if (stage !== 'all' && mock.stage !== stage) return false;
      if (!q) return true;
      return `${mock.titleEn} ${mock.titleHi} ${mock.baseSlug}`.toLowerCase().includes(q);
    });
  }, [mocks, stage, query]);

  const filteredChapters = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return chapters;
    return chapters.filter((ch) =>
      `${ch.titleEn} ${ch.titleHi} ${ch.chapterSlug}`.toLowerCase().includes(q),
    );
  }, [chapters, query]);

  return (
    <GraduatePageChrome
      lang={lang}
      onLanguageChange={setLang}
      track={track}
      activeNavHref={mode === 'pyq' ? ROUTES.rrbNtpcGraduatePyq : ROUTES.mockTests}
    >
      <div className="grad-container">
        <nav aria-label="Breadcrumb" className="grad-breadcrumb">
          <Link href={ROUTES.home} prefetch={false}>
            {c.bcHome}
          </Link>
          <span aria-hidden="true">/</span>
          <Link href={hubHref} prefetch={false}>
            {c.bcGraduate}
          </Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{mode === 'pyq' ? c.bcPyqs : c.bcMocks}</span>
        </nav>

        {mode === 'pyq' ? (
          <PyqListingClient track={track} shifts={shifts} years={years} lang={lang} />
        ) : (
          <>
            <header className="grad-card p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="grad-authority">{c.authority}</p>
                  <h1 className="grad-hero-title mt-1">{l.mockPageTitle}</h1>
                  <p className="mt-1.5 max-w-3xl text-sm text-[var(--study-muted)]">
                    {l.mockPageDesc}
                  </p>
                </div>
                <Link
                  href={hubHref}
                  prefetch={false}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[var(--study-line)] bg-[var(--study-bg)] px-3.5 py-2 text-xs font-bold text-[var(--study-ink)] hover:border-[var(--study-link)]"
                >
                  <ArrowLeft size={14} aria-hidden="true" />
                  <span>{l.backToHub}</span>
                </Link>
              </div>
            </header>

            {/* Filter Toolbar */}
            <section className="grad-card grad-section p-4 sm:p-5" aria-label="Filter papers">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="grad-seg-tabs" role="group" aria-label="Exam stage">
                  {(['all', 'cbt1', 'cbt2'] as const).map((key) => (
                    <button
                      key={key}
                      type="button"
                      className="grad-seg-btn"
                      aria-pressed={stage === key}
                      onClick={() => setStage(key)}
                    >
                      {key === 'all'
                        ? c.allYears.replace('Years', 'Stages')
                        : key === 'cbt1'
                          ? c.cbt1Tab
                          : c.cbt2Tab}
                    </button>
                  ))}
                </div>

                <div className="relative flex-1 min-w-[220px] max-w-md">
                  <Search
                    size={15}
                    aria-hidden="true"
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--study-muted)]"
                  />
                  <input
                    type="search"
                    aria-label={l.searchPlaceholder}
                    placeholder={l.searchPlaceholder}
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    className="grad-select grad-search-input"
                  />
                </div>
              </div>
            </section>

            <section className="grad-section space-y-5">
              {filteredMocks.length > 0 ? (
                <section className="grad-card p-4 sm:p-5 space-y-3">
                  <h2 className="font-display text-base font-extrabold text-[var(--study-ink)] flex items-center gap-2">
                    <Timer size={17} aria-hidden="true" className="text-[var(--study-link)]" />
                    <span>{c.mockTitle}</span>
                  </h2>
                  {filteredMocks.map((item) => (
                    <PaperActionRow
                      key={item.baseSlug}
                      kind="mock"
                      item={item}
                      detailHref={ntpcTrackMockDetailPath(track, item.baseSlug)}
                      pageLang={lang}
                    />
                  ))}
                </section>
              ) : (
                <div className="grad-card p-5">
                  <h2 className="font-display text-base font-extrabold text-[var(--study-ink)]">
                    {c.mockEmptyTitle}
                  </h2>
                  <p className="mt-1 text-sm text-[var(--study-muted)]">{c.mockEmptyDesc}</p>
                  <Link
                    href={pyqListHref}
                    prefetch={false}
                    className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-[var(--site-brand)] px-4 py-2 text-xs font-bold text-white"
                  >
                    <span>{c.viewAllPyqs}</span>
                  </Link>
                </div>
              )}

              {filteredChapters.length > 0 ? (
                <section className="grad-card p-4 sm:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--study-line)] pb-3">
                    <div>
                      <h2 className="font-display text-base font-extrabold text-[var(--study-ink)] flex items-center gap-2">
                        <BookOpen size={17} aria-hidden="true" className="text-[var(--study-link)]" />
                        <span>{l.chaptersHeading}</span>
                      </h2>
                      <p className="text-xs text-[var(--study-muted)]">{l.chaptersSub}</p>
                    </div>
                    <span className="text-xs font-bold text-[var(--study-muted)] tabular">
                      {filteredChapters.length} Drills
                    </span>
                  </div>

                  <div className="mt-3 space-y-2.5">
                    {filteredChapters.slice(0, visibleChapters).map((ch) => (
                      <ChapterDrillRow
                        key={ch.chapterSlug}
                        chapter={ch}
                        pageLang={lang}
                        track={track}
                      />
                    ))}
                  </div>

                  {filteredChapters.length > visibleChapters ? (
                    <button
                      type="button"
                      onClick={() => setVisibleChapters((prev) => prev + 24)}
                      className="grad-outline-btn"
                    >
                      Show More Chapter Drills ({filteredChapters.length - visibleChapters} remaining)
                    </button>
                  ) : null}
                </section>
              ) : null}
            </section>
          </>
        )}
      </div>
    </GraduatePageChrome>
  );
}
