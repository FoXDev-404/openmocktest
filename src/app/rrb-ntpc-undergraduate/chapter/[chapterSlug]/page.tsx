import { ChapterDrillPageView, buildChapterDrillMetadata } from '@/server/chapter-pages';

export const revalidate = 3600;
export const dynamicParams = true;

export function generateStaticParams() {
  return [];
}

type Params = { params: Promise<{ chapterSlug: string }> };

export async function generateMetadata({ params }: Params) {
  const { chapterSlug } = await params;
  return buildChapterDrillMetadata('rrb-ntpc-undergraduate', chapterSlug);
}

export default async function RrbNtpcUndergraduateChapterPage({ params }: Params) {
  const { chapterSlug } = await params;
  return <ChapterDrillPageView examSlug="rrb-ntpc-undergraduate" chapterSlug={chapterSlug} />;
}
