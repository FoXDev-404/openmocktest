import { LegalPage } from '@/components/hub/CatalogPages';
import { legalPages } from '@/lib/i18n';
import { ROUTES } from '@/config/routes';
export const metadata = { title: legalPages.contact[0], alternates: { canonical: ROUTES.contact } };
export default function Page() {
  return <LegalPage page="contact" />;
}
