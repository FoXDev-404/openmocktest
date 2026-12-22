import type { Layout } from '@/lib/page-builder';
import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import { CbtPageClient } from '@/components/cbt/CbtPageClient';
import { SscGdHubClient } from '@/components/ssc-gd/SscGdHubClient';
import {
  SscGdPaperDetailClient,
  type SscGdPaperPreview,
} from '@/components/ssc-gd/SscGdPaperDetailClient';
import { SscGdPyqListingClient } from '@/components/ssc-gd/SscGdPyqListingClient';
import { ROUTES, sscGdPyqAttemptPath, sscGdPyqDetailPath } from '@/config/routes';
import { SITE_URL, buildPageMetadata } from '@/config/site';
import { getSscGdHubCopy } from '@/lib/ssc-gd-copy';
import {
  computeSscGdSectionBreakdown,
  pickRelatedSscGdShifts,
  resolveSscGdAttemptTarget,
  resolveSscGdPaperSlug,
} from '@/lib/ssc-gd-hub';
import { getCachedPaperBySlug } from '@/server/papers';
import { readPublicPaper } from '@/server/public-paper-cache';
import { loadSscGdHubData } from '@/server/ssc-gd-hub';
import type { Lang, PaperPayload } from '@/types/domain';

export function buildSscGdHubMetadata(): Metadata {
  return buildPageMetadata({
    title: 'SSC GD Constable 2026 PYQs and Syllabus',
    description:
      'Practise 59 SSC GD Constable 2026 shifts in free timed CBTs. Browse English and Hindi papers, syllabus, and exam pattern.',
    path: ROUTES.sscGd,
  });
}

export async function SscGdHubPageView({ layout }: { layout?: Layout } = {}) {
  const data = await loadSscGdHubData();
  const canonical = ROUTES.sscGd;
  const pageUrl = new URL(canonical, SITE_URL);
  const c = getSscGdHubCopy('en');
  const schema = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'WebPage', name: layout?.seo?.title ?? `${c.heroTitle} Hub`, description: layout?.seo?.description, url: pageUrl.href },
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
          { '@type': 'ListItem', position: 3, name: c.bcSscGd, item: pageUrl.href },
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
      <SscGdHubClient layout={layout} shifts={data.shifts} sections={data.sections} />
    </>
  );
}

function PyqSchema({ title, path, isList }: { title: string; path: string; isList?: boolean }) {
  const copy = getSscGdHubCopy('en');
  const crumbs: { name: string; path: string }[] = [
    { name: copy.bcHome, path: ROUTES.home },
    { name: copy.bcSscGd, path: ROUTES.sscGd },
    { name: copy.listing.pyqListHeading, path: ROUTES.sscGdPyq },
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

const listTitle = 'SSC GD Constable 2026 PYQs';
const listDescription = 'Find SSC GD Constable 2026 shift papers and start a free timed practice attempt in English or Hindi.';

export async function buildSscGdListMetadata(): Promise<Metadata> {
  const { shifts } = await loadSscGdHubData();
  return buildPageMetadata({
    title: listTitle,
    description: listDescription,
    path: ROUTES.sscGdPyq,
    noindex: shifts.length === 0,
  });
}

export async function SscGdListPageView() {
  const { shifts } = await loadSscGdHubData();
  return (
    <>
      <PyqSchema title={listTitle} path={ROUTES.sscGdPyq} isList />
      <SscGdPyqListingClient shifts={shifts} />
    </>
  );
}

export async function buildSscGdDetailMetadata(slug: string): Promise<Metadata> {
  const { shifts } = await loadSscGdHubData();
  const resolved = resolveSscGdPaperSlug(shifts, slug);
  const title = resolved
    ? `SSC GD PYQ: ${resolved.item.dateLabelEn} Shift ${resolved.item.shiftNumber}`
    : listTitle;
  return buildPageMetadata({
    title,
    description: resolved
      ? `Preview the ${resolved.item.fullTitleEn} paper and practice it in the free timed CBT.`
      : listDescription,
    path: resolved ? sscGdPyqDetailPath(resolved.item.baseSlug) : ROUTES.sscGdPyq,
    noindex: !resolved,
  });
}

async function loadPublicPaper(slug: string | undefined): Promise<PaperPayload | null> {
  if (!slug) return null;
  return await readPublicPaper(slug) ?? await getCachedPaperBySlug(slug);
}

function paperPreview(paper: PaperPayload | null, language: Lang, actualLanguage: Lang): SscGdPaperPreview | null {
  if (!paper) return null;
  return {
    sections: computeSscGdSectionBreakdown(paper, language),
    questions: paper.questions.slice(0, 4),
    language: actualLanguage,
  };
}

export async function SscGdDetailPageView({ slug }: { slug: string }) {
  const { shifts } = await loadSscGdHubData();
  const resolved = resolveSscGdPaperSlug(shifts, slug);
  if (!resolved) notFound();
  const { item } = resolved;
  const path = sscGdPyqDetailPath(item.baseSlug);
  if (slug !== item.baseSlug) {
    permanentRedirect(path);
  }

  const [enPaper, hiPaper] = await Promise.all([
    loadPublicPaper(item.enTest?.slug),
    loadPublicPaper(item.hiTest?.slug),
  ]);
  return (
    <>
      <PyqSchema title={item.fullTitleEn} path={path} />
      <SscGdPaperDetailClient
        item={item}
        previews={{
          en: paperPreview(enPaper ?? hiPaper, 'en', enPaper ? 'en' : 'hi'),
          hi: paperPreview(hiPaper ?? enPaper, 'hi', hiPaper ? 'hi' : 'en'),
        }}
        related={pickRelatedSscGdShifts(shifts, item.baseSlug)}
      />
    </>
  );
}

export async function buildSscGdAttemptMetadata(slug: string, queryLang: Lang | null): Promise<Metadata> {
  const { shifts } = await loadSscGdHubData();
  const target = resolveSscGdAttemptTarget(shifts, slug, queryLang);
  const title = target?.initialLang === 'hi' ? target.titleHi : target?.titleEn;
  return buildPageMetadata({
    title: title ?? listTitle,
    description: listDescription,
    path: target ? sscGdPyqAttemptPath(target.canonicalSlug, target.initialLang) : ROUTES.sscGdPyq,
    noindex: true,
  });
}

export async function SscGdAttemptPageView({
  slug,
  queryLang,
}: {
  slug: string;
  queryLang: Lang | null;
}) {
  const { shifts } = await loadSscGdHubData();
  const target = resolveSscGdAttemptTarget(shifts, slug, queryLang);
  if (!target) notFound();
  if (slug !== target.canonicalSlug) {
    permanentRedirect(sscGdPyqAttemptPath(target.canonicalSlug, target.initialLang));
  }

  return (
    <>
      {target.initialLang === 'hi' && <script>{`document.documentElement.lang='hi';`}</script>}
      <CbtPageClient
        examSlug="ssc-gd"
        publicHubSlug="ssc-gd"
        testSlug={target.testSlug}
        alternateTestSlug={target.alternateTestSlug}
        initialLang={target.initialLang}
      />
    </>
  );
}
