import { publishedLayout } from '@/server/page-builder';
import { historicalScoreCopy } from '@/lib/i18n';
import { Dashboard } from '@/components/dashboard/Dashboard';
import { loadDashboardReport } from '@/server/dashboard-report';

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
