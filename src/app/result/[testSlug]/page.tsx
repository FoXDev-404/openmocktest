import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Inter, Noto_Sans_Devanagari } from 'next/font/google';
import { ResultPageClient } from '@/components/result/ResultPageClient';
import { resultPath } from '@/config/routes';
import { datasetSlug } from '@/lib/validators/dataset';

const inter = Inter({ subsets: ['latin'], weight: ['400','500','600','700','800'], display: 'swap', variable: '--result-inter' });
const hindi = Noto_Sans_Devanagari({ subsets: ['devanagari'], weight: ['400','500','600','700','800'], display: 'swap', variable: '--result-hindi' });

export async function generateMetadata({
  params,
}: {
  params: Promise<{ testSlug: string }>;
}): Promise<Metadata> {
  const { testSlug } = await params;
  const parsedSlug = datasetSlug.safeParse(testSlug);
  const canonical = parsedSlug.success ? resultPath(parsedSlug.data) : undefined;

  return {
    title: 'Scorecard & Result Analysis',
    robots: { index: false, follow: false },
    alternates: canonical ? { canonical } : undefined,
  };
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
    <div className={`${inter.variable} ${hindi.variable}`} style={{fontFamily: 'var(--result-inter), var(--result-hindi), system-ui, sans-serif'}}>
      <ResultPageClient
      testSlug={parsedSlug.data}
      attemptId={rawAttempt && rawAttempt.trim() ? rawAttempt.trim() : null}
      />
    </div>
  );
}
