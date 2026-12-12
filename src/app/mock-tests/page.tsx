import { GlobalList } from '@/components/hub/CatalogPages';
import { catalogCopy } from '@/lib/i18n';
import { ROUTES } from '@/config/routes';
export const metadata = { title: catalogCopy.mock, alternates: { canonical: ROUTES.mockTests } };
export default function Page() {
  return <GlobalList view="mock" />;
}
