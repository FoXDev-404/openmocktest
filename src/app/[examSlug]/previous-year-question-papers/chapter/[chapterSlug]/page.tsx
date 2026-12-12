import { notFound } from 'next/navigation';
import { CbtPageClient } from '@/components/cbt/CbtPageClient';
import { getExam } from '@/server/catalog';
export const metadata = { robots: { index: false, follow: false } };
export const revalidate = 3600;
export default async function Page({
  params,
}: {
  params: Promise<{ examSlug: string; chapterSlug: string }>;
}) {
  const { examSlug, chapterSlug } = await params;
  const catalog = await getExam(examSlug);
  const paper = catalog?.tests.find((t) => t.kind === 'pyq_chapter' && t.setSlug === chapterSlug);
  if (!paper) notFound();
  return <CbtPageClient examSlug={examSlug} testSlug={paper.slug} />;
}
