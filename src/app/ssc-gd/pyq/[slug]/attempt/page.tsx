import { buildSscGdAttemptMetadata, SscGdAttemptPageView } from '@/server/ssc-gd-pages';
import { sscGdPaperStaticParams } from '@/server/static-params';

export const revalidate = 3600;
export const generateStaticParams = sscGdPaperStaticParams;

type Props = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  return buildSscGdAttemptMetadata(slug, null);
}

export default async function SscGdAttemptPage({ params }: Props) {
  const { slug } = await params;
  return <SscGdAttemptPageView slug={slug} queryLang={null} />;
}
