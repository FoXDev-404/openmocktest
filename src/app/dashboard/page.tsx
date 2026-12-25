import type { Metadata } from 'next';
import { publishedLayout } from '@/server/page-builder';
import { Dashboard } from '@/components/dashboard/Dashboard';
import { routeTitleCopy } from '@/lib/i18n';
import { loadDashboard } from '@/server/dashboard-pages';

export const metadata: Metadata = {
  title: routeTitleCopy.en.dashboard,
  robots: { index: false, follow: false },
};

export default async function Page() {
  const [data, layout] = await Promise.all([
    loadDashboard('dashboard'),
    publishedLayout('dashboard').catch(() => undefined),
  ]);
  return <Dashboard data={data} layout={layout} />;
}
