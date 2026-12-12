import { LegalPage } from '@/components/hub/CatalogPages';
import { legalPages } from '@/lib/i18n';
import { ROUTES } from '@/config/routes';
export const metadata = {
  title: legalPages.privacyPolicy[0],
  alternates: { canonical: ROUTES.privacyPolicy },
};
export default function Page() {
  return <LegalPage page="privacyPolicy" />;
}
