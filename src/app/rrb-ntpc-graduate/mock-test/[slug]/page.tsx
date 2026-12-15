import { buildNtpcDetailMetadata, NtpcTrackDetailPageView } from '@/server/ntpc-pages';
import { ntpcPaperStaticParams } from '@/server/static-params';

export const revalidate = 3600;
export const dynamicParams = true;

export async function generateStaticParams() {
  return ntpcPaperStaticParams('graduate', 'mock');
}

type Params = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Params) {
  const { slug } = await params;
  return buildNtpcDetailMetadata('graduate', 'mock', slug);
}

export default async function RrbNtpcGraduateMockDetailPage({ params }: Params) {
  const { slug } = await params;
  return <NtpcTrackDetailPageView track="graduate" kind="mock" slug={slug} />;
}
