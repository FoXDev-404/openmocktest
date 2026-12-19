import { buildSscGdDetailMetadata, SscGdDetailPageView } from '@/server/ssc-gd-pages';
import { sscGdPaperStaticParams } from '@/server/static-params';

export const revalidate = 3600;
export const generateStaticParams = sscGdPaperStaticParams;

type Props = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  return buildSscGdDetailMetadata(slug);
}

export default async function SscGdPaperPage({ params }: Props) {
  const { slug } = await params;
  return <SscGdDetailPageView slug={slug} />;
}
