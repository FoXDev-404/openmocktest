import {
  buildNtpcAttemptMetadata,
  NtpcTrackAttemptPageView,
  parseQueryLang,
} from '@/server/ntpc-pages';

type Params = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ lang?: string | string[] }>;
};

export async function generateMetadata({ params, searchParams }: Params) {
  const { slug } = await params;
  const sp = await searchParams;
  return buildNtpcAttemptMetadata('undergraduate', 'pyq', slug, parseQueryLang(sp.lang));
}

export default async function RrbNtpcUndergraduatePyqAttemptPage({ params, searchParams }: Params) {
  const { slug } = await params;
  const sp = await searchParams;
  return (
    <NtpcTrackAttemptPageView
      track="undergraduate"
      kind="pyq"
      slug={slug}
      queryLang={parseQueryLang(sp.lang)}
    />
  );
}
