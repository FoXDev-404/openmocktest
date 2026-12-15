import { notFound, permanentRedirect } from 'next/navigation';
import { EXAM_HUBS } from '@/config/exams';
import { examPyqsPath } from '@/config/routes';
import { datasetSlug } from '@/lib/validators/dataset';

export default async function LegacyExamPyqRedirectPage({
  params,
}: {
  params: Promise<{ examSlug: string }>;
}) {
  const { examSlug } = await params;
  const parsedExam = datasetSlug.safeParse(examSlug);
  if (!parsedExam.success) notFound();
  if (
    parsedExam.data !== 'rrb-ntpc' &&
    !EXAM_HUBS.some((hub) => hub.id === parsedExam.data)
  ) {
    notFound();
  }
  permanentRedirect(examPyqsPath(parsedExam.data));
}
