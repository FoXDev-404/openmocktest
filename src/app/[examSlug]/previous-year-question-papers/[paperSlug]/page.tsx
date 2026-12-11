import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { CbtPageClient } from '@/components/cbt/CbtPageClient';
import { EXAM_HUBS } from '@/config/exams';
import { datasetSlug } from '@/lib/validators/dataset';

export const metadata: Metadata = {
  title: 'PYQ CBT Paper',
  robots: { index: false, follow: false },
};

export default async function PyqPaperCbtPage({
  params,
}: {
  params: Promise<{ examSlug: string; paperSlug: string }>;
}) {
  const { examSlug, paperSlug } = await params;
  const parsedExam = datasetSlug.safeParse(examSlug);
  const parsedPaper = datasetSlug.safeParse(paperSlug);
  if (!parsedExam.success || !parsedPaper.success) notFound();
  if (!EXAM_HUBS.some((hub) => hub.id === parsedExam.data)) notFound();

  const testSlug = `${parsedExam.data}-${parsedPaper.data}`;
  return <CbtPageClient examSlug={parsedExam.data} testSlug={testSlug} />;
}
