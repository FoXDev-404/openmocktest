import { GlobalList } from '@/components/hub/CatalogPages';
import { catalogCopy } from '@/lib/i18n';
import { ROUTES } from '@/config/routes';
export const metadata = {
  title: catalogCopy.pyq,
  alternates: { canonical: ROUTES.previousYearQuestionPapers },
};
export default function Page() {
  return <GlobalList view="pyq" />;
}
