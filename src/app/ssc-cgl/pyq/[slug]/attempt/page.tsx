import { buildSscCglAttemptMetadata, SscCglAttemptPageView } from '@/server/ssc-cgl-pages';
import { sscCglPaperStaticParams } from '@/server/static-params';

export const revalidate = 3600;
export const generateStaticParams = sscCglPaperStaticParams;

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ lang?: string | string[]; start?: string | string[] }>;
};

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  return buildSscCglAttemptMetadata(slug, null);
}

export default async function SscCglAttemptPage({ params, searchParams }: Props) {
  const { slug } = await params;
  return <SscCglAttemptPageView slug={slug} queryLang={null} searchParams={searchParams} />;
}
