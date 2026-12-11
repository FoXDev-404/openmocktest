import type { Metadata } from 'next';
import { HomePage } from '@/components/home/HomePage';
import { HOME_FAQS } from '@/config/home';

export const metadata: Metadata = {
  alternates: {
    canonical: '/',
  },
};

const websiteJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  name: 'OpenMockTest.com',
  url: 'https://openmocktest.com/',
  description:
    '100% free Indian government exam mock test platform for SSC, Railways, Police, State, and Banking aspirants with zero login or OTP required.',
  potentialAction: {
    '@type': 'SearchAction',
    target: 'https://openmocktest.com/?q={search_term_string}',
    'query-input': 'required name=search_term_string',
  },
};

const faqJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: HOME_FAQS.map((faq) => ({
    '@type': 'Question',
    name: faq.question.replace(/^\d+\.\s*/, ''),
    acceptedAnswer: {
      '@type': 'Answer',
      text: faq.answer,
    },
  })),
};

export default function HomeRoute() {
  return (
    <>
      <HomePage />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />
    </>
  );
}
