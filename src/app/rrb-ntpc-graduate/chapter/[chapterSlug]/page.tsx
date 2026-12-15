import { ChapterDrillPageView, buildChapterDrillMetadata } from '@/server/chapter-pages';
import { ntpcChapterStaticParams } from '@/server/static-params';

export const revalidate = 3600;
export const dynamicParams = true;

export async function generateStaticParams() {
  return ntpcChapterStaticParams();
}

type Params = { params: Promise<{ chapterSlug: string }> };

export async function generateMetadata({ params }: Params) {
  const { chapterSlug } = await params;
  return buildChapterDrillMetadata('rrb-ntpc-graduate', chapterSlug);
}

export default async function RrbNtpcGraduateChapterPage({ params }: Params) {
  const { chapterSlug } = await params;
  return <ChapterDrillPageView examSlug="rrb-ntpc-graduate" chapterSlug={chapterSlug} />;
}
