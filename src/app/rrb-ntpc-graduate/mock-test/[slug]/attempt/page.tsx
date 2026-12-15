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
  return buildNtpcAttemptMetadata('graduate', 'mock', slug, parseQueryLang(sp.lang));
}

export default async function RrbNtpcGraduateMockAttemptPage({ params, searchParams }: Params) {
  const { slug } = await params;
  const sp = await searchParams;
  return (
    <NtpcTrackAttemptPageView
      track="graduate"
      kind="mock"
      slug={slug}
      queryLang={parseQueryLang(sp.lang)}
    />
  );
}
