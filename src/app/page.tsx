import { withPageSeo } from '@/lib/page-seo';
import { publishedLayout } from '@/server/page-builder';
import type { Metadata } from 'next';
import { HomePage } from '@/components/home/HomePage';
import { HOME_FAQS } from '@/config/home';
import { DEFAULT_OG_IMAGE, SITE_URL } from '@/config/site';
import { homepageSnapshot } from '@/server/home-faq';

const baseMetadata: Metadata = {
  alternates: {
    canonical: '/',
  },
  openGraph: {
    url: '/',
    images: [{ url: DEFAULT_OG_IMAGE, width: 1200, height: 630, alt: 'OpenMockTest.com' }],
  },
};

export async function generateMetadata() {
  return withPageSeo(baseMetadata, (await publishedLayout('home')).seo);
}

const websiteJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  name: 'OpenMockTest.com',
  url: `${SITE_URL}/`,
  description:
    '100% free Indian government exam mock test platform for SSC, Railways, Police, State, and Banking aspirants with zero login or OTP required.',
  potentialAction: {
    '@type': 'SearchAction',
    target: `${SITE_URL}/?q={search_term_string}`,
    'query-input': 'required name=search_term_string',
  },
};

export default async function HomeRoute() {
  const [snapshot, layout] = await Promise.all([
    homepageSnapshot(),
    publishedLayout('home'),
  ]);
  const site = layout.seo ? { ...websiteJsonLd, description: layout.seo.description, alternateName: layout.seo.title } : websiteJsonLd;
  const content = snapshot?.content;
  const faqs = content ? [
    { question: content.questionEn, answer: content.answerEn },
    { question: content.questionHi, answer: content.answerHi, lang: 'hi' as const },
    ...HOME_FAQS.slice(1),
  ] : HOME_FAQS;
  const faqJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map(faq => ({
      '@type': 'Question',
      name: faq.question.replace(/^\d+\.\s*/, ''),
      acceptedAnswer: { '@type': 'Answer', text: faq.answer },
    })),
  };
  return (
    <>
      <HomePage layout={layout} faqs={faqs} releaseId={snapshot?.id} />
      <script type="application/ld+json">{JSON.stringify(site).replaceAll('<', '\\u003c')}</script>
      <script type="application/ld+json">{JSON.stringify(faqJsonLd).replaceAll('<', '\\u003c')}</script>
    </>
  );
}
