import { EXAM_HUBS } from '@/config/exams';
import { hubPage } from '@/lib/page-builder';
import { withPageSeo } from '@/lib/page-seo';
import { publishedLayout } from '@/server/page-builder';
import { permanentRedirect } from 'next/navigation';
import { ExamPage, examMetadata, type ExamProps } from '@/components/hub/CatalogPages';
import { ROUTES } from '@/config/routes';

export const revalidate = 3600;
export const dynamicParams = true;

export function generateStaticParams() {
  const dedicated = new Set(['ssc-cgl', 'ssc-gd', 'rrb-ntpc-graduate', 'rrb-ntpc-undergraduate']);
  return EXAM_HUBS.filter(h => !dedicated.has(h.id)).map(h => ({ examSlug: h.id }));
}

export async function generateMetadata({ params }: ExamProps) {
  const { examSlug } = await params;
  if (examSlug === 'rrb-ntpc') {
    return examMetadata('rrb-ntpc-graduate', 'hub');
  }
  const base = await examMetadata(examSlug, 'hub');
  return withPageSeo(base, (await publishedLayout(hubPage(examSlug))).seo);
}

export default async function Page({ params }: ExamProps) {
  const { examSlug } = await params;
  if (examSlug === 'rrb-ntpc') {
    permanentRedirect(ROUTES.rrbNtpcGraduate);
  }
  return <ExamPage layout={await publishedLayout(hubPage(examSlug))} slug={examSlug} view="hub" />;
}
