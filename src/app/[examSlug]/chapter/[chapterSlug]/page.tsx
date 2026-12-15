import { permanentRedirect, notFound } from 'next/navigation';
import { EXAM_HUBS } from '@/config/exams';
import { chapterPyqPath } from '@/config/routes';
import { datasetSlug } from '@/lib/validators/dataset';
import { resolveChapterSlugAlias } from '@/server/catalog';
import { ChapterDrillPageView, buildChapterDrillMetadata } from '@/server/chapter-pages';

export const revalidate = 3600;
export const dynamicParams = true;

export function generateStaticParams() {
  return [];
}

type Params = { params: Promise<{ examSlug: string; chapterSlug: string }> };

export async function generateMetadata({ params }: Params) {
  const { examSlug, chapterSlug } = await params;
  return buildChapterDrillMetadata(examSlug, chapterSlug);
}

export default async function ExamChapterPage({ params }: Params) {
  const { examSlug, chapterSlug } = await params;
  const parsedExam = datasetSlug.safeParse(examSlug);
  const parsedChapter = datasetSlug.safeParse(chapterSlug);
  if (!parsedExam.success || !parsedChapter.success) notFound();

  const canonical = resolveChapterSlugAlias(parsedChapter.data);
  if (parsedExam.data === 'rrb-ntpc') {
    permanentRedirect(chapterPyqPath('rrb-ntpc-graduate', canonical));
  }
  if (!EXAM_HUBS.some((hub) => hub.id === parsedExam.data)) notFound();

  return <ChapterDrillPageView examSlug={parsedExam.data} chapterSlug={parsedChapter.data} />;
}
