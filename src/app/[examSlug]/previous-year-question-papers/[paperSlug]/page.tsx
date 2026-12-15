import { notFound, permanentRedirect } from 'next/navigation';
import { EXAM_HUBS } from '@/config/exams';
import { pyqPaperPath } from '@/config/routes';
import { datasetSlug } from '@/lib/validators/dataset';

export default async function LegacyExamPyqPaperRedirectPage({
  params,
}: {
  params: Promise<{ examSlug: string; paperSlug: string }>;
}) {
  const { examSlug, paperSlug } = await params;
  const parsedExam = datasetSlug.safeParse(examSlug);
  const parsedPaper = datasetSlug.safeParse(paperSlug);
  if (!parsedExam.success || !parsedPaper.success) notFound();
  if (
    parsedExam.data !== 'rrb-ntpc' &&
    !EXAM_HUBS.some((hub) => hub.id === parsedExam.data)
  ) {
    notFound();
  }
  permanentRedirect(pyqPaperPath(parsedExam.data, parsedPaper.data));
}
