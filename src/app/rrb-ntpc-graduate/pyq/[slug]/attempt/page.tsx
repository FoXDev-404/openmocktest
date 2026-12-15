import { buildNtpcAttemptMetadata, NtpcTrackAttemptPageView } from '@/server/ntpc-pages';
import { ntpcPaperStaticParams } from '@/server/static-params';

export const revalidate = 3600;
export const dynamicParams = true;

export async function generateStaticParams() {
  return ntpcPaperStaticParams('graduate', 'pyq');
}

type Params = { params: Promise<{ slug: string }> };

// `?lang=` / `?start=1` are read client-side by CbtPageClient so this page can
// be prerendered and served through static-assets cache interception.
export async function generateMetadata({ params }: Params) {
  const { slug } = await params;
  return buildNtpcAttemptMetadata('graduate', 'pyq', slug, null);
}

export default async function RrbNtpcGraduatePyqAttemptPage({ params }: Params) {
  const { slug } = await params;
  return <NtpcTrackAttemptPageView track="graduate" kind="pyq" slug={slug} queryLang={null} />;
}
