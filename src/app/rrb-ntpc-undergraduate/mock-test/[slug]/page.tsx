import { buildNtpcDetailMetadata, NtpcTrackDetailPageView } from '@/server/ntpc-pages';

export const revalidate = 3600;
export const dynamicParams = true;

export function generateStaticParams() {
  return [];
}

type Params = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Params) {
  const { slug } = await params;
  return buildNtpcDetailMetadata('undergraduate', 'mock', slug);
}

export default async function RrbNtpcUndergraduateMockDetailPage({ params }: Params) {
  const { slug } = await params;
  return <NtpcTrackDetailPageView track="undergraduate" kind="mock" slug={slug} />;
}
