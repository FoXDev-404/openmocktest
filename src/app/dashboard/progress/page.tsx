import { Dashboard } from '@/components/dashboard/Dashboard';
import { loadDashboard } from '@/server/dashboard-pages';

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{
    tab?: string | string[];
    after?: string | string[];
    before?: string | string[];
  }>;
}) {
  const { tab, after, before } = await searchParams;
  return <Dashboard data={await loadDashboard('progress', tab, { after, before })} />;
}
