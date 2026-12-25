import type { Metadata } from 'next';
import { publishedLayout } from '@/server/page-builder';
import { historicalScoreCopy, routeTitleCopy } from '@/lib/i18n';
import { Dashboard } from '@/components/dashboard/Dashboard';
import { loadDashboardReport } from '@/server/dashboard-report';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ attemptId: string }>;
}): Promise<Metadata> {
  const { attemptId } = await params;
  const data = await loadDashboardReport(attemptId);
  if (data.view === 'historical') {
    const lang = data.lang;
    return {
      title: `${routeTitleCopy[lang].report} · ${historicalScoreCopy[lang].title}`,
      robots: { index: false, follow: false },
    };
  }
  const lang = data.profile.preferred_lang;
  const paperTitle =
    lang === 'hi'
      ? data.report.test.titleHi || data.report.test.titleEn
      : data.report.test.titleEn;
  const contextLabel = paperTitle.trim() || `#${data.report.attemptNo}`;
  return {
    title: `${routeTitleCopy[lang].report} · ${contextLabel}`,
    robots: { index: false, follow: false },
  };
}

export default async function Page({
  params,
}: {
  params: Promise<{ attemptId: string }>;
}) {
  const { attemptId } = await params;
  const [data, layout] = await Promise.all([
    loadDashboardReport(attemptId),
    publishedLayout('report').catch(() => undefined),
  ]);
  if (data.view === 'historical') {
    const copy = historicalScoreCopy[data.lang];
    return (
      <main lang={data.lang} className="site-card mx-auto my-12 max-w-lg p-6">
        <h1 className="font-display text-xl font-bold text-[var(--site-navy)]">{copy.title} · {data.score}</h1>
        <p className="mt-2 text-sm text-slate-600">{copy.detail}</p>
      </main>
    );
  }
  return <Dashboard data={data} layout={layout} />;
}
