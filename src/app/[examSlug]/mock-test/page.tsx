import { ExamPage, examMetadata, type ExamProps } from '@/components/hub/CatalogPages';
export const revalidate = 3600;
export const dynamicParams = true;
export function generateStaticParams() {
  return [];
}
export async function generateMetadata({ params }: ExamProps) {
  return examMetadata((await params).examSlug, 'mock');
}
export default async function Page({ params }: ExamProps) {
  return <ExamPage slug={(await params).examSlug} view="mock" />;
}
