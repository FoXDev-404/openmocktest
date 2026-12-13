import { GlobalList } from '@/components/hub/CatalogPages';
import { ROUTES } from '@/config/routes';
import { buildPageMetadata } from '@/config/site';
import { catalogCopy, hubCopy } from '@/lib/i18n';

export const metadata = buildPageMetadata({
  title: catalogCopy.pyq,
  description: `${catalogCopy.pyq} — ${hubCopy.free}`,
  path: ROUTES.previousYearQuestionPapers,
});

export default function Page() {
  return <GlobalList view="pyq" />;
}
