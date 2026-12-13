import { LegalPage } from '@/components/hub/CatalogPages';
import { ROUTES } from '@/config/routes';
import { buildPageMetadata } from '@/config/site';
import { legalPages } from '@/lib/i18n';

export const metadata = buildPageMetadata({
  title: legalPages.about[0],
  description: legalPages.about[1],
  path: ROUTES.about,
});

export default function Page() {
  return <LegalPage page="about" />;
}
