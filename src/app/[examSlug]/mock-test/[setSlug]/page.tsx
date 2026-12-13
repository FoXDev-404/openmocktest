import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import { CbtPageClient } from '@/components/cbt/CbtPageClient';
import { EXAM_HUBS } from '@/config/exams';
import { testPath } from '@/config/routes';
import { datasetSlug } from '@/lib/validators/dataset';
import { loadPublishedTestRouteInfo } from '@/server/papers';

export const metadata: Metadata = {
  title: 'CBT Mock Test',
  robots: { index: false, follow: false },
};

export default async function MockTestCbtPage({
  params,
}: {
  params: Promise<{ examSlug: string; setSlug: string }>;
}) {
  const { examSlug, setSlug } = await params;
  const parsedExam = datasetSlug.safeParse(examSlug);
  const parsedSet = datasetSlug.safeParse(setSlug);
  if (!parsedExam.success || !parsedSet.success) notFound();
  if (!EXAM_HUBS.some((hub) => hub.id === parsedExam.data)) notFound();

  const testSlug = `${parsedExam.data}-${parsedSet.data}`;
  const info = await loadPublishedTestRouteInfo(testSlug);
  if (info && info.kind !== 'full' && info.kind !== 'subject') {
    permanentRedirect(testPath(info));
  }

  return <CbtPageClient examSlug={parsedExam.data} testSlug={testSlug} />;
}
