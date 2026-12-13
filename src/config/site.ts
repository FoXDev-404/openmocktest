import type { Metadata } from 'next';

const FALLBACK_SITE_URL = 'https://openmocktest.rajpal010304.workers.dev';

/** Resolved production origin for canonical links, OpenGraph tags, sitemaps, and share links. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || FALLBACK_SITE_URL).replace(/\/+$/, '');

export const DEFAULT_OG_IMAGE = '/og-image.png';

type PageMetaInput = {
  title: string;
  description: string;
  path: string;
  noindex?: boolean;
};

/** Builds consistent route metadata with route-specific canonical, OG URL, and share image. */
export function buildPageMetadata({ title, description, path, noindex = false }: PageMetaInput): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    ...(noindex ? { robots: { index: false, follow: false } } : {}),
    openGraph: {
      type: 'website',
      url: path,
      siteName: 'OpenMockTest.com',
      title,
      description,
      images: [{ url: DEFAULT_OG_IMAGE, width: 1200, height: 630, alt: 'OpenMockTest.com' }],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [DEFAULT_OG_IMAGE],
    },
  };
}
