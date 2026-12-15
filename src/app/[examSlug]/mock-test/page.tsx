import { permanentRedirect } from 'next/navigation';
import { ExamPage, examMetadata, type ExamProps } from '@/components/hub/CatalogPages';
import { ROUTES } from '@/config/routes';

export const revalidate = 3600;
export const dynamicParams = true;

export function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: ExamProps) {
  const { examSlug } = await params;
  if (examSlug === 'rrb-ntpc') {
    return examMetadata('rrb-ntpc-graduate', 'mock');
  }
  return examMetadata(examSlug, 'mock');
}

export default async function Page({ params }: ExamProps) {
  const { examSlug } = await params;
  if (examSlug === 'rrb-ntpc') {
    permanentRedirect(ROUTES.rrbNtpcGraduateMockTest);
  }
  return <ExamPage slug={examSlug} view="mock" />;
}
