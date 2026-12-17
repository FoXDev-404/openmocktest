import type { Metadata } from 'next';
import { ROUTES } from '@/config/routes';
import { SITE_URL, buildPageMetadata } from '@/config/site';
import { getSscCglHubCopy } from '@/lib/ssc-cgl-copy';
import { loadSscCglHubData } from '@/server/ssc-cgl-hub';
import { SscCglHubClient } from '@/components/ssc-cgl/SscCglHubClient';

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
