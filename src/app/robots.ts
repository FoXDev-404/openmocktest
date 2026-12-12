import type { MetadataRoute } from 'next';
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', disallow: '/api/' },
    sitemap: new URL('/sitemap.xml', process.env.NEXT_PUBLIC_SITE_URL || 'https://openmocktest.com').href,
  };
}
