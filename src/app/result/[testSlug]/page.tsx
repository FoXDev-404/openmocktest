import { publishedLayout } from '@/server/page-builder';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ResultPageClient } from '@/components/result/ResultPageClient';
import { resultPath } from '@/config/routes';
import { buildPageMetadata } from '@/config/site';
import { datasetSlug } from '@/lib/validators/dataset';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ testSlug: string }>;
}): Promise<Metadata> {
  const { testSlug } = await params;
  const parsedSlug = datasetSlug.safeParse(testSlug);
  const canonical = parsedSlug.success ? resultPath(parsedSlug.data) : undefined;

  if (!canonical) {
    return {
      title: 'Scorecard & Result Analysis',
      robots: { index: false, follow: false },
    };
  }

  return buildPageMetadata({
    title: 'Scorecard & Result Analysis',
    description: 'Detailed scorecard, negative-marking breakdown, and chapter-wise performance analytics.',
    path: canonical,
    noindex: true,
  });
}

export default async function ResultPage({
  params,
  searchParams,
}: {
  params: Promise<{ testSlug: string }>;
  searchParams: Promise<{ attempt?: string | string[] }>;
}) {
  const { testSlug } = await params;
  const parsedSlug = datasetSlug.safeParse(testSlug);
  if (!parsedSlug.success) {
    notFound();
  }

  const resolvedSearch = await searchParams;
  const rawAttempt = Array.isArray(resolvedSearch.attempt)
    ? resolvedSearch.attempt[0]
    : resolvedSearch.attempt;

  return (
    <ResultPageClient
      layout={await publishedLayout('result').catch(() => undefined)}
      testSlug={parsedSlug.data}
      attemptId={rawAttempt && rawAttempt.trim() ? rawAttempt.trim() : null}
    />
  );
}
