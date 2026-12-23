'use client';

import Link from 'next/link';
import { useMemo } from 'react';
import type { PaletteItem } from '@/components/CommandPalette';
import { SiteHeader } from '@/components/SiteHeader';
import { ROUTES, testPath } from '@/config/routes';
import { hubCopy as c, topics } from '@/lib/i18n';
import type { CatalogTest } from '@/server/catalog';

export function HubHeader({
  ntpc = false,
  tests = [],
  start = ROUTES.rrbNtpcGraduate,
  ctaLabel = 'Live RRB NTPC',
}: {
  ntpc?: boolean;
  tests?: CatalogTest[];
  start?: string;
  ctaLabel?: string;
}) {
  const paletteItems = useMemo<PaletteItem[]>(() => {
    const testItems: PaletteItem[] = tests.map((test) => ({
      name: test.titleEn,
      url: testPath(test),
      categoryLabel: test.kind.startsWith('pyq') ? 'PYQ' : 'Mock Test',
      subtitle: `${test.totalQuestions} Qs · ${Math.max(1, Math.round(test.durationSec / 60))} min`,
      keywords: `${test.titleEn} ${test.slug} ${test.examSlug} ${test.kind}`,
    }));

    const topicItems: PaletteItem[] = ntpc
      ? Object.entries(topics).flatMap(([subject, items]) =>
          items.map((topic) => ({
            name: topic.name,
            url: `#syllabus-${subject}`,
            categoryLabel: 'Syllabus',
            subtitle: `RRB NTPC · ${subject}`,
            keywords: `${topic.name} ${subject} syllabus rrb ntpc`,
          })),
        )
      : [];

    return [...testItems, ...topicItems];
  }, [ntpc, tests]);

  const resolvedCtaLabel = ctaLabel ?? c.startFreeCbt;

  return (
    <SiteHeader
      brandHref={ROUTES.home}
      tagline={c.text100FreeZeroOtp}
      paletteItems={paletteItems}
      action={
        <Link
          id="nav-start-cbt"
          href={start}
          prefetch={false}
          className="site-header-cta hidden xl:inline-flex shrink-0 whitespace-nowrap items-center gap-1 rounded-xl px-3.5 py-1.5 text-xs font-bold transition"
        >
          <span>{resolvedCtaLabel}</span> <span aria-hidden="true">→</span>
        </Link>
      }
      mobileAction={
        <Link
          href={start}
          prefetch={false}
          className="site-header-cta flex w-full items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-sm font-bold"
        >
          <span>{resolvedCtaLabel}</span> <span aria-hidden="true">→</span>
        </Link>
      }
      below={
        ntpc ? (
          <nav
            aria-label="RRB NTPC Hub Navigation"
            className="hidden lg:block border-t border-white/10 bg-[#081529]/95"
          >
            <div className="mx-auto flex max-w-7xl items-center gap-4 overflow-x-auto whitespace-nowrap px-4 py-1.5 text-xs sm:px-6 lg:px-8">
              <a href="#notification-hub" className="site-header-nav-link">
                {c.text2025Notice}
              </a>
              <a href="#exam-pattern" className="site-header-nav-link">
                {c.examPattern}
              </a>
              <a href="#mock-explorer" className="site-header-nav-link">
                Shift PYQs
              </a>
              <a href="#score-calculator" className="site-header-nav-link">
                {c.calculator}
              </a>
              <a href="#syllabus" className="site-header-nav-link">
                {c.syllabus}
              </a>
              <a href="#faqs" className="site-header-nav-link">
                {c.faqs}
              </a>
            </div>
          </nav>
        ) : undefined
      }
      mobileSubNav={
        ntpc ? (
          <>
            <a href="#notification-hub" className="site-header-nav-link is-block">
              {c.cen062025NotificationHub}
            </a>
            <a href="#exam-pattern" className="site-header-nav-link is-block">
              {c.examPattern90MinPlanner}
            </a>
            <a href="#mock-explorer" className="site-header-nav-link is-block">
              Shift-Wise PYQs
            </a>
            <a href="#score-calculator" className="site-header-nav-link is-block">
              {c.text13ScoreCalculator}
            </a>
            <a href="#syllabus" className="site-header-nav-link is-block">
              {c.officialSyllabus}
            </a>
            <a href="#faqs" className="site-header-nav-link is-block">
              {c.faqs}
            </a>
          </>
        ) : undefined
      }
    />
  );
}

export { SiteFooter as HubFooter } from '@/components/SiteFooter';
