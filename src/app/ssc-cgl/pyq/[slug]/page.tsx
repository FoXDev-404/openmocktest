import { buildSscCglDetailMetadata, SscCglDetailPageView } from '@/server/ssc-cgl-pages';
import { sscCglPaperStaticParams } from '@/server/static-params';

export const revalidate = 3600;
export const generateStaticParams = sscCglPaperStaticParams;

type Props = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  return buildSscCglDetailMetadata(slug);
}

export default async function SscCglPaperPage({ params }: Props) {
  const { slug } = await params;
  return <SscCglDetailPageView slug={slug} />;
}
