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
    return examMetadata('rrb-ntpc-graduate', 'pyq');
  }
  return examMetadata(examSlug, 'pyq');
}

export default async function Page({ params }: ExamProps) {
  const { examSlug } = await params;
  if (examSlug === 'rrb-ntpc') {
    permanentRedirect(ROUTES.rrbNtpcGraduatePyq);
  }
  return <ExamPage slug={examSlug} view="pyq" />;
}
