import type { Metadata } from 'next';
import {
  notFound,
  permanentRedirect,
} from 'next/navigation';
import { CbtPageClient } from '@/components/cbt/CbtPageClient';
import { GraduateCatalogClient } from '@/components/graduate/GraduateCatalogClient';
import { GraduateHubClient } from '@/components/graduate/GraduateHubClient';
import { GraduatePaperDetailClient } from '@/components/graduate/GraduatePaperDetailClient';
import {
  ntpcTrackHubPath,
  ntpcTrackMockAttemptPath,
  ntpcTrackMockDetailPath,
  ntpcTrackMockListPath,
  ntpcTrackPyqAttemptPath,
  ntpcTrackPyqDetailPath,
  ntpcTrackPyqListPath,
} from '@/config/routes';
import { SITE_URL, buildPageMetadata } from '@/config/site';
import { formatMarkNumber } from '@/lib/cbt';
import { getNtpcHubCopy, type NtpcTrack } from '@/lib/ntpc-graduate';
import {
  loadTrackCatalogData,
  loadTrackPaperDetailData,
  resolveTrackAttemptTarget,
} from '@/server/ntpc-graduate';
import type { Lang } from '@/types/domain';

function normalizeSlugParam(raw: string): string {
  return raw.trim().toLowerCase().replace(/^\/+|\/+$/g, '');
}

export function buildNtpcHubMetadata(track: NtpcTrack): Metadata {
  if (track === 'undergraduate') {
    return buildPageMetadata({
      title: 'RRB NTPC Undergraduate (CEN 06/2024) — Free 10+2 PYQs, Pattern & Syllabus',
      description:
        'Practice RRB NTPC Undergraduate (CEN 06/2024) CBT 1 & CBT 2 with 57 August–September 2025 shift papers in English and Hindi, exam pattern, syllabus, selection stages, and free CBT mode.',
      path: ntpcTrackHubPath(track),
    });
  }
  return buildPageMetadata({
    title: 'RRB NTPC Graduate 2026 (CEN 06/2025) — Free PYQs, Mocks, Pattern & Syllabus',
    description:
      'Practice RRB NTPC Graduate (CEN 06/2025) CBT 1 & CBT 2 with shift-wise previous year papers in English and Hindi, exam pattern, syllabus, selection stages, and free CBT mock interface.',
    path: ntpcTrackHubPath(track),
  });
}

export async function NtpcTrackHubPageView({ track }: { track: NtpcTrack }) {
  const data = await loadTrackCatalogData(track);
  const canonical = ntpcTrackHubPath(track);
  const pageUrl = new URL(canonical, SITE_URL);
  const c = getNtpcHubCopy(track, 'en');
  const schema = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'WebPage', name: `${c.heroTitle} Hub`, url: pageUrl.href },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: c.bcHome, item: `${pageUrl.origin}/` },
          { '@type': 'ListItem', position: 2, name: c.bcGraduate, item: pageUrl.href },
        ],
      },
      {
        '@type': 'FAQPage',
        mainEntity: c.faqs.map(([name, text]) => ({
          '@type': 'Question',
          name,
          acceptedAnswer: { '@type': 'Answer', text },
        })),
      },
    ],
  };

  return (
    <>
      <script type="application/ld+json">
        {JSON.stringify(schema).replaceAll('<', '\\u003c')}
      </script>
      <GraduateHubClient
        track={track}
        shifts={data.shifts}
        mocks={data.mocks}
        years={data.years}
        featuredChapters={data.featuredChapters}
        totalChapterCount={data.chapters.length}
      />
    </>
  );
}

export async function buildNtpcListMetadata(
  track: NtpcTrack,
  mode: 'pyq' | 'mock',
): Promise<Metadata> {
  const data = await loadTrackCatalogData(track);
  const c = getNtpcHubCopy(track, 'en');
  const canonical =
    mode === 'pyq' ? ntpcTrackPyqListPath(track) : ntpcTrackMockListPath(track);
  return buildPageMetadata({
    title: mode === 'pyq' ? c.listing.pyqPageTitle : c.listing.mockPageTitle,
    description: mode === 'pyq' ? c.listing.pyqPageDesc : c.listing.mockPageDesc,
    path: canonical,
    noindex: mode === 'pyq' ? data.shifts.length === 0 : data.mocks.length === 0,
  });
}

export async function NtpcTrackListPageView({
  track,
  mode,
}: {
  track: NtpcTrack;
  mode: 'pyq' | 'mock';
}) {
  const data = await loadTrackCatalogData(track);
  const c = getNtpcHubCopy(track, 'en');
  const hubUrl = new URL(ntpcTrackHubPath(track), SITE_URL).href;
  const pagePath = mode === 'pyq' ? ntpcTrackPyqListPath(track) : ntpcTrackMockListPath(track);
  const pageUrl = new URL(pagePath, SITE_URL);
  const listName = mode === 'pyq' ? `${c.heroTitle} Previous Year Papers` : `${c.heroTitle} Mock Test Series`;
  const crumbName = mode === 'pyq' ? c.bcPyqs : c.bcMocks;

  const schema = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'CollectionPage', name: listName, url: pageUrl.href },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: c.bcHome, item: `${pageUrl.origin}/` },
          { '@type': 'ListItem', position: 2, name: c.heroTitle, item: hubUrl },
          { '@type': 'ListItem', position: 3, name: crumbName, item: pageUrl.href },
        ],
      },
    ],
  };

  return (
    <>
      <script type="application/ld+json">
        {JSON.stringify(schema).replaceAll('<', '\\u003c')}
      </script>
      <GraduateCatalogClient
        track={track}
        mode={mode}
        shifts={data.shifts}
        mocks={data.mocks}
        years={data.years}
        chapters={data.chapters}
      />
    </>
  );
}

export async function buildNtpcDetailMetadata(
  track: NtpcTrack,
  kind: 'pyq' | 'mock',
  slug: string,
): Promise<Metadata> {
  const c = getNtpcHubCopy(track, 'en');
  const detail = await loadTrackPaperDetailData(track, kind, slug);
  if (!detail) {
    return buildPageMetadata({
      title: kind === 'pyq' ? `${c.heroTitle} Previous Year Paper` : `${c.heroTitle} Mock Test`,
      description: `Free ${c.heroTitle} CBT paper preview and online practice.`,
      path: kind === 'pyq' ? ntpcTrackPyqDetailPath(track, slug) : ntpcTrackMockDetailPath(track, slug),
      noindex: true,
    });
  }
  const { item } = detail;
  const canonical =
    kind === 'pyq'
      ? ntpcTrackPyqDetailPath(track, item.baseSlug)
      : ntpcTrackMockDetailPath(track, item.baseSlug);
  const label = kind === 'pyq' && 'fullTitleEn' in item ? item.fullTitleEn : `${c.heroTitle} — ${item.titleEn}`;
  return buildPageMetadata({
    title:
      kind === 'pyq'
        ? `${label} — Question Paper, Pattern & Direct CBT`
        : `${item.titleEn} — ${c.heroTitle} Mock Test & Pattern`,
    description: `${label} (${item.totalQuestions} questions, ${item.durationMin} minutes, ${item.totalMarks} marks). Review subject distribution and launch directly in English or Hindi CBT mode.`,
    path: canonical,
  });
}

export async function NtpcTrackDetailPageView({
  track,
  kind,
  slug,
}: {
  track: NtpcTrack;
  kind: 'pyq' | 'mock';
  slug: string;
}) {
  const detail = await loadTrackPaperDetailData(track, kind, slug);
  if (!detail) notFound();

  const canonical =
    kind === 'pyq'
      ? ntpcTrackPyqDetailPath(track, detail.item.baseSlug)
      : ntpcTrackMockDetailPath(track, detail.item.baseSlug);
  if (normalizeSlugParam(slug) !== detail.item.baseSlug) {
    permanentRedirect(canonical);
  }

  const c = getNtpcHubCopy(track, 'en');
  const pageUrl = new URL(canonical, SITE_URL);
  const pageTitle =
    kind === 'pyq' && 'fullTitleEn' in detail.item ? detail.item.fullTitleEn : detail.item.titleEn;
  const schema = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'WebPage', name: pageTitle, url: pageUrl.href },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: c.bcHome, item: `${pageUrl.origin}/` },
          {
            '@type': 'ListItem',
            position: 2,
            name: c.heroTitle,
            item: new URL(ntpcTrackHubPath(track), SITE_URL).href,
          },
          {
            '@type': 'ListItem',
            position: 3,
            name: kind === 'pyq' ? c.bcPyqs : c.bcMocks,
            item: new URL(
              kind === 'pyq' ? ntpcTrackPyqListPath(track) : ntpcTrackMockListPath(track),
              SITE_URL,
            ).href,
          },
          { '@type': 'ListItem', position: 4, name: detail.item.titleEn, item: pageUrl.href },
        ],
      },
    ],
  };

  return (
    <>
      <script type="application/ld+json">
        {JSON.stringify(schema).replaceAll('<', '\\u003c')}
      </script>
      <GraduatePaperDetailClient
        track={track}
        kind={kind}
        item={detail.item}
        requestedLang={detail.requestedLang}
        enPaper={detail.enPaper}
        hiPaper={detail.hiPaper}
        relatedShifts={detail.relatedShifts}
        relatedMocks={detail.relatedMocks}
      />
    </>
  );
}

export function parseQueryLang(value: string | string[] | undefined): Lang | null {
  const raw = Array.isArray(value) ? value[0] : value;
  return raw === 'hi' ? 'hi' : raw === 'en' ? 'en' : null;
}

export async function buildNtpcAttemptMetadata(
  track: NtpcTrack,
  kind: 'pyq' | 'mock',
  slug: string,
  queryLang: Lang | null,
): Promise<Metadata> {
  const c = getNtpcHubCopy(track, 'en');
  const target = await resolveTrackAttemptTarget(track, kind, slug, queryLang);
  if (!target) {
    return buildPageMetadata({
      title: `${c.heroTitle} CBT Attempt`,
      description: `Attempt ${c.heroTitle} free in our zero-OTP CBT interface.`,
      path:
        kind === 'pyq'
          ? ntpcTrackPyqAttemptPath(track, slug, queryLang ?? undefined)
          : ntpcTrackMockAttemptPath(track, slug, queryLang ?? undefined),
      noindex: true,
    });
  }

  const title = target.initialLang === 'hi' ? target.titleHi : target.titleEn;
  const description =
    target.initialLang === 'hi'
      ? `${title}: ${target.totalQuestions} प्रश्न, ${target.durationMin} मिनट, +${formatMarkNumber(target.marksCorrect)} / -${formatMarkNumber(target.marksWrong)} अंकन। बिना लॉगिन मुफ्त CBT अभ्यास।`
      : `${title}: ${target.totalQuestions} questions, ${target.durationMin} minutes, +${formatMarkNumber(target.marksCorrect)} / -${formatMarkNumber(target.marksWrong)} marking. Free zero-OTP CBT practice.`;

  const path =
    kind === 'pyq'
      ? ntpcTrackPyqAttemptPath(track, target.canonicalSlug, target.initialLang)
      : ntpcTrackMockAttemptPath(track, target.canonicalSlug, target.initialLang);

  return buildPageMetadata({
    title,
    description,
    path,
    noindex: true,
  });
}

export async function NtpcTrackAttemptPageView({
  track,
  kind,
  slug,
  queryLang,
}: {
  track: NtpcTrack;
  kind: 'pyq' | 'mock';
  slug: string;
  queryLang: Lang | null;
}) {
  const target = await resolveTrackAttemptTarget(track, kind, slug, queryLang);
  if (!target) notFound();

  if (normalizeSlugParam(slug) !== target.canonicalSlug) {
    const canonicalAttempt =
      kind === 'pyq'
        ? ntpcTrackPyqAttemptPath(track, target.canonicalSlug, queryLang ?? target.initialLang)
        : ntpcTrackMockAttemptPath(track, target.canonicalSlug, queryLang ?? target.initialLang);
    permanentRedirect(canonicalAttempt);
  }

  return (
    <>
      {target.initialLang === 'hi' && <script>{`document.documentElement.lang='hi';`}</script>}
      <CbtPageClient
        examSlug="rrb-ntpc"
        publicHubSlug={`rrb-ntpc-${track}`}
        testSlug={target.testSlug}
        initialLang={target.initialLang}
      />
    </>
  );
}
