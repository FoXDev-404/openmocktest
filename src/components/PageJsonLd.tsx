import { SITE_URL } from '@/config/site';
import { ROUTES } from '@/config/routes';

export function PageJsonLd({
  path,
  title,
  description,
  type = 'WebPage',
}: {
  path: string;
  title: string;
  description: string;
  type?: 'WebPage' | 'CollectionPage' | 'AboutPage' | 'ContactPage';
}) {
  const url = new URL(path, SITE_URL).href;
  const schema = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': type, '@id': url, url, name: title, description },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: new URL(ROUTES.home, SITE_URL).href },
          { '@type': 'ListItem', position: 2, name: title, item: url },
        ],
      },
    ],
  };
  return <script type="application/ld+json">{JSON.stringify(schema).replaceAll('<', '\\u003c')}</script>;
}
