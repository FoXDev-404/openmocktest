import { LegalPage } from '@/components/hub/CatalogPages';
import { ROUTES } from '@/config/routes';
import { buildPageMetadata, legalPageDescriptions } from '@/config/site';
import { legalPages } from '@/lib/i18n';

export const metadata = buildPageMetadata({
  title: legalPages.disclaimer[0],
  description: legalPageDescriptions.disclaimer,
  path: ROUTES.disclaimer,
});

export default function Page() {
  return <LegalPage page="disclaimer" />;
}
