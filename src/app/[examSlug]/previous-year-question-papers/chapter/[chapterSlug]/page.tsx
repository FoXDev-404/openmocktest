import { notFound, permanentRedirect } from 'next/navigation';
import { EXAM_HUBS } from '@/config/exams';
import { chapterPyqPath } from '@/config/routes';
import { datasetSlug } from '@/lib/validators/dataset';
import { resolveChapterSlugAlias } from '@/server/catalog';

export default async function LegacyExamChapterRedirectPage({
  params,
}: {
  params: Promise<{ examSlug: string; chapterSlug: string }>;
}) {
  const { examSlug, chapterSlug } = await params;
  const parsedExam = datasetSlug.safeParse(examSlug);
  const parsedChapter = datasetSlug.safeParse(chapterSlug);
  if (!parsedExam.success || !parsedChapter.success) notFound();
  if (
    parsedExam.data !== 'rrb-ntpc' &&
    !EXAM_HUBS.some((hub) => hub.id === parsedExam.data)
  ) {
    notFound();
  }
  permanentRedirect(
    chapterPyqPath(parsedExam.data, resolveChapterSlugAlias(parsedChapter.data)),
  );
}
