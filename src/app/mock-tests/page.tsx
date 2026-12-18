import { GlobalList } from '@/components/hub/CatalogPages';
import { PageJsonLd } from '@/components/PageJsonLd';
import { ROUTES } from '@/config/routes';
import { buildPageMetadata } from '@/config/site';
import { catalogCopy } from '@/lib/i18n';

const pageInfo = {
  title: catalogCopy.mock,
  description: 'Browse exam hubs for available mock tests, previous-year papers, and chapter drills. Practise online without signing in.',
  path: ROUTES.mockTests,
};

export const metadata = buildPageMetadata(pageInfo);

export default function Page() {
  return (
    <>
      <PageJsonLd {...pageInfo} type="CollectionPage" />
      <GlobalList view="mock" />
    </>
  );
}
