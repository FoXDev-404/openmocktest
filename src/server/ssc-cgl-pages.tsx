import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import { CbtPageClient } from '@/components/cbt/CbtPageClient';
import { SscCglHubClient } from '@/components/ssc-cgl/SscCglHubClient';
import {
  SscCglPaperDetailClient,
  type SscCglPaperPreview,
} from '@/components/ssc-cgl/SscCglPaperDetailClient';
import { SscCglPyqListingClient } from '@/components/ssc-cgl/SscCglPyqListingClient';
import { ROUTES, sscCglPyqAttemptPath, sscCglPyqDetailPath } from '@/config/routes';
import { SITE_URL, buildPageMetadata } from '@/config/site';
import { getSscCglHubCopy } from '@/lib/ssc-cgl-copy';
import {
  computeSscCglSectionBreakdown,
  pickRelatedSscCglShifts,
  resolveSscCglAttemptTarget,
  resolveSscCglPaperSlug,
} from '@/lib/ssc-cgl-hub';
import { getCachedPaperBySlug } from '@/server/papers';
import { readPublicPaper } from '@/server/public-paper-cache';
import { loadSscCglHubData } from '@/server/ssc-cgl-hub';
import type { Lang, PaperPayload } from '@/types/domain';

export function buildSscCglHubMetadata(): Metadata {
  return buildPageMetadata({
    title: 'SSC CGL Tier 1 2025 PYQs (46 Shifts) — Free CBT, Pattern & Syllabus',
    description:
      'Practice all 46 SSC CGL Tier 1 2025 shifts (92 English and Hindi papers) in a free 60-minute CBT interface with instant scoring, exam pattern, syllabus, selection stages, and FAQs.',
    path: ROUTES.sscCgl,
  });
}

export async function SscCglHubPageView() {
  const data = await loadSscCglHubData();
  const canonical = ROUTES.sscCgl;
  const pageUrl = new URL(canonical, SITE_URL);
  const c = getSscCglHubCopy('en');
  const schema = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'WebPage', name: `${c.heroTitle} Hub`, url: pageUrl.href },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: c.bcHome, item: `${pageUrl.origin}/` },
          {
            '@type': 'ListItem',
            position: 2,
            name: c.bcMockTests,
            item: `${pageUrl.origin}${ROUTES.mockTests}`,
          },
          { '@type': 'ListItem', position: 3, name: c.bcSscCgl, item: pageUrl.href },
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
      <SscCglHubClient shifts={data.shifts} sections={data.sections} />
    </>
  );
}

function PyqSchema({ title, path, isList }: { title: string; path: string; isList?: boolean }) {
  const copy = getSscCglHubCopy('en');
  const crumbs: { name: string; path: string }[] = [
    { name: copy.bcHome, path: ROUTES.home },
    { name: copy.bcSscCgl, path: ROUTES.sscCgl },
    { name: copy.listing.pyqListHeading, path: ROUTES.sscCglPyq },
  ];
  if (!isList) crumbs.push({ name: title, path });
  const schema = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': isList ? 'CollectionPage' : 'WebPage', name: title, url: new URL(path, SITE_URL).href },
      {
        '@type': 'BreadcrumbList',
        itemListElement: crumbs.map((crumb, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          name: crumb.name,
          item: new URL(crumb.path, SITE_URL).href,
        })),
      },
    ],
  };
  return <script type="application/ld+json">{JSON.stringify(schema).replaceAll('<', '\\u003c')}</script>;
}

const listTitle = 'SSC CGL Tier 1 2025 Previous Year Question Papers';
const listDescription = 'Find SSC CGL Tier 1 shift papers and start a free timed practice attempt in English or Hindi.';

export async function buildSscCglListMetadata(): Promise<Metadata> {
  const { shifts } = await loadSscCglHubData();
  return buildPageMetadata({
    title: listTitle,
    description: listDescription,
    path: ROUTES.sscCglPyq,
    noindex: shifts.length === 0,
  });
}

export async function SscCglListPageView() {
  const { shifts } = await loadSscCglHubData();
  return (
    <>
      <PyqSchema title={listTitle} path={ROUTES.sscCglPyq} isList />
      <SscCglPyqListingClient shifts={shifts} />
    </>
  );
}

export async function buildSscCglDetailMetadata(slug: string): Promise<Metadata> {
  const { shifts } = await loadSscCglHubData();
  const resolved = resolveSscCglPaperSlug(shifts, slug);
  return buildPageMetadata({
    title: resolved?.item.fullTitleEn ?? listTitle,
    description: resolved
      ? `Preview the ${resolved.item.fullTitleEn} paper and practice it in the free timed CBT.`
      : listDescription,
    path: resolved ? sscCglPyqDetailPath(resolved.item.baseSlug) : ROUTES.sscCglPyq,
    noindex: !resolved,
  });
}

type Search = Promise<{ lang?: string | string[]; start?: string | string[] }>;

function selectedLanguage(value: string | string[] | undefined): Lang | undefined {
  return value === 'en' || value === 'hi' ? value : undefined;
}

async function loadPublicPaper(slug: string | undefined): Promise<PaperPayload | null> {
  if (!slug) return null;
  return await readPublicPaper(slug) ?? await getCachedPaperBySlug(slug);
}

function paperPreview(paper: PaperPayload | null, language: Lang, actualLanguage: Lang): SscCglPaperPreview | null {
  if (!paper) return null;
  return {
    sections: computeSscCglSectionBreakdown(paper, language),
    questions: paper.questions.slice(0, 4),
    language: actualLanguage,
  };
}

export async function SscCglDetailPageView({ slug, searchParams }: { slug: string; searchParams?: Search }) {
  const { shifts } = await loadSscCglHubData();
  const resolved = resolveSscCglPaperSlug(shifts, slug);
  if (!resolved) notFound();
  const { item } = resolved;
  const path = sscCglPyqDetailPath(item.baseSlug);
  if (slug !== item.baseSlug) {
    const query = await searchParams;
    if (query?.start === '1') {
      const target = resolveSscCglAttemptTarget(shifts, slug, selectedLanguage(query.lang) ?? null);
      if (target) permanentRedirect(sscCglPyqAttemptPath(item.baseSlug, target.initialLang, true));
    }
    permanentRedirect(path);
  }

  const [enPaper, hiPaper] = await Promise.all([
    loadPublicPaper(item.enTest?.slug),
    loadPublicPaper(item.hiTest?.slug),
  ]);
  return (
    <>
      <PyqSchema title={item.fullTitleEn} path={path} />
      <SscCglPaperDetailClient
        item={item}
        previews={{
          en: paperPreview(enPaper ?? hiPaper, 'en', enPaper ? 'en' : 'hi'),
          hi: paperPreview(hiPaper ?? enPaper, 'hi', hiPaper ? 'hi' : 'en'),
        }}
        related={pickRelatedSscCglShifts(shifts, item.baseSlug)}
      />
    </>
  );
}

export async function buildSscCglAttemptMetadata(slug: string, queryLang: Lang | null): Promise<Metadata> {
  const { shifts } = await loadSscCglHubData();
  const target = resolveSscCglAttemptTarget(shifts, slug, queryLang);
  const title = target?.initialLang === 'hi' ? target.titleHi : target?.titleEn;
  return buildPageMetadata({
    title: title ?? listTitle,
    description: listDescription,
    path: target ? sscCglPyqAttemptPath(target.canonicalSlug, target.initialLang) : ROUTES.sscCglPyq,
    noindex: true,
  });
}

export async function SscCglAttemptPageView({
  slug,
  queryLang,
  searchParams,
}: {
  slug: string;
  queryLang: Lang | null;
  searchParams?: Search;
}) {
  const { shifts } = await loadSscCglHubData();
  const target = resolveSscCglAttemptTarget(shifts, slug, queryLang);
  if (!target) notFound();
  if (slug !== target.canonicalSlug) {
    const query = await searchParams;
    const requested = selectedLanguage(query?.lang);
    const language = requested
      ? resolveSscCglAttemptTarget(shifts, slug, requested)?.initialLang
      : target.initialLang;
    permanentRedirect(sscCglPyqAttemptPath(target.canonicalSlug, language, query?.start === '1'));
  }

  return (
    <>
      {target.initialLang === 'hi' && <script>{`document.documentElement.lang='hi';`}</script>}
      <CbtPageClient
        examSlug="ssc-cgl"
        publicHubSlug="ssc-cgl"
        testSlug={target.testSlug}
        alternateTestSlug={target.alternateTestSlug}
        initialLang={target.initialLang}
      />
    </>
  );
}
