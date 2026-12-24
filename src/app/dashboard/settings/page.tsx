import { publishedLayout } from '@/server/page-builder';
import { Dashboard } from '@/components/dashboard/Dashboard';
import { loadDashboard } from '@/server/dashboard-pages';

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string | string[] }>;
}) {
  const { tab } = await searchParams;
  const [data, layout] = await Promise.all([
    loadDashboard('settings', tab),
    publishedLayout('profileSettings').catch(() => undefined),
  ]);
  return <Dashboard data={data} layout={layout} />;
}
