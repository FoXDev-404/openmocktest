import { buildNtpcDetailMetadata, NtpcTrackDetailPageView } from '@/server/ntpc-pages';

export const revalidate = 3600;
export const dynamicParams = true;

export function generateStaticParams() {
  return [];
}

type Params = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Params) {
  const { slug } = await params;
  return buildNtpcDetailMetadata('graduate', 'pyq', slug);
}

export default async function RrbNtpcGraduatePyqDetailPage({ params }: Params) {
  const { slug } = await params;
  return <NtpcTrackDetailPageView track="graduate" kind="pyq" slug={slug} />;
}
