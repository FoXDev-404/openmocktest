import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import { CbtPageClient } from '@/components/cbt/CbtPageClient';
import { EXAM_HUBS } from '@/config/exams';
import { testPath } from '@/config/routes';
import { datasetSlug } from '@/lib/validators/dataset';
import { loadPublishedTestRouteInfo } from '@/server/papers';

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
  const info = await loadPublishedTestRouteInfo(testSlug);
  if (info && info.kind !== 'pyq_shift' && info.kind !== 'pyq_subject') {
    permanentRedirect(testPath(info));
  }

  return <CbtPageClient examSlug={parsedExam.data} testSlug={testSlug} />;
}
