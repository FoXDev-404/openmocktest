import { GlobalList } from '@/components/hub/CatalogPages';
import { ROUTES } from '@/config/routes';
import { buildPageMetadata } from '@/config/site';
import { catalogCopy, hubCopy } from '@/lib/i18n';

export const metadata = buildPageMetadata({
  title: catalogCopy.mock,
  description: `${catalogCopy.mock} — ${hubCopy.free}`,
  path: ROUTES.mockTests,
});

export default function Page() {
  return <GlobalList view="mock" />;
}
