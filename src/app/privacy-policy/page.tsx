import { LegalPage } from '@/components/hub/CatalogPages';
import { ROUTES } from '@/config/routes';
import { buildPageMetadata, legalPageDescriptions } from '@/config/site';
import { legalPages } from '@/lib/i18n';

export const metadata = buildPageMetadata({
  title: legalPages.privacyPolicy[0],
  description: legalPageDescriptions.privacyPolicy,
  path: ROUTES.privacyPolicy,
});

export default function Page() {
  return <LegalPage page="privacyPolicy" />;
}
